import * as node from '@lopsta/timesheet/node';
export class TimesheetService {
 constructor(workspace,publish,shell){Object.assign(this,{workspace,publish,shell});}
 async renameFile(p){return node.renameFile(this.workspace.context,p);}
 async renameFolder(p){return node.renameFolder(this.workspace.context,p);}
 async removeFolder(p){const result=await node.removeFolder(this.workspace.context,{...p,trash:file=>this.shell.trashItem(file)});return result;}
 async get(p){return node.readTimesheet(this.workspace.context,p.documentId);}
 async create(p){return node.createTimesheet(this.workspace.context,{...p,folderId:this.workspace.selectedFolderId??undefined});}
 async save(p){const saved=await node.saveTimesheet(this.workspace.context,p);await this.publish('timesheet.saved',{documentId:saved.documentId,revision:saved.revision,lint:saved.lint});return saved;}
 async rename(p){const saved=await node.renameTimesheet(this.workspace.context,p);await this.publish('timesheet.saved',{documentId:saved.documentId,revision:saved.revision,lint:saved.lint});return saved;}
 async createFolder(p){return node.createFolder(this.workspace.context,{...p,parentFolderId:p.parentFolderId??this.workspace.selectedFolderId??undefined});}
 async trash(p){return node.trashTimesheet(this.workspace.context,{...p,trash:file=>this.shell.trashItem(file)});}
 async delete(p){return node.deleteTimesheet(this.workspace.context,p);}
}

