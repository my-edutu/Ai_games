'use strict';
const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({
  testDir:'tests/browser',testMatch:/maze-adventure\.spec\.cjs/,
  timeout:90000,expect:{timeout:25000},workers:1,
  use:{baseURL:'http://127.0.0.1:4176',headless:true,trace:'retain-on-failure',
    launchOptions:{args:['--no-sandbox','--enable-unsafe-swiftshader']}},
  webServer:{command:'node scripts/serve-maze-stream.cjs --port=4176 --chapter=adventure',
    url:'http://127.0.0.1:4176/maze/health',timeout:30000,reuseExistingServer:false},
  reporter:[['list']],
});
