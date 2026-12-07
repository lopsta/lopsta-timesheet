export const webPreferences=Object.freeze({contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true});
export const allowedAppUrl=url=>url.protocol==='app:'&&url.hostname==='lopsta'&&url.pathname==='/index.html'&&!url.search;

