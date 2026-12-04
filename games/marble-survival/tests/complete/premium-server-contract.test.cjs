'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createServer}=require('../../scripts/serve-complete-runtime.cjs');

test('premium renderer dependencies are local, typed, and confined to an explicit module allowlist',async()=>{
  const {server}=createServer({seed:'premium-serving-contract',operatorToken:'local-test'});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  try{
    for(const name of ['three.module.js','three.core.js']){
      const response=await fetch(`${base}/vendor/${name}`);
      assert.equal(response.status,200,name);
      assert.match(response.headers.get('content-type'),/javascript/);
      assert.ok((await response.text()).length>100000,'real pinned module, not a placeholder');
      assert.match(response.headers.get('content-security-policy'),/script-src 'self'/);
    }
    for(const route of ['/vendor/package.json','/vendor/three.module.js.map','/vendor/../package.json','/vendor/private.js']){
      assert.equal((await fetch(base+route)).status,404,route);
    }
  }finally{await new Promise(resolve=>server.close(resolve));}
});
