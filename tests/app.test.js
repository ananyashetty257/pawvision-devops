const test=require('node:test'),assert=require('node:assert/strict'),app=require('../server');
test('health endpoint returns ok',async()=>{const s=app.listen(0);try{const r=await fetch(`http://127.0.0.1:${s.address().port}/health`);assert.equal(r.status,200);const body=await r.json();assert.equal(body.status,'ok');assert.ok(body.version);}finally{await new Promise(resolve=>s.close(resolve));}});
