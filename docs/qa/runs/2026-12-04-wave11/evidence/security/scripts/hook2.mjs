import {login,apiAt,CRON,ORG_A as A} from './h.mjs'; import http from 'node:http'; import {randomUUID} from 'node:crypto'; import {execSync} from 'node:child_process';
const Q=q=>execSync(`docker exec supabase_db_service-center psql -U postgres -Atc "${q}"`).toString().trim();
const log=(k,v)=>console.log(k.padEnd(62),v);const P='http://localhost:4650';
const own=await login('ownera');const hits=[];let mode='ok';
const srv=http.createServer((req,res)=>{let b='';req.on('data',d=>b+=d);req.on('end',()=>{hits.push({id:req.headers['webhook-id'],b});res.statusCode=mode==='500'?500:mode==='slow'?200:200;if(mode==='slow')setTimeout(()=>res.end('ok'),300);else res.end('ok');});});
await new Promise(r=>srv.listen(4651,'127.0.0.1',r));
let runs=0;const run=async()=>{runs++;const r=await fetch(P+'/api/v1/internal/deliveries/run?limit=50',{method:'POST',headers:{Authorization:'Bearer '+CRON}});return (await r.json()).webhooks;};
const c=await apiAt(P,own,'POST','/api/v1/integrations/webhooks',{url:'http://127.0.0.1:4651/hook',event_types:['plan.published'],idempotency_key:randomUUID()},A);const id=c.j.endpoint.id;
// idempotent registration replay
const c2=await apiAt(P,own,'POST','/api/v1/integrations/webhooks',{url:'http://127.0.0.1:4651/hook',event_types:['plan.published'],idempotency_key:randomUUID()},A);log('second endpoint same url (new key)',c2.s);
const c3=await apiAt(P,own,'POST','/api/v1/integrations/webhooks',{url:'http://127.0.0.1:4651/other',event_types:['plan.published'],idempotency_key:randomUUID()},A);
// 1. concurrency: 18 test events (cap per minute?) then 3 concurrent worker runs
let enq=0;for(let i=0;i<18;i++){const t=await apiAt(P,own,'POST',`/api/v1/integrations/webhooks/${id}/test`,{},A);if(t.s===202)enq++;else if(i===0||t.s!==202){log('test enqueue #'+i,t.s+' '+String(t.j.code||t.j.error));break;}}
log('events enqueued',String(enq));
mode='slow';const rs=await Promise.all([run(),run(),run()]);log('3 concurrent worker runs',JSON.stringify(rs));
const ids=hits.map(h=>h.id);log('receiver hits / unique webhook-ids / enqueued',`${hits.length} / ${new Set(ids).size} / ${enq}`);
log('db deliveries status',Q(`select string_agg(status||'='||n,',') from (select status,count(*) n from webhook_deliveries where endpoint_id='${id}' group by 1) x`));
// 2. retry/backoff -> dead letter
mode='500';const t=await apiAt(P,own,'POST',`/api/v1/integrations/webhooks/${id}/test`,{},A);const did=t.j.id;
const hist=[];for(let i=0;i<10;i++){await run();const row=Q(`select status||':'||attempts||':'||coalesce(last_error_code,'')||':'||(extract(epoch from next_attempt_at-now())::int) from webhook_deliveries where id='${did}'`);hist.push(row);if(row.startsWith('failed'))break;Q(`update webhook_deliveries set next_attempt_at=now() where id='${did}' and status='queued'`);}
log('backoff then dead-letter (status:attempts:err:secs-to-next)',hist.join(' | '));
log('attempt log rows',Q(`select count(*) from webhook_delivery_attempts where delivery_id='${did}'`).toString());
// manual retry of dead letter
mode='ok';const rt=await apiAt(P,own,'POST',`/api/v1/integrations/webhook-deliveries/${did}/retry`,{},A);log('manual retry of failed delivery',rt.s+' '+String(rt.j.status||rt.j.code||''));await run();log('  after worker: status',Q(`select status from webhook_deliveries where id='${did}'`));
const rt2=await apiAt(P,await login('ownerb'),'POST',`/api/v1/integrations/webhook-deliveries/${did}/retry`,{},'b5247919-53ca-480c-8463-57b4d87dc371');log('ownerb retry A delivery',String(rt2.s));
// payload privacy
log('payload leak scan (email/phone/note/token/title words)',String(hits.some(h=>/email|phone|password|token|note|title|body/i.test(h.b))));
// cleanup
for(const e of [id,c2.j.endpoint?.id,c3.j.endpoint?.id].filter(Boolean))await apiAt(P,own,'POST',`/api/v1/integrations/webhooks/${e}/revoke`,{},A);
srv.close();console.log('worker runs in this script:',runs);
