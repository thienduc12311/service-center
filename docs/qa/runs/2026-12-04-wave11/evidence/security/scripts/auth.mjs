import {login,apiAt,pg,SB,ANON,E,PW,ORG_A as A,ORG_B as B} from './h.mjs'; import {execSync} from 'node:child_process'; import {randomUUID} from 'node:crypto';
const Q=q=>execSync(`docker exec supabase_db_service-center psql -U postgres -Atc "${q}"`).toString().trim();
const S='http://localhost:4300';const log=(k,v)=>console.log(k.padEnd(68),v);
const ga=async(path,body,tk,m='POST')=>{const r=await fetch(SB+'/auth/v1'+path,{method:m,headers:{apikey:ANON,'content-type':'application/json',...(tk?{Authorization:'Bearer '+tk}:{})},body:body?JSON.stringify(body):undefined});return {s:r.status,j:await r.json().catch(()=>null)};};
// AUTH-01
let r=await ga('/token?grant_type=password',{email:E('mema'),password:'wrong-password'});log('AUTH-01 invalid password',r.s+' '+r.j.error_code);
r=await ga('/token?grant_type=password',{email:'nobody.qa20261204.sec@example.test',password:PW});log('AUTH-01 unknown email (same error shape, no enumeration)',r.s+' '+r.j.error_code+' '+r.j.msg);
const lr=await ga('/token?grant_type=password',{email:E('mema'),password:PW});const at=lr.j.access_token, rt=lr.j.refresh_token;
r=await apiAt(S,at,'GET','/api/v1/me');log('AUTH-01 API /me with valid token',r.s);
for(const [n,t] of [['garbage token','abc.def.ghi'],['empty bearer',''],['no header',null],['tampered signature',at.slice(0,-3)+'AAA']]){r=await apiAt(S,t,'GET','/api/v1/me');log('AUTH-01 /me '+n,String(r.s));}
// refresh then replay of old refresh token (reuse detection)
let rf=await ga('/token?grant_type=refresh_token',{refresh_token:rt});log('AUTH-01 refresh',rf.s+' newtoken='+!!rf.j.access_token);
const rt2=rf.j.refresh_token; const rf2=await ga('/token?grant_type=refresh_token',{refresh_token:rt});log('AUTH-01 reuse of rotated refresh token',rf2.s+' '+(rf2.j.error_code||''));
// sign-out invalidates refresh
const lo=await ga('/logout',null,rf.j.access_token);log('AUTH-01 sign out',String(lo.s));
const rf3=await ga('/token?grant_type=refresh_token',{refresh_token:rt2});log('AUTH-01 refresh after sign-out / reuse family',rf3.s+' '+(rf3.j.error_code||''));
r=await apiAt(S,rf.j.access_token,'GET','/api/v1/me');log('AUTH-01 API with access token after sign-out (stateless JWT)',String(r.s)+' (session_live policy check)');
// banned/blocked user? skip. Unconfirmed email login
const uemail='unconf'+Date.now()+'.qa20261204.sec@example.test';const su=await ga('/signup',{email:uemail,password:PW});log('AUTH-01 signup (email confirm required)',su.s+' session='+!!su.j.access_token);
const li=await ga('/token?grant_type=password',{email:uemail,password:PW});log('AUTH-01 login before confirming email',li.s+' '+(li.j.error_code||''));
// AUTH-02
const nu=await login('outsider');
r=await apiAt(S,nu,'GET','/api/v1/organizations/creation-policy');log('AUTH-02 creation-policy',r.s+' '+JSON.stringify(r.j).slice(0,100));
for(const [n,b] of [['invalid slug (caps/space)',{name:'x',slug:'Bad Slug!',timezone:'America/Toronto'}],['slug too short',{name:'x',slug:'a'}],['bad timezone',{name:'x',slug:'qa-20261204-sec-c',timezone:'Mars/Base'}],['empty name',{name:' ',slug:'qa-20261204-sec-c'}],['duplicate slug',{name:'dup',slug:'qa-20261204-sec-a'}],['script in name',{name:'<img src=x onerror=alert(1)>',slug:'qa-20261204-sec-c'}]]){r=await apiAt(S,nu,'POST','/api/v1/organizations',b);log('AUTH-02 create org: '+n,r.s+' '+String(r.j.code||r.j.error||'').slice(0,50));if(r.s===201)Q(`select 1`);}
const ex=Q(`select count(*) from organizations where slug='qa-20261204-sec-c'`);log('  org c exists?',ex);
if(ex==='1'){const oc=Q(`select id from organizations where slug='qa-20261204-sec-c'`);Q(`update organizations set name='QA sec c' where id='${oc}'`);}
r=await apiAt(S,await login('mema'),'PATCH',`/api/v1/organizations/${A}`,{name:'hijack'});log('AUTH-02 mema PATCH org A (member)',String(r.s));
r=await apiAt(S,await login('scheda'),'PATCH',`/api/v1/organizations/${A}`,{name:'hijack'});log('AUTH-02 scheda PATCH org A (scheduler)',String(r.s));
r=await apiAt(S,await login('ownerb'),'PATCH',`/api/v1/organizations/${A}`,{name:'hijack'});log('AUTH-02 ownerb PATCH org A (other tenant)',String(r.s));
r=await apiAt(S,null,'PATCH',`/api/v1/organizations/${A}`,{name:'hijack'});log('AUTH-02 anon PATCH org A',String(r.s));
const raw=await pg(await login('mema'),'PATCH',`/organizations?id=eq.${A}`,{name:'hijack-raw'});log('AUTH-02 raw PostgREST mema PATCH organizations',raw.s+' '+JSON.stringify(raw.j).slice(0,60));
const raw2=await pg(await login('ownera'),'PATCH',`/organizations?id=eq.${A}`,{storage_quota_bytes:1});log('AUTH-02 raw owner PATCH storage_quota_bytes (platform-only col?)',raw2.s+' '+JSON.stringify(raw2.j).slice(0,80));
console.log('  org A name now:',Q(`select name from organizations where id='${A}'`),'| quota:',Q(`select storage_quota_bytes from organizations where id='${A}'`));
// AUTH-03
const ow=await login('ownera');
r=await apiAt(S,ow,'GET','/api/v1/plans?page=1',undefined,undefined);log('AUTH-03 single-org owner without header (auto-resolves)',String(r.s));
r=await apiAt(S,ow,'GET','/api/v1/plans?page=1',undefined,'not-a-uuid');log('AUTH-03 invalid X-Organization-Id',String(r.s));
r=await apiAt(S,ow,'GET','/api/v1/plans?page=1',undefined,B);log('AUTH-03 foreign org id',r.s+' '+String(r.j.code||''));
r=await apiAt(S,ow,'GET','/api/v1/plans?page=1',undefined,'00000000-0000-4000-8000-000000000000');log('AUTH-03 nonexistent org id',r.s+' '+String(r.j.code||''));
r=await apiAt(S,ow,'GET',`/api/v1/plans?page=1&organization_id=${B}`,undefined,A);log('AUTH-03 header A + query organization_id=B (header wins?)',r.s+' total='+r.j.total);
// multi-org user: give mema membership in B temporarily
Q(`insert into organization_members(organization_id,user_id,role,status) values ('${B}','006adc8a-8e6d-4680-9be5-0c9b6c9cbfec','member','active') on conflict do nothing`);
const mm=await login('mema');
r=await apiAt(S,mm,'GET','/api/v1/plans?page=1');log('AUTH-03 multi-org, no header -> ambiguous',r.s+' '+String(r.j.code||r.j.error||'').slice(0,60));
const pa=await apiAt(S,mm,'GET','/api/v1/plans?page=1',undefined,A), pb=await apiAt(S,mm,'GET','/api/v1/plans?page=1',undefined,B);log('AUTH-03 multi-org switch A vs B totals',`A=${pa.j.total} B=${pb.j.total} (no overlap of ids: ${!pa.j.data.some(x=>pb.j.data.some(y=>y.id===x.id))})`);
const sa=await apiAt(S,mm,'GET','/api/v1/songs?page=1',undefined,B);log('AUTH-03 songs with org B header only B songs',String(sa.j.total));
const raw3=await pg(mm,'GET','/plans?select=organization_id&limit=1000');log('AUTH-03 raw PostgREST as multi-org: orgs seen',[...new Set(raw3.j.map(x=>x.organization_id.slice(0,4)))].join(','));
// revoke membership B (suspend)
Q(`update organization_members set status='suspended' where organization_id='${B}' and user_id='006adc8a-8e6d-4680-9be5-0c9b6c9cbfec'`);
r=await apiAt(S,mm,'GET','/api/v1/plans?page=1',undefined,B);log('AUTH-03 suspended membership B with header B',r.s+' '+String(r.j.code||''));
r=await apiAt(S,mm,'GET','/api/v1/plans?page=1');log('AUTH-03 after suspension, no header (auto A)',String(r.s));
const raw4=await pg(mm,'GET','/plans?select=organization_id&limit=1000');log('AUTH-03 raw PostgREST after suspension orgs',[...new Set(raw4.j.map(x=>x.organization_id.slice(0,4)))].join(','));
Q(`delete from organization_members where organization_id='${B}' and user_id='006adc8a-8e6d-4680-9be5-0c9b6c9cbfec'`);
r=await apiAt(S,mm,'GET','/api/v1/plans?page=1',undefined,B);log('AUTH-03 removed membership B header B',r.s);
// PROFILE-01
const mt=await login('mema');
r=await apiAt(S,mt,'PATCH','/api/v1/me',{full_name:'Mema QA',phone:'+1 555 0100'});log('PROFILE-01 PATCH own name/phone',r.s+' '+JSON.stringify(r.j).slice(0,100));
for(const [n,b] of [['empty full_name',{full_name:' '}],['too long',{full_name:'x'.repeat(121)}],['bad avatar url',{avatar_url:'notaurl'}],['inject email',{email:'evil@example.test'}],['inject id',{id:'b3a87912-fc13-4bbc-874d-634aad4eea51'}],['inject role/platform',{is_platform_admin:true}]]){r=await apiAt(S,mt,'PATCH','/api/v1/me',b);log('PROFILE-01 PATCH '+n,r.s+' '+String(r.j.code||'').slice(0,20));}
console.log('  mema profile email after:',Q(`select email from profiles where id='006adc8a-8e6d-4680-9be5-0c9b6c9cbfec'`));
for(const [n,b] of [['email',{email:'evil@example.test'}],['id',{id:randomUUID()}],['full_name own',{full_name:'Mema Raw'}]]){const x=await pg(mt,'PATCH','/profiles?id=eq.006adc8a-8e6d-4680-9be5-0c9b6c9cbfec',b);log('PROFILE-01 raw PATCH own '+n,x.s+' '+String(x.j.code||x.j.length));}
for(const [n,T] of [['mema->ownera',mt],['ownerb->mema',await login('ownerb')],['anon',null]]){const tgt=n==='mema->ownera'?'80d5e824-80a5-4840-9209-f71b4804592b':'006adc8a-8e6d-4680-9be5-0c9b6c9cbfec';const x=await pg(T,'PATCH',`/profiles?id=eq.${tgt}`,{full_name:'HACK'});log('PROFILE-01 raw PATCH other profile '+n,x.s+' rows='+(Array.isArray(x.j)?x.j.length:String(x.j.code)));}
r=await pg(mt,'GET','/profiles?select=email,phone&id=eq.006adc8a-8e6d-4680-9be5-0c9b6c9cbfec');log('PROFILE-01 raw SELECT contact columns (revoked?)',r.s+' '+String(r.j.code||''));
r=await apiAt(S,mt,'PATCH','/api/v1/me',{full_name:'Mema'});
