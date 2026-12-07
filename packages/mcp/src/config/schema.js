export const MCP_CONFIG_SCHEMA={
  $schema:'https://json-schema.org/draft/2020-12/schema',
  $id:'https://schemas.lopsta.dev/mcp/v1/config.schema.json',
  type:'object',additionalProperties:false,required:['version','settingsRoot','riiRepositoryCli','riiSearchCli'],
  properties:{
    version:{const:1}, settingsRoot:{type:'string',minLength:1,maxLength:8192}, nodeExecutable:{type:'string',minLength:1,maxLength:8192},
    riiRepositoryCli:{type:'string',minLength:1,maxLength:8192}, riiSearchCli:{type:'string',minLength:1,maxLength:8192}
  }
};
