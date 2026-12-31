import console from 'node:console';
import { build } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';

// Each page is self-contained. No API or network for historical playback.
const out = new URL('../dist/improvement/', import.meta.url);
await mkdir(out, {recursive:true});
for (const page of ['improvement-preview.html','evolution-preview.html']) {
  const result = await build({configFile:false,build:{write:false,rollupOptions:{input:page,output:{inlineDynamicImports:true}}}});
  const assets = (Array.isArray(result)?result:[result]).flatMap(r=>r.output);
  const html=assets.find(x=>x.type==='asset'&&x.fileName.endsWith('.html'));
  const js=assets.find(x=>x.type==='chunk'&&x.isEntry);
  const css=assets.find(x=>x.type==='asset'&&x.fileName.endsWith('.css'));
  if(!html||!js||!css) throw Error('Missing build output for '+page);
  const source=String(html.source).replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/,()=>'<script type="module">'+js.code.replace(/<\/script/gi,'<\\/script')+'</script>').replace(/<link[^>]+rel="stylesheet"[^>]*>/,()=>'<style>'+css.source+'</style>');
  if(source===html.source||/<script[^>]+src=|<link[^>]+rel="stylesheet"/.test(source)) throw Error('Offline bundle still references assets');
  await writeFile(new URL(page,out),source);
  console.log('Offline:',new URL(page,out).pathname);
}
