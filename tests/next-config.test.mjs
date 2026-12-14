import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../next.config.mjs';
function restore(old){for(const k of ['APP_ORIGIN','APP_DEV_ORIGINS']){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}}
test('development loopback does not configure allowedDevOrigins',()=>{const old={...process.env};try{process.env.APP_ORIGIN='http://127.0.0.1:3100';delete process.env.APP_DEV_ORIGINS;assert.deepEqual(config('phase-development-server'),{htmlLimitedBots:/.*/});}finally{restore(old);}});
test('LAN origins remain explicit; production does not enable development setting',()=>{const old={...process.env};try{process.env.APP_ORIGIN='http://localhost:3000';process.env.APP_DEV_ORIGINS='http://192.168.1.32:3000';assert.deepEqual(config('phase-development-server'),{htmlLimitedBots:/.*/,allowedDevOrigins:['192.168.1.32']});assert.deepEqual(config('phase-production-build'),{htmlLimitedBots:/.*/});}finally{restore(old);}});
