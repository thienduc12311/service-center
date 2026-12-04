import {login,apiAt,pg,SB,ANON,ORG_A as A,ORG_B as B} from './h.mjs'; import {randomUUID} from 'node:crypto'; import {execSync} from 'node:child_process';
const Q=q=>execSync(`docker exec supabase_db_service-center psql -U postgres -Atc "${q}"`).toString().trim();
const S='http://localhost:4300';const log=(k,v)=>console.log(k.padEnd(66),v);
const own=await login('ownera'),adm=await login('admina'),mem=await login('mema'),ob=await login('ownerb'),sch=await login('scheda');
const mk=(T,org,scopes,extra={})=>apiAt(S,T,'POST','/api/v1/integrations/credentials',{name:'W11 key',scopes,idempotency_key:randomUUID(),...extra},org);
let k=await mk(own,A,['plans.read']);log('create credential (plans.read)',k.s+' keys='+Object.keys(k.j).join(','));
const key=k.j.secret||k.j.api_key||k.j.key; const cid=k.j.credential?.id||k.j.id;
log('secret shown, prefix sck_',String(typeof key==='string'&&key.startsWith('sck_')));
const lst=await apiAt(S,own,'GET','/api/v1/integrations/credentials',undefined,A);log('list does not re-expose secret',String(!JSON.stringify(lst.j).includes(key)));
log('raw PostgREST api_credentials as ownerb/mema/anon/owner',JSON.stringify(await Promise.all([ob,mem,null,own].map(async t=>(await pg(t,'GET','/api_credentials?select=*')).s))));
for(const [n,T,org] of [['mema (member)',mem,A],['scheda (scheduler)',sch,A],['ownerb header A',ob,A],['anon',null,A]]){const r=await mk(T,org,['plans.read']);log('create credential as '+n,String(r.s));}
const ext=async(path,tk,extra)=>{const r=await fetch(S+'/api/external/v1'+path,{headers:{...(tk?{Authorization:'Bearer '+tk}:{}),...extra}});return {s:r.status,j:await r.json().catch(()=>null),h:r.headers};};
let r=await ext('/plans',key);log('external GET /plans (scope plans.read)',r.s+' n='+(r.j?.data?.length)+' orgs='+[...new Set((r.j?.data||[]).map(x=>x.organization_id))].length+' RL='+r.h.get('ratelimit-limit')+'/'+r.h.get('ratelimit-remaining'));
const planKeys=Object.keys((r.j?.data||[{}])[0]);log('  plan projection fields',planKeys.join(','));
r=await ext('/songs',key);log('external GET /songs (no scope)',r.s+' '+r.j?.code);
r=await ext('/plans',null);log('external no key',r.s+' '+r.j?.code);
r=await ext('/plans','sck_bad_'+'x'.repeat(30));log('external malformed key',r.s+' '+r.j?.code);
r=await ext('/plans',await login('ownera'));log('external with a Supabase session JWT',r.s+' '+r.j?.code);
r=await apiAt(S,null,'GET','/api/v1/plans?page=1',undefined,A,{Authorization:'Bearer '+key});log('first-party /plans with API key',r.s);
r=await ext('/plans/00000000-0000-4000-8000-000000000000',key);log('external plan by unknown id',r.s);
const foreignPlan=Q(`select id from plans where organization_id='${B}' limit 1`);r=await ext('/plans/'+foreignPlan,key);log('external plan of another tenant (id forged)',r.s);
r=await ext('/plans?page=100001',key);log('external page cap',r.s);
r=await ext('/plans?per_page=1000',key);log('external per_page=1000',r.s);
// write surfaces unavailable
for(const m of ['POST','PUT','PATCH','DELETE']){const x=await fetch(S+'/api/external/v1/plans',{method:m,headers:{Authorization:'Bearer '+key,'content-type':'application/json'},body:'{}'});log('external '+m+' /plans',String(x.status));}
// rate limit
const k2=await mk(own,A,['plans.read'],{rate_limit_per_minute:3});const key2=k2.j.secret||k2.j.api_key;const st=[];for(let i=0;i<6;i++){const x=await ext('/plans',key2);st.push(x.s);}log('rate limit 3/min: 6 calls',st.join(','));
// scope ceiling: org B owner credential reads only B
const kb=await mk(ob,B,['plans.read','songs.read']);const keyb=kb.j.secret||kb.j.api_key;r=await ext('/plans',keyb);log('org B key /plans orgs seen',[...new Set((r.j?.data||[]).map(x=>x.organization_id))].map(x=>x===B?'B':'OTHER').join(','));
r=await ext('/plans/'+Q(`select id from plans where organization_id='${A}' limit 1`),keyb);log('org B key reading org A plan id',String(r.s));
// expire / revoke
const rv=await apiAt(S,own,'POST',`/api/v1/integrations/credentials/${cid}/revoke`,{},A);log('revoke',String(rv.s));
r=await ext('/plans',key);log('revoked key',r.s+' '+r.j?.code);
const ke=await mk(own,A,['plans.read'],{expires_at:new Date(Date.now()+2000).toISOString()});const keye=ke.j.secret||ke.j.api_key;log('create key expiring in 2s',String(ke.s));await new Promise(z=>setTimeout(z,3000));r=await ext('/plans',keye);log('expired key',r.s+' '+r.j?.code);
const kp=await mk(own,A,['plans.read'],{expires_at:'2020-01-01T00:00:00Z'});log('create key already expired',String(kp.s));
r=await apiAt(S,ob,'POST',`/api/v1/integrations/credentials/${cid}/revoke`,{},B);log('ownerb revoke A credential',String(r.s));
// issuer demoted -> key inactive?
const kd=await mk(adm,A,['plans.read']);const keyd=kd.j.secret||kd.j.api_key;Q(`update organization_members set role='member' where user_id='77b3b425-7999-43a5-8047-85f60c6e84cf' and organization_id='${A}'`);r=await ext('/plans',keyd);log('key issued by admin after admin demoted to member',r.s+' '+r.j?.code);Q(`update organization_members set role='admin' where user_id='77b3b425-7999-43a5-8047-85f60c6e84cf' and organization_id='${A}'`);
r=await ext('/plans',keyd);log('  after role restored',String(r.s));
// log leakage
