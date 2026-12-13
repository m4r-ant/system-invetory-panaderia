import {allowedOrigins} from './lib/origins.mjs';
// Loopback needs no additional allowedDevOrigins setting. Keep explicit LAN hosts.
// API POST origin validation is unchanged. This is a hydration diagnostic mitigation.
export default (phase)=>{
 if(phase!=='phase-development-server')return {};
 const lan=[...new Set(allowedOrigins({...process.env,NODE_ENV:'development'}).map(origin=>new URL(origin).hostname))].filter(host=>!['localhost','127.0.0.1','[::1]'].includes(host));
 return lan.length?{allowedDevOrigins:lan}:{};
};
