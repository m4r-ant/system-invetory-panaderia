import {join} from 'node:path';
import {defineConfig} from '@playwright/test';

const appDirectory=process.env.BAKERY_E2E_DIRECTORY;
const origin=process.env.APP_ORIGIN;
if(!appDirectory||!origin||!process.env.BAKERY_E2E_PASSWORD){
 throw Error('Ejecuta npm run test:e2e para preparar la aplicación y la base de prueba.');
}

export default defineConfig({
 testDir:'./tests/e2e',
 outputDir:join(appDirectory,'test-results'),
 workers:1,
 timeout:60_000,
 expect:{timeout:15_000},
 use:{baseURL:origin,channel:process.env.BAKERY_E2E_BROWSER||undefined,trace:'retain-on-failure'},
 webServer:{
  command:'node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port '+new URL(origin).port,
  cwd:appDirectory,
  url:origin+'/login',
  timeout:120_000,
  reuseExistingServer:false
 }
});
