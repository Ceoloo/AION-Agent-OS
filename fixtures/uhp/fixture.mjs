// Synthetic UHP compatibility fixture; no real agents, tools, models or external calls.
import { createHash, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
export function validateFixture(body,key){
  if(typeof key!=="string"||!/^[A-Za-z0-9_.:-]{1,128}$/.test(key))return "invalid_idempotency_key";
  if(!body||typeof body!=="object"||Array.isArray(body))return "invalid_request";
  if(Object.keys(body).some(k=>!["input","stream","metadata","model","max_step"].includes(k)))return "unsupported_field";
  if(body.input!=="aion.fixture.smoke.v1"||body.stream!==false)return "synthetic_only";
  const m=body.metadata;
  if(!m||typeof m!=="object"||Array.isArray(m)||Object.keys(m).length!==1||m.harness_id!=="aion-fixture")return "invalid_harness_scope";
  if(body.model!==undefined&&body.model!=="deterministic-fixture")return "unsupported_model";
  if(body.max_step!==undefined&&(!Number.isSafeInteger(body.max_step)||body.max_step<1))return "invalid_budget";
  return null;
}
export function fixtureResult(id){
  return {id,status:"completed",model:"deterministic-fixture",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"AION synthetic fixture complete"}]}],usage:{input_tokens:0,output_tokens:0,total_tokens:0},metadata:{fixture:true}};
}
export class FixtureJournal {
  constructor(path) {
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS fixture_responses (request_key TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, response TEXT NOT NULL)');
  }
  execute(body,key) {
    const error = validateFixture(body,key);
    if(error) return {status:400,body:{error:{code:error}}};
    const fingerprint=createHash('sha256').update(JSON.stringify([body.input,body.stream,body.metadata.harness_id,body.model??null,body.max_step??null])).digest('hex');
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const prior=this.db.prepare('SELECT fingerprint,response FROM fixture_responses WHERE request_key=?').get(key);
      let result;
      if(prior) {
        result=prior.fingerprint===fingerprint ? {status:200,body:JSON.parse(prior.response)} : {status:409,body:{error:{code:'idempotency_conflict'}}};
      } else {
        const id='fixture_'+createHash('sha256').update(key).digest('hex');
        const response=fixtureResult(id);
        this.db.prepare('INSERT INTO fixture_responses VALUES (?,?,?)').run(key,fingerprint,JSON.stringify(response));
        result={status:200,body:response};
      }
      this.db.exec('COMMIT');
      return result;
    } catch(error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  close(){this.db.close();}
}
function authorized(header,token) {
  if(typeof header!=='string')return false;
  const a=Buffer.from(header),b=Buffer.from('Bearer '+token);
  return a.length===b.length && timingSafeEqual(a,b);
}
export function createFixtureServer({token,journal}) {
  if(typeof token!=='string'||token.length<32)throw new Error('explicit fixture token (32+ characters) required');
  const server=createServer(async(req,res)=>{
    const send=(status,body)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(body));};
    if(!authorized(req.headers.authorization,token))return send(401,{error:{code:'unauthorized'}});
    if(req.method==='GET'&&req.url==='/api/harness/v1/harnesses')return send(200,{harnesses:[{id:'aion-fixture',base:'fixture',defaultModel:'deterministic-fixture'}]});
    if(req.method!=='POST'||req.url!=='/api/harness/v1/responses')return send(404,{error:{code:'unsupported_route'}});
    let body;
    try{
      let bytes=0;const chunks=[];
      for await(const chunk of req){bytes+=chunk.length;if(bytes>4096){res.writeHead(413);res.end();return;}chunks.push(chunk);}
      body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    }catch{return send(400,{error:{code:'invalid_json'}});}
    try{const result=journal.execute(body,req.headers['idempotency-key']);return send(result.status,result.body);}
    catch{return send(503,{error:{code:'fixture_journal_unavailable'}});}
  });
  server.requestTimeout=5000;server.headersTimeout=5000;
  return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.env.AION_FIXTURE_ENABLED!=='true'||process.env.AION_ENVIRONMENT!=='local')throw new Error('fixture explicitly enabled only in local environment');
  const path=process.env.AION_FIXTURE_DB;
  if(!path||path===':memory:')throw new Error('explicit persistent fixture database path required');
  process.umask(0o077);
  const journal=new FixtureJournal(path);
  const server=createFixtureServer({token:process.env.AION_FIXTURE_TOKEN,journal});
  server.listen(8789,'127.0.0.1');
  process.on('SIGTERM',()=>server.close(()=>journal.close()));
}
