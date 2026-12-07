import { LtpProvider } from './ltp-provider.js';
export class RiiRepositoryProvider extends LtpProvider {
  constructor(options){ super({
    id:'rii-repository', toolId:'rii-repository', ...options,
    mappings:[
      {name:'rii_repository_inspect',operation:'repository.inspect',description:'Inspects a registered RII repository and returns its identity, format and capabilities.'},
      {name:'rii_repository_status',operation:'repository.status',description:'Returns local RII repository status without modifying it.'},
      {name:'rii_repository_check',operation:'repository.check',description:'Checks the official RII source for changes without modifying the local repository.',openWorldHint:true,timeoutMs:120000},
      {name:'rii_repository_source_fingerprint',operation:'repository.sourceFingerprint',description:'Returns the deterministic sourceFingerprint of the registered RII repository.'},
      {name:'rii_repository_decision_find',operation:'decision.find',description:'Finds decision metadata in the registered RII repository.'},
      {name:'rii_repository_decision_get',operation:'decision.get',description:'Returns an RII decision from the registered repository by doknr.'},
    ],
  }); }
}
