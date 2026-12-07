import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {NtExecutable,NtExecutableResource,Resource} from 'resedit';

const root=process.cwd();
const pkg=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8'));
const arch=process.arch==='x64'?'x64':process.arch;
const name=`Lopsta-Timesheet-Setup-${pkg.version}-${arch}.exe`;
const installer=path.join(root,'release',name);
const blockMap=installer+'.blockmap';

assert.deepEqual(pkg.build.win.target,['nsis','dir']);
assert.equal(pkg.build.nsis.oneClick,false);
assert.equal(pkg.build.nsis.allowToChangeInstallationDirectory,true);
assert.equal(pkg.build.nsis.createDesktopShortcut,true);
assert.equal(pkg.build.nsis.createStartMenuShortcut,true);
assert.equal(pkg.build.nsis.deleteAppDataOnUninstall,false);

const installerData=await fs.readFile(installer);
assert.ok(installerData.length>1_000_000,'Installer ist unerwartet klein');
assert.ok((await fs.stat(blockMap)).size>0,'Blockmap fehlt');

const executable=NtExecutable.from(installerData);
const resources=NtExecutableResource.from(executable);
const iconGroups=Resource.IconGroupEntry.fromEntries(resources.entries);
assert.ok(iconGroups.length>0,'Installer enthält kein Icon');
assert.ok(iconGroups.some(group=>group.icons.some(icon=>(icon.width||256)>=256)),
  'Installer enthält keine 256-Pixel-Iconressource');

console.log(`NSIS-Installer geprüft: ${name} (${(installerData.length/1_000_000).toFixed(1)} MB).`);
