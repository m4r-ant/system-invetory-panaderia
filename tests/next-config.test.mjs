import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../next.config.mjs';
function restore(old){for(const k of ['APP_ORIGIN','APP_DEV_ORIGINS']){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}}
test('development loopback does not configure allowedDevOrigins',()=>{const old={...process.env};try{process.env.APP_ORIGIN='http://127.0.0.1:3100';delete process.env.APP_DEV_ORIGINS;assert.deepEqual(config('phase-development-server'),{htmlLimitedBots:/.*/});}finally{restore(old);}});
test('LAN origins remain explicit; production does not enable development setting',()=>{const old={...process.env};try{process.env.APP_ORIGIN='http://localhost:3000';process.env.APP_DEV_ORIGINS='http://192.168.1.32:3000';assert.deepEqual(config('phase-development-server'),{htmlLimitedBots:/.*/,allowedDevOrigins:['192.168.1.32']});assert.equal(config('phase-production-build').allowedDevOrigins,undefined);}finally{restore(old);}});
test('production sends HTTPS and browser security headers',async()=>{
 const production=config('phase-production-build');
 const [rule]=await production.headers();
 const headers=Object.fromEntries(rule.headers.map(({key,value})=>[key,value]));
 assert.equal(rule.source,'/:path*');
 assert.equal(headers['Strict-Transport-Security'],'max-age=31536000');
 assert.match(headers['Content-Security-Policy'],/frame-ancestors 'none'/);
 assert.doesNotMatch(headers['Content-Security-Policy'],/unsafe-eval/);
 assert.equal(production.poweredByHeader,false);
});
