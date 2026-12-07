import { LtpProvider } from './ltp-provider.js';
export class RiiSearchProvider extends LtpProvider {
  constructor(options){ super({
    id:'rii-search', toolId:'rii-search', ...options,
    mappings:[
      {name:'rii_search_status',operation:'search.status',description:'Returns the current state and source-fingerprint consistency of the search index for a registered RII repository.'},
      {name:'rii_search_query',operation:'search.query',description:'Searches the CURRENT local RII SQLite FTS5 index. The bindingId is resolved by the host; arbitrary filesystem roots are not accepted.'},
      {name:'rii_search_decision_get',operation:'search.decision.get',description:'Returns one indexed RII decision by doknr from a registered repository.'},
    ],
  }); }
}
