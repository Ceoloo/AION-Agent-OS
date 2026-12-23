import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FixtureJournal, validateFixture, createFixtureServer } from './fixture.mjs';
const valid={input:'aion.fixture.smoke.v1',stream:false,metadata:{harness_id:'aion-fixture'}};
test('rejects private input, unknown metadata, missing key, zero budget, external model and unsupported session',()=>{
  for(const [body,key] of [[{...valid,input:'private'},'key'],[{...valid,metadata:{harness_id:'aion-fixture',env:{}}},'key'],[valid,''],[{...valid,max_step:0},'key'],[{...valid,model:'remote'},'key'],[{...valid,previous_response_id:'x'},'key']])assert.notEqual(validateFixture(body,key),null);
  assert.equal(validateFixture(valid,'key'),null);
});
test('durable duplicate response across restart, rejects changed payload under same key',()=>{
  const dir=mkdtempSync(join(tmpdir(),'aion-fixture-'));const path=join(dir,'fixture.db');
  let journal=new FixtureJournal(path);
  try{
    const first=journal.execute(valid,'req_1');
    assert.equal(first.status,200);assert.equal(first.body.usage.total_tokens,0);
    journal.close();journal=new FixtureJournal(path);
    assert.deepEqual(journal.execute(valid,'req_1'),first);
    assert.equal(journal.execute({...valid,max_step:2},'req_1').status,409);
    assert.notEqual(journal.execute(valid,'req_2').body.id,first.body.id);
  }finally{journal.close();rmSync(dir,{recursive:true,force:true});}
});
test('loopback HTTP fixture rejects missing token and accepts only synthetic workload',async()=>{
  const journal=new FixtureJournal(':memory:');const token='test-only-token-01234567890123456789';
  const server=createFixtureServer({token,journal});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    const base='http://127.0.0.1:'+server.address().port+'/api/harness/v1';
    assert.equal((await fetch(base+'/harnesses')).status,401);
    const headers={authorization:'Bearer '+token,'content-type':'application/json','idempotency-key':'req_http'};
    assert.equal((await fetch(base+'/harnesses',{headers})).status,200);
    const bad=await fetch(base+'/responses',{method:'POST',headers,body:JSON.stringify({...valid,input:'other'})});assert.equal(bad.status,400);
    const ok=await fetch(base+'/responses',{method:'POST',headers,body:JSON.stringify(valid)});assert.equal(ok.status,200);
    assert.equal((await ok.json()).status,'completed');
  }finally{await new Promise(resolve=>server.close(resolve));journal.close();}
});
