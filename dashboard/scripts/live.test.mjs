import test from 'node:test';
import assert from 'node:assert/strict';
import { backupState, gameRule, mergeEvents, dayStart, issueEvents, collect } from './live-collector.mjs';

test('E3 checks exact rule, missing and unknown', () => {
  assert.equal(gameRule([]),'MISSING');
  assert.equal(gameRule(null),'UNKNOWN');
  assert.equal(gameRule([{IpProtocol:'udp',FromPort:30000,ToPort:30000,IpRanges:[{CidrIp:'0.0.0.0/0'}]}]),'PRESENT');
  assert.equal(gameRule([{IpProtocol:'tcp',FromPort:30000,ToPort:30000,IpRanges:[{CidrIp:'0.0.0.0/0'}]}]),'MISSING');
});
test('E4 exact latest key and nonempty version', () => {
  const v = {Key:'world/world.tar.gz',IsLatest:true,Size:100,LastModified:'2026-12-30T00:00:00Z'};
  assert.equal(backupState({Versions:[v]}).state,'AVAILABLE');
  assert.equal(backupState({Versions:[{...v,Size:0}]}).state,'EMPTY');
  assert.equal(backupState({DeleteMarkers:[v]}).state,'DELETE_MARKER');
  assert.equal(backupState({Versions:[{...v,Key:v.Key+'.old'}]}).state,'UNKNOWN');
  assert.equal(backupState({Versions:[v],DeleteMarkers:[v]}).state,'UNKNOWN');
});
test('Taiwan day boundary, deduplication, and safe issue projection', () => {
  assert.equal(dayStart('2026-12-31'),'2026-12-30T16:00:00.000Z');
  const i = {number:48,title:'[E4] secret',labels:[{name:'auto-remediated'}],created_at:'2026-12-31T00:00:00Z',body:'secret'};
  const records = issueEvents([[i,{...i,number:49,pull_request:{}},{...i,number:50,labels:[]}]]);
  assert.equal(records.length,1);
  assert.equal(records[0].issue,48);
  assert.ok(!JSON.stringify(records).includes('secret'));
  assert.equal(mergeEvents(records,records,dayStart('2026-12-31')).length,1);
});
test('all sources unavailable remain unknown and do not invent events', async () => {
  const reject = async () => {throw new Error('secret');};
  const result = await collect({},reject,reject,()=> '2026-12-31T01:00:00.000Z');
  assert.deepEqual(Object.values(result.state).map(v=>v.state),Array(4).fill('UNKNOWN'));
  assert.equal(result.events.length,0);
  assert.ok(!JSON.stringify(result).includes('secret'));
});
test('read-only mock collection records transitions without leaking identifiers', async () => {
  const run = async (service,action,args) => {
    assert.ok(!/delete|put|update|send|authorize|revoke/.test(action));
    if (service==='cloudformation') return {Stacks:[{Outputs: args[1]==='luanti-ops'?[{OutputKey:'InstanceId',OutputValue:'secret-instance'},{OutputKey:'SecurityGroupId',OutputValue:'secret-sg'},{OutputKey:'BackupBucketName',OutputValue:'secret-bucket'}]:[{OutputKey:'RemediationFunction',OutputValue:'secret-lambda'}]}]};
    if (action==='describe-instances') return {Reservations:[{Instances:[{State:{Name:'running'}}]}]};
    if (action==='describe-alarms') return {MetricAlarms:[{StateValue:'ALARM'}]};
    if (action==='describe-security-groups') return {SecurityGroups:[{IpPermissions:[]}]};
    if (action==='list-object-versions') return {DeleteMarkers:[{Key:'world/world.tar.gz',IsLatest:true,VersionId:'secret-version'}]};
    return {};
  };
  const result=await collect({state:{E3:{state:'PRESENT'}}},run,async()=>[],()=> '2026-12-31T01:00:00.000Z');
  assert.equal(result.state.E3.state,'MISSING');
  assert.equal(result.state.E4.state,'DELETE_MARKER');
  assert.equal(result.events.length,1);
  assert.equal(result.events[0].kind,'observed');
  assert.ok(!JSON.stringify(result).includes('secret'));
});
