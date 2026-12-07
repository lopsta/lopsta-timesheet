import { ToolHost } from '@lopsta/tool-host';
import { createRepositoryRegistry, createRepositoryRegistrySettingsStore } from '@lopsta/repository-registry';
import { ProviderRegistry, RiiRepositoryProvider, RiiSearchProvider, WorkspaceProvider } from '../providers/index.js';
import { LopstaMcpServer } from '../mcp/server.js';
export function createConfiguredMcpServer(config){
  const settingsStore=createRepositoryRegistrySettingsStore({rootDir:config.settingsRoot});
  const repositoryRegistry=createRepositoryRegistry({settingsStore,compatibilityPolicy:(info)=>({supported:info.repositoryType==='rii'&&info.formatVersion==='002-4',reason:'RII_FORMAT_UNSUPPORTED'})});
  const host=new ToolHost({sessionDefaults:{requestTimeoutMs:30000}});
  host.register({id:'rii-repository',command:config.nodeExecutable,prefixArgs:[config.riiRepositoryCli],expectedToolName:'@lopsta/rii-repository'});
  host.register({id:'rii-search',command:config.nodeExecutable,prefixArgs:[config.riiSearchCli],expectedToolName:'@lopsta/rii-search'});
  const providers=new ProviderRegistry();
  providers.register(new RiiSearchProvider({host,repositoryRegistry}));
  providers.register(new RiiRepositoryProvider({host,repositoryRegistry}));
  providers.register(new WorkspaceProvider({repositoryRegistry}));
  return new LopstaMcpServer({providers});
}
