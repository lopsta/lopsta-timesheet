import fs from 'node:fs/promises';
import {createLicenseDefinition,createLicenseGateDecision,markLicenseRead,acceptLicense,revokeLicense} from '@lopsta/lizenz';
import {IpcPublicError} from '@lopsta/electron-ipc';
export class LicenseService {
  constructor(settings){this.settings=settings;}
  async initialize(resource){this.definition=createLicenseDefinition({id:'lopsta-timesheet-v002',version:'v002-four-conditions',text:await fs.readFile(resource,'utf8')});}
  async status(){const acceptance=(await this.settings.values()).acceptance;return this.cachedStatus={definition:this.definition,acceptance,gate:createLicenseGateDecision(this.definition,acceptance)};}
  async require(){if(!(await this.status()).gate.accepted)throw new IpcPublicError('LICENSE_NOT_ACCEPTED','Bitte die aktuelle Lizenz lesen und annehmen.');}
  async accept(conditions){if(!Array.isArray(conditions)||conditions.length!==4||!conditions.every(v=>v===true))throw new IpcPublicError('LICENSE_READ_REQUIRED','Bitte allen vier Lizenzbedingungen zustimmen.');const s=await this.status();await this.settings.set('acceptance',acceptLicense(this.definition,markLicenseRead(this.definition,s.acceptance)));return this.status();}
  async revoke(){await this.settings.set('acceptance',revokeLicense((await this.status()).acceptance));return this.status();}
}


