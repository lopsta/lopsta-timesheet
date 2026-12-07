import fs from 'node:fs/promises';import * as node from '@lopsta/timesheet/node';import {TimesheetError} from '@lopsta/timesheet';
export class WorkspaceService {
  context=null;library=null;selectedFolderId=null;anchorFolderId=null;
  constructor({settings,dialog,window,publish}){Object.assign(this,{settings,dialog,window,publish});}
  view(){return this.context?node.contextView(this.context):null;}
  async commit(ctx){const old=this.context;this.context=ctx;this.selectedFolderId=null;this.anchorFolderId=null;await this.publish('workspace.changed',{context:this.view()});if(old&&old!==this.library)node.closeWorkspace(old);return {canceled:false,context:this.view()};}
  async choose(kind){const result=await this.dialog.showOpenDialog(this.window(),{title:kind==='file'?'Timesheet-Datei öffnen':'Workspace öffnen',properties:[kind==='file'?'openFile':'openDirectory'],...(kind==='file'?{filters:[{name:'JSON',extensions:['json']}]}:{})});if(result.canceled||!result.filePaths.length)return {canceled:true};const ctx=await (kind==='file'?node.openDocument:node.openFolder)(result.filePaths[0]);let document;if(kind==='file')document=await node.readTimesheet(ctx,node.contextView(ctx).documentId);const view=await this.commit(ctx);return {...view,...(document?{document}:{})};}
  async openDefault(){const root=(await this.settings.values()).baseDirectory;if(!root)throw new TimesheetError('DEFAULT_WORKSPACE_MISSING');return this.commit(await node.openFolder(root));}
  async selectLibrary(){const result=await this.dialog.showOpenDialog(this.window(),{title:'Standard-Workspace festlegen',properties:['openDirectory']});if(result.canceled||!result.filePaths.length)return {canceled:true};const root=await fs.realpath(result.filePaths[0]);const library=await node.openLibrary(root);await this.settings.set('baseDirectory',root);this.library=library;return {canceled:false,settings:await this.settings.safe()};}
  async listLibrary(parentFolderId){if(!this.library){const root=(await this.settings.values()).baseDirectory;if(!root)return {folders:[],documents:[],root:null};this.library=await node.openLibrary(root);}return {root:node.contextView(this.library),folders:await node.listFolders(this.library,parentFolderId),documents:await node.listTimesheets(this.library,parentFolderId)};}
  async openLibraryFolder(id){if(!this.library)await this.listLibrary();return this.commit(await node.openLibraryFolder(this.library,id));}
  async clearLibrary(){this.library=null;await this.settings.set('baseDirectory',null);return this.settings.safe();}
  async list(folderId,anchorFolderId){if(!this.context)return {context:null,folders:[],documents:[],workspaceFolders:[],navigation:null};
    let result;try{result=await node.browseWorkspace(this.context,{folderId:folderId??this.selectedFolderId??undefined,anchorFolderId:anchorFolderId??this.anchorFolderId??undefined});}catch(e){if(e.code!=='DOCUMENT_NOT_FOUND'||folderId||anchorFolderId)throw e;this.selectedFolderId=null;this.anchorFolderId=null;result=await node.browseWorkspace(this.context);}
    this.selectedFolderId=result.navigation?.current.folderId??null;this.anchorFolderId=result.navigation?.anchor.folderId??null;
    return {context:this.view(),...result};
  }
}
