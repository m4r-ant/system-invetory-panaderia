import test from 'node:test';
import assert from 'node:assert/strict';
import {canSeedDemo} from '../lib/demo-seed.mjs';

const renderDemo={
 NODE_ENV:'production',DEMO_MODE:'render-preview',RENDER:'true',RENDER_SERVICE_NAME:'panaderia-universal-demo',
 RENDER_GIT_BRANCH:'demo/panaderia-universal',
 DATABASE_URL:'postgresql://demo:placeholder@dpg-dcg4qk8n74is73b80fb0-a/panaderia_universal_demo_db',
};

test('permite el seed local existente y únicamente el despliegue de demo controlado',()=>{
 assert.equal(canSeedDemo({NODE_ENV:'development'}),true);
 assert.equal(canSeedDemo(renderDemo),true);
 for(const change of [
  {DEMO_MODE:''},{RENDER:''},{RENDER_SERVICE_NAME:'panaderia-universal'},{RENDER_GIT_BRANCH:'main'},
  {DATABASE_URL:renderDemo.DATABASE_URL.replace('/panaderia_universal_demo_db','/produccion')},
  {DATABASE_URL:renderDemo.DATABASE_URL.replace('dpg-dcg4qk8n74is73b80fb0-a','otro-host')},
  {DATABASE_URL:renderDemo.DATABASE_URL+'?host=otro-host'},{DATABASE_URL:'invalid'},
 ]) assert.equal(canSeedDemo({...renderDemo,...change}),false);
});
