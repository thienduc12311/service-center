import {login,apiAt,CRON,ORG_A as A,ORG_B as B} from './h.mjs'; import http from 'node:http'; import {randomUUID,createHmac,timingSafeEqual} from 'node:crypto';
import {execSync} from 'node:child_process';
const Q=q=>execSync(`docker exec supabase_db_service-center psql -U postgres -Atc "${q}"`).toString().trim();
const log=(k,v)=>console.log(k.padEnd(60),v);
const P='http://localhost:4650', S='http://localhost:4300';
const own=await login('ownera'), mem=await login('mema'), ob=await login('ownerb'), adm=await login('admina');
const hits=[]; let mode='ok';
const srv=http.createServer((req,res)=>{let b='';req.on('data',d=>b+=d);req.on('end',()=>{hits.push({h:req.headers,b,url:req.url});if(mode==='500'){res.statusCode=500;res.end('x');}else if(mode==='302'){res.statusCode=302;res.setHeader('location','http://127.0.0.1:1/redir');res.end();}else{res.statusCode=200;res.end('ok');}});});
await new Promise(r=>srv.listen(4651,'127.0.0.1',r));
let runs=0;const run4650=async()=>{runs++;const r=await fetch(P+'/api/v1/internal/deliveries/run?limit=50',{method:'POST',headers:{Authorization:'Bearer '+CRON}});const j=await r.json();console.log('   worker run #'+runs,new Date().toISOString(),r.status,JSON.stringify(j.webhooks));return j;};
const reg=(base,T,u,org=A)=>apiAt(base,T,'POST','/api/v1/integrations/webhooks',{url:u,description:'W11 sec hook',event_types:['plan.published','plan.unpublished'],idempotency_key:randomUUID()},org);
for(const u of ['http://127.0.0.1:4651/hook','https://localhost/hook','https://127.0.0.1/hook','https://[::1]/hook','https://169.254.169.254/latest','https://[::ffff:127.0.0.1]/x','https://2130706433/x','https://0x7f.1/x','https://10.0.0.1/x','https://user:pw@example.com/x','ftp://example.com/x','https://localtest.me/x']){const r=await reg(S,own,u);log(':4300 register '+u,r.s+' '+String(r.j.code||r.j.error||'').slice(0,50));}
// authorization on registration (raw table + API)
for(const [n,T,org] of [['mema (member)',mem,A],['ownerb -> org A header',ob,A],['anon',null,A]]){const r=await reg(P,T,'http://127.0.0.1:4651/hook',org);log('register as '+n,r.s+' '+String(r.j.code||r.j.error||'').slice(0,50));}
// happy path on :4650
let c=await reg(P,own,'http://127.0.0.1:4651/hook'); log(':4650 register local receiver',c.s+' keys='+Object.keys(c.j).join(','));
const id=c.j.id||c.j.endpoint?.id; const secret=c.j.secret||c.j.signing_secret;
log('secret shown once, prefix ok',String(!!secret&&secret.startsWith('whsec_')));
const lst=await apiAt(P,own,'GET','/api/v1/integrations/webhooks',undefined,A);log('list does not re-expose secret',String(!JSON.stringify(lst.j).includes(secret)));
// raw PostgREST on webhook tables as other caller
const {pg}=await import('./h.mjs');
for(const [n,T] of [['ownerb',ob],['mema',mem],['anon',null],['ownera(admin)',own]]){const r=await pg(T,'GET','/webhook_endpoints?select=id,url,secret_ciphertext');log('raw SELECT webhook_endpoints as '+n,r.s+' '+JSON.stringify(r.j).slice(0,80));}
// live test-send
let t=await apiAt(P,own,'POST',`/api/v1/integrations/webhooks/${id}/test`,{},A);log('test-send enqueue',t.s+' '+JSON.stringify(t.j).slice(0,100));
await run4650();
log('receiver got delivery',String(hits.length));
if(hits.length){const h=hits[0];const key=Buffer.from(secret.slice(6),'base64');const exp='v1,'+createHmac('sha256',key).update(`${h.h['webhook-id']}.${h.h['webhook-timestamp']}.${h.b}`).digest('base64');
 log('signature verifies (own HMAC)',String(h.h['webhook-signature'].split(' ').includes(exp)));
 log('timestamp within 300s',String(Math.abs(Date.now()/1000-Number(h.h['webhook-timestamp']))<300));
 log('payload keys / no private fields',h.b.slice(0,300));
 log('headers id/type',h.h['webhook-id']+' ua='+h.h['user-agent']+' ct='+h.h['content-type']);
 log('tampered body fails verification',String(!h.h['webhook-signature'].split(' ').includes('v1,'+createHmac('sha256',key).update(`${h.h['webhook-id']}.${h.h['webhook-timestamp']}.${h.b}x`).digest('base64'))));
 log('old timestamp -> signature differs',String(!h.h['webhook-signature'].split(' ').includes('v1,'+createHmac('sha256',key).update(`${h.h['webhook-id']}.${Number(h.h['webhook-timestamp'])-3600}.${h.b}`).digest('base64'))));
}
const d1=await apiAt(P,own,'GET',`/api/v1/integrations/webhooks/${id}/deliveries`,undefined,A);log('deliveries list',d1.s+' '+JSON.stringify(d1.j).slice(0,220));
// failure + retry/backoff
mode='500'; t=await apiAt(P,own,'POST',`/api/v1/integrations/webhooks/${id}/test`,{},A); await run4650();
const d2=await apiAt(P,own,'GET',`/api/v1/integrations/webhooks/${id}/deliveries`,undefined,A);const arr=d2.j.data||d2.j; log('after 500: statuses',JSON.stringify((Array.isArray(arr)?arr:[]).map(x=>x.status+':'+x.attempts+':'+(x.last_error_code||x.error_code||x.status_code||'')).slice(0,4)));
mode='302'; t=await apiAt(P,own,'POST',`/api/v1/integrations/webhooks/${id}/test`,{},A); await run4650();
const d3=await apiAt(P,own,'GET',`/api/v1/integrations/webhooks/${id}/deliveries`,undefined,A);const arr3=d3.j.data||d3.j;log('after 302: latest',JSON.stringify((Array.isArray(arr3)?arr3:[]).slice(0,2).map(x=>({s:x.status,e:x.last_error_code||x.error_code,c:x.status_code}))));
log('redirect target never contacted (hits unchanged for /redir)',String(!hits.some(h=>h.url==='/redir')));
// cross-tenant on test/revoke/retry
for(const [n,T] of [['ownerb',ob],['mema',mem]]){for(const [lab,path] of [['test',`/api/v1/integrations/webhooks/${id}/test`],['revoke',`/api/v1/integrations/webhooks/${id}/revoke`],['enabled',`/api/v1/integrations/webhooks/${id}/enabled`]]){const r=await apiAt(P,T,'POST',path,lab==='enabled'?{enabled:false}:{},n==='ownerb'?B:A);log(`${n} POST ${lab} on A's endpoint (own org hdr)`,r.s);}}
const ra=await apiAt(P,ob,'POST',`/api/v1/integrations/webhooks/${id}/test`,{},A);log('ownerb with X-Organization-Id: A',ra.s);
// revoke then run: nothing delivered
mode='ok'; const before=hits.length; const rv=await apiAt(P,own,'POST',`/api/v1/integrations/webhooks/${id}/revoke`,{},A);log('revoke',rv.s);
const t2=await apiAt(P,own,'POST',`/api/v1/integrations/webhooks/${id}/test`,{},A);log('test-send after revoke',t2.s+' '+String(t2.j.error||'').slice(0,60));
await run4650();log('no delivery after revoke',String(hits.length===before));
log('receiver total hits',String(hits.length));
srv.close();
console.log('worker runs this script:',runs);
