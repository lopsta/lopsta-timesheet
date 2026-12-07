import fs from 'node:fs/promises';import path from 'node:path';
import {createSettingsStore,createElectronSettingsPathProvider} from '@lopsta/settings';
import {defaultExportLayout,exportLayoutSchema,normalizeExportLayout} from '@lopsta/timesheet';
const nullableString={type:['string','null']};
export class SettingsService {
  constructor(userData){this.store=createSettingsStore({pathProvider:createElectronSettingsPathProvider({userDataPath:userData}),scopes:{app:{schema:{$id:'lopsta://timesheet/app-settings/v002',type:'object',additionalProperties:false,required:['baseDirectory','warnDurationOnly','acceptance'],properties:{exportLayout:exportLayoutSchema,baseDirectory:nullableString,warnDurationOnly:{type:'boolean'},acceptance:{type:'object',additionalProperties:false,required:['licenseId','licenseVersion','licenseContentHash','readAt','acceptedAt','revokedAt'],properties:Object.fromEntries(['licenseId','licenseVersion','licenseContentHash','readAt','acceptedAt','revokedAt'].map(k=>[k,nullableString]))}}},defaults:{exportLayout:defaultExportLayout,baseDirectory:null,warnDurationOnly:true,acceptance:{licenseId:null,licenseVersion:null,licenseContentHash:null,readAt:null,acceptedAt:null,revokedAt:null}}}}});}
  async values(){return (await this.store.readScope('app')).values;}
  async set(key,value){await this.store.setValue('app',key,value);}
  async safe(){const v=await this.values();let available=false;if(v.baseDirectory)try{available=(await fs.stat(v.baseDirectory)).isDirectory();}catch{}return {baseDirectory:v.baseDirectory?{id:'library',label:path.basename(v.baseDirectory),available}:null,warnDurationOnly:v.warnDurationOnly,exportLayout:normalizeExportLayout(v.exportLayout)};}
}

