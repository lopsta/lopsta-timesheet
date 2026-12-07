import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),npm=process.env.npm_execpath;
const guid=await import('@lopsta/lopsta-guid');assert.equal(guid.isLopstaGuid(guid.createLopstaGuid()),true);
assert.ok(npm,'Bitte über npm run test:pack starten.');
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'lopsta-pack-review003-'));
try{
 for(const name of ['electron-ipc','settings','lizenz','mcp','timesheet']){
  const cwd=path.resolve('packages',name);
  const result=JSON.parse(execFileSync(process.execPath,[npm,'pack','--dry-run','--json','--ignore-scripts'],{cwd,encoding:'utf8',windowsHide:true,env:{...process.env,npm_config_cache:temp}}))[0];
  const paths=new Set(result.files.map(f=>f.path));assert.ok(paths.has('package.json'));assert.ok([...paths].some(p=>p.startsWith('src/')),name);
  if(name==='timesheet'){assert.ok(paths.has('schemas/timesheet-document.schema.json'));assert.ok(paths.has('schemas/export-result.schema.json'));}
  assert.ok(require.resolve('@lopsta/'+name).startsWith(cwd),name+' muss aus review.003 geladen werden.');
 }
 for(const file of ['dist/renderer/index.html','dist/preload/index.cjs'])assert.ok((await fs.stat(file)).size>0);
 console.log('Paketprüfung: 5 lokale Pakete, Schemata und gebaute App-Dateien vorhanden.');
}finally{await fs.rm(temp,{recursive:true,force:true});}
