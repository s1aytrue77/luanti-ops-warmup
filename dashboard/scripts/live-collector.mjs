import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import process from 'node:process';

const exec = promisify(execFile);
const region = 'ap-southeast-2';
const profile = 'luanti';
const key = 'world/world.tar.gz';
const dir = fileURLToPath(new URL('../.live/', import.meta.url));
const file = join(dir, 'snapshot.json');
const supported = new Set(['cloudformation describe-stacks', 'ec2 describe-instances', 'ec2 describe-security-groups', 'cloudwatch describe-alarms', 'cloudwatch describe-alarm-history', 'configservice get-resource-config-history', 's3api list-object-versions', 'logs filter-log-events', 'ssm list-commands']);
const fallback = 'C:/Program Files/Amazon/AWSCLIV2/aws.exe';
const awsExe = process.platform === 'win32' && existsSync(fallback) ? fallback : 'aws';
async function json(exe, args) {
  const { stdout } = await exec(exe, args, { timeout: 20000, maxBuffer: 4 * 1024 * 1024, windowsHide: true });
  return JSON.parse(stdout);
}
async function aws(service, action, args) {
  if (!supported.has(service + ' ' + action)) throw new Error('Unsupported operation');
  return json(awsExe, [service, action, ...args, '--profile', profile, '--region', region, '--output', 'json', '--no-cli-pager', '--no-cli-auto-prompt', '--cli-connect-timeout', '5', '--cli-read-timeout', '8']);
}
export function dayStart(now) {
  return new Date(now.slice(0, 10) + 'T00:00:00+08:00').toISOString();
}
function today(now) {
  return new Date(Date.parse(now) + 8 * 3600000).toISOString().slice(0, 10);
}
const sources = { E1: 'EC2', E2: 'CloudWatch', E3: 'EC2 Security Group', E4: 'S3' };
export function gameRule(rules) {
  if (!Array.isArray(rules)) return 'UNKNOWN';
  return rules.some(r => String(r.IpProtocol ?? r.ipProtocol) === 'udp' &&
    (r.FromPort ?? r.fromPort) === 30000 && (r.ToPort ?? r.toPort) === 30000 &&
    (r.IpRanges ?? r.ipRanges ?? []).some(ip => (ip.CidrIp ?? ip.cidrIp ?? ip) === '0.0.0.0/0')) ? 'PRESENT' : 'MISSING';
}
export function backupState(data) {
  const latest = [...(data.Versions ?? []).map(v => ({ ...v, marker: false })), ...(data.DeleteMarkers ?? []).map(v => ({ ...v, marker: true }))].filter(v => v.Key === key && v.IsLatest === true);
  if (latest.length !== 1) return { state: 'UNKNOWN' };
  const v = latest[0];
  return { state: v.marker ? 'DELETE_MARKER' : v.Size > 0 ? 'AVAILABLE' : 'EMPTY', sourceTime: v.LastModified, ...(v.marker ? {} : { bytes: v.Size }) };
}
function date(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : undefined;
}
function event(type, source, state, timestamp, kind, extra = {}) {
  const time = date(timestamp);
  if (!time) return null;
  return { id: [type, source, state, time, extra.issue ?? ''].join('|'), type, source, state, timestamp: time, kind, ...extra };
}
export function mergeEvents(previous, current, start) {
  return [...new Map([...previous, ...current].filter(e => e && e.timestamp >= start).map(e => [e.id, e])).values()].sort((a,b) => a.timestamp.localeCompare(b.timestamp)).slice(-500);
}
function enumValue(value, allowed) { return allowed.includes(value) ? value : 'UNKNOWN'; }
const restartCommand = 'systemctl restart luanti || docker restart luanti || true';
export function ssmEvents(data, instanceId, observedAt) {
  if (!instanceId || !date(observedAt)) return [];
  return (data.Commands ?? []).flatMap(c => {
    if (c.DocumentName !== 'AWS-RunShellScript' || c.InstanceIds?.length !== 1 || c.InstanceIds[0] !== instanceId ||
        !Array.isArray(c.Parameters?.commands) || c.Parameters.commands.length !== 1 || c.Parameters.commands[0] !== restartCommand ||
        typeof c.CommandId !== 'string' || !c.CommandId) return [];
    const status = enumValue(c.Status, ['Pending','InProgress','Delayed','Success','Cancelled','TimedOut','Failed','Cancelling']);
    const entry = event('E2','SSM Run Command','SSM_' + status.toUpperCase(),c.RequestedDateTime,'command', { observedAt: date(observedAt) });
    if (!entry) return [];
    return [{ ...entry, id: 'E2|SSM|' + createHash('sha256').update(c.CommandId).digest('hex').slice(0,32) }];
  });
}
function configEvents(data, type) {
  return (data.configurationItems ?? []).flatMap(item => {
    try {
      const c = JSON.parse(item.configuration);
      const state = type === 'E3' ? gameRule(c.ipPermissions) : enumValue(c.state?.name, ['running','stopped','pending','stopping','shutting-down','terminated']);
      return state === 'UNKNOWN' ? [] : [event(type, 'AWS Config', state, item.configurationItemCaptureTime, 'record')];
    } catch { return []; }
  });
}
export function issueEvents(pages) {
  return pages.flat().flatMap(i => {
    const type = /^\[E([1-4])\]/i.exec(i.title ?? '')?.[1];
    if (!type || i.pull_request || !Number.isSafeInteger(i.number) || !(i.labels ?? []).some(l => l.name === 'auto-remediated')) return [];
    return [event('E' + type, 'GitHub Issues', 'REPORTED', i.created_at, 'notification', { issue: i.number })];
  });
}
function outputs(stack) { return Object.fromEntries((stack?.Outputs ?? []).map(o => [o.OutputKey, o.OutputValue])); }
export async function collect(previous = {}, run = aws, getIssues = (start) => json('gh', ['api', 'repos/s1aytrue77/luanti-ops-warmup/issues?state=all&labels=auto-remediated&since=' + encodeURIComponent(start) + '&per_page=100', '--paginate', '--slurp']), clock = () => new Date().toISOString()) {
  const start = dayStart(today(clock()));
  const state = {};
  const records = [];
  const health = {};
  async function attempt(name, fn) {
    try { const value = await fn(); health[name] = 'OK'; return value; }
    catch { health[name] = 'UNAVAILABLE'; return undefined; }
  }
  const main = await attempt('CloudFormation', async () => {
    const data = await run('cloudformation','describe-stacks',['--stack-name','luanti-ops']);
    const o = outputs(data.Stacks?.[0]);
    if (!o.InstanceId || !o.SecurityGroupId || !o.BackupBucketName) throw new Error('Missing outputs');
    return o;
  });
  const auto = await attempt('Autoheal stack', async () => outputs((await run('cloudformation','describe-stacks',['--stack-name','luanti-ops-autoheal'])).Stacks?.[0]));
  async function status(type, fn) {
    const value = await attempt(sources[type], fn);
    const observedAt = clock();
    const item = { source: sources[type], state: 'UNKNOWN', ...value, observedAt };
    if (item.sourceTime) item.sourceTime = date(item.sourceTime);
    state[type] = item;
    const old = previous.state?.[type];
    if (old && old.state !== 'UNKNOWN' && item.state !== 'UNKNOWN' && old.state !== item.state) records.push(event(type, item.source, item.state, observedAt, 'observed'));
  }
  const jobs = [
    status('E1', async () => { if (!main) throw new Error(); const d = await run('ec2','describe-instances',['--instance-ids',main.InstanceId]); return {state: enumValue(d.Reservations?.[0]?.Instances?.[0]?.State?.Name, ['running','stopped','pending','stopping','shutting-down','terminated'])}; }),
    status('E2', async () => { const d = await run('cloudwatch','describe-alarms',['--alarm-names','luanti-ops-E2-memory-high']); const a = d.MetricAlarms?.[0]; return {state: enumValue(a?.StateValue,['OK','ALARM','INSUFFICIENT_DATA']), sourceTime:a?.StateUpdatedTimestamp}; }),
    status('E3', async () => { if (!main) throw new Error(); const d = await run('ec2','describe-security-groups',['--group-ids',main.SecurityGroupId]); return {state:gameRule(d.SecurityGroups?.[0]?.IpPermissions)}; }),
    status('E4', async () => { if (!main) throw new Error(); return backupState(await run('s3api','list-object-versions',['--bucket',main.BackupBucketName,'--prefix',key,'--max-items','100'])); }),
    attempt('Alarm history', async () => {
      const d = await run('cloudwatch','describe-alarm-history',['--alarm-name','luanti-ops-E2-memory-high','--history-item-type','StateUpdate','--start-date',start,'--max-items','100']);
      for (const h of d.AlarmHistoryItems ?? []) { try { const s = enumValue(JSON.parse(h.HistoryData).newState?.stateValue,['OK','ALARM','INSUFFICIENT_DATA']); if (s !== 'UNKNOWN') records.push(event('E2','CloudWatch alarm history',s,h.Timestamp,'record')); } catch { /* incomplete evidence */ } }
    }),
    attempt('SSM E2 commands', async () => {
      if (!main) throw new Error();
      const d = await run('ssm','list-commands',['--instance-id',main.InstanceId,'--filters','key=InvokedAfter,value='+start,'key=DocumentName,value=AWS-RunShellScript','--max-items','100']);
      records.push(...ssmEvents(d,main.InstanceId,clock()));
    }),
    ...[['E1','AWS::EC2::Instance','InstanceId'],['E3','AWS::EC2::SecurityGroup','SecurityGroupId']].map(([type,resource,output]) => attempt('Config ' + type, async () => {
      if (!main) throw new Error();
      const d = await run('configservice','get-resource-config-history',['--resource-type',resource,'--resource-id',main[output],'--chronological-order','Reverse','--limit','20','--no-paginate']);
      records.push(...configEvents(d,type));
    })),
    attempt('Lambda E4 logs', async () => {
      if (!auto?.RemediationFunction) throw new Error();
      const d = await run('logs','filter-log-events',['--log-group-name','/aws/lambda/'+auto.RemediationFunction,'--start-time',String(Date.parse(start)),'--filter-pattern','"E4 s3="','--max-items','200']);
      for (const l of d.events ?? []) { const match = /\bE4 s3=(restored|verification_mismatch|unconfirmed|invalid_marker|stale_or_unresolved)\b/.exec(l.message ?? ''); if (match && Number.isFinite(l.timestamp)) records.push(event('E4','Remediation Lambda',match[1],new Date(l.timestamp).toISOString(),'record')); }
    }),
    attempt('GitHub Issues', async () => { records.push(...issueEvents(await getIssues(start))); }),
  ];
  await Promise.all(jobs);
  const now = clock();
  return { schema: 1, day: today(now), updatedAt: now, state, health, events: mergeEvents(previous.events ?? [], records, start) };
}
async function main() {
  await mkdir(dir,{recursive:true});
  let previous = {};
  try { previous = JSON.parse(await readFile(file,'utf8')); } catch { /* initial run */ }
  for (;;) {
    const snapshot = await collect(previous);
    if (snapshot.day !== previous.day && previous.day) snapshot.events = snapshot.events.filter(e => e.timestamp >= dayStart(snapshot.day));
    const temp = file + '.tmp';
    await writeFile(temp,JSON.stringify(snapshot,null,2),'utf8');
    await rename(temp,file);
    previous = snapshot;
    process.stdout.write(JSON.stringify({ updatedAt:snapshot.updatedAt, state:Object.fromEntries(Object.entries(snapshot.state).map(([k,v])=>[k,v.state])), health:snapshot.health, events:snapshot.events.length })+'\n');
    if (process.argv.includes('--once')) break;
    await new Promise(resolve => globalThis.setTimeout(resolve,15000));
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch(() => { process.stderr.write('Collector failed; check local write access.\n'); process.exitCode = 1; });
