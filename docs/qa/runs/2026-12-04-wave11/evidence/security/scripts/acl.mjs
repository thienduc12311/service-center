import {login,apiAt,pg,ORG_A as A,ORG_B as B} from './h.mjs'; import {execSync} from 'node:child_process';
const Q=q=>execSync(`docker exec supabase_db_service-center psql -U postgres -Atc "${q}"`).toString().trim();
const S='http://localhost:4300';const log=(k,v)=>console.log(k.padEnd(66),v);
const own=await login('ownera'),adm=await login('admina'),sch=await login('scheda'),mem=await login('mema'),ob=await login('ownerb'),sc=await login('scopeda');
const U={mema:'006adc8a-8e6d-4680-9be5-0c9b6c9cbfec',admina:'77b3b425-7999-43a5-8047-85f60c6e84cf',scheda:'4383b659-fc40-4965-b8f7-d8e230bf4184',ownerb:'b3a87912-fc13-4bbc-874d-634aad4eea51',ownera:'80d5e824-80a5-4840-9209-f71b4804592b'};
const ST1='0cf7cdb4-3770-4c6b-91b8-55ac7a10faa3',ST2='aaaaaaaa-0000-4000-8000-000000000001',BANDA='5454c528-42ea-44dc-b97a-73dbd3bd8e64',P1='ac3a1282-9322-462f-a0cd-2cf32c4f2c7f',P2='aaaaaaaa-0000-4000-8000-000000000002';
const STB=Q(`select id from service_types where organization_id='${B}' limit 1`), TEAMB=Q(`select id from teams where organization_id='${B}' limit 1`);
const put=(T,path,grants,org=A)=>apiAt(S,T,'PUT',path,{grants},org);
const ins=async(T,plan)=>{const r=await pg(T,'POST','/plan_items',{plan_id:plan,title:'W11 acl probe'});if(r.s===201)await pg(T,'DELETE',`/plan_items?id=eq.${r.j[0].id}`);return r.s;};
log('baseline mema raw INSERT plan_items st2 plan / st1 plan',(await ins(mem,P2))+' / '+(await ins(mem,P1)));
// grant plans.edit at service_type st2 to mema
let r=await put(own,`/api/v1/service-types/${ST2}/access`,[{user_id:U.mema,capability:'plans.edit'}]);log('owner grants mema plans.edit @service_type st2',r.s+' '+JSON.stringify(r.j).slice(0,100));
log('  mema raw INSERT: st2 plan (granted) / st1 plan (not granted)',(await ins(mem,P2))+' / '+(await ins(mem,P1)));
const ex=await apiAt(S,own,'GET',`/api/v1/access/explain?user_id=${U.mema}&capability=plans.edit&service_type_id=${ST2}`,undefined,A);log('  explain granted',ex.s+' '+JSON.stringify(ex.j).slice(0,160));
const ex2=await apiAt(S,own,'GET',`/api/v1/access/explain?user_id=${U.mema}&capability=plans.edit&service_type_id=${ST1}`,undefined,A);log('  explain other service type',ex2.s+' '+JSON.stringify(ex2.j).slice(0,160));
r=await put(own,`/api/v1/service-types/${ST2}/access`,[]);log('revoke (PUT empty)',r.s);
log('  mema raw INSERT after revoke st2',String(await ins(mem,P2)));
// every capability at every scope
const caps=['plans.edit','scheduling.manage','scheduling.override_conflicts','teams.manage','people.view_private','people.manage','songs.manage','media.manage'];
const scopes=[['organization','/api/v1/access/organization'],['service_type',`/api/v1/service-types/${ST2}/access`],['team',`/api/v1/teams/${BANDA}/access`]];
const matrix={};
for(const [sn,path] of scopes){matrix[sn]={};for(const c of caps){const x=await put(own,path,[{user_id:U.mema,capability:c}]);matrix[sn][c]=x.s+(x.s>=400?':'+String(x.j.code||'').slice(0,16):'');
  // cleanup (restore empty for mema only; org scope: restore previous empty set)
  await put(own,path,[]);}}
console.log(JSON.stringify(matrix,null,1));
// invalid scopes / foreign ids
log('grant @ service_type of other tenant',(await put(own,`/api/v1/service-types/${STB}/access`,[{user_id:U.mema,capability:'plans.edit'}])).s+'');
log('grant @ team of other tenant',(await put(own,`/api/v1/teams/${TEAMB}/access`,[{user_id:U.mema,capability:'teams.manage'}])).s+'');
r=await put(own,'/api/v1/access/organization',[{user_id:U.ownerb,capability:'plans.edit'}]);log('grant to a user from another tenant',r.s+' '+JSON.stringify(r.j).slice(0,100));
r=await put(own,'/api/v1/access/organization',[{user_id:U.mema,capability:'god.mode'}]);log('unknown capability',r.s);
r=await put(own,`/api/v1/service-types/00000000-0000-4000-8000-000000000000/access`,[]);log('nonexistent scope id',r.s);
r=await put(ob,`/api/v1/service-types/${ST2}/access`,[{user_id:U.mema,capability:'plans.edit'}],B);log('ownerb PUT on A service type (own org header)',r.s);
r=await put(ob,`/api/v1/service-types/${ST2}/access`,[{user_id:U.mema,capability:'plans.edit'}],A);log('ownerb PUT with X-Organization-Id A',r.s);
// self-promotion / lower roles
for(const [n,T,u] of [['mema',mem,U.mema],['scheda',sch,U.scheda],['scopeda',sc,'2854338c-4602-4a38-8ea0-7ac118e2e9de'],['admina',adm,U.admina]]){
 r=await put(T,'/api/v1/access/organization',[{user_id:u,capability:'people.manage'}]);log(n+' self-grants people.manage @org',r.s+' '+String(r.j.error||'').slice(0,60));
 if(n==='admina'){log('   admina effective people.manage?',Q(`select count(*) from private.effective_access_rows('${u}','${A}') where capability='people.manage'`));await put(own,'/api/v1/access/organization',[]);}
 r=await apiAt(S,T,'PATCH',`/api/v1/access/members/${u}`,{access_mode:'scoped'},A);log(n+' PATCH own access_mode',r.s);
}
r=await apiAt(S,adm,'PATCH',`/api/v1/access/members/${U.mema}`,{access_mode:'scoped'},A);log('admina PATCH mema access_mode (owner-only)',r.s);
r=await apiAt(S,mem,'GET','/api/v1/access/members',undefined,A);log('mema GET /access/members',r.s);
r=await apiAt(S,mem,'GET',`/api/v1/access/explain?user_id=${U.ownera}&capability=plans.edit`,undefined,A);log('mema explain owner (other user)',r.s);
r=await apiAt(S,mem,'GET',`/api/v1/access/explain?user_id=${U.mema}&capability=plans.edit`,undefined,A);log('mema explain self',r.s);
// raw role/membership writes
for(const [n,T,u,role] of [['mema self->admin',mem,U.mema,'admin'],['mema self->owner',mem,U.mema,'owner'],['admina self->owner',adm,U.admina,'owner'],['admina mema->admin',adm,U.mema,'admin'],['scheda mema->admin',sch,U.mema,'admin'],['ownerb mema->admin (A)',ob,U.mema,'admin']]){const x=await pg(T,'PATCH',`/organization_members?user_id=eq.${u}&organization_id=eq.${A}`,{role});log('raw PATCH organization_members role: '+n,x.s+' rows='+(Array.isArray(x.j)?x.j.length:JSON.stringify(x.j).slice(0,60)));}
for(const [n,T] of [['mema',mem],['admina',adm],['ownerb',ob]]){const x=await pg(T,'POST','/organization_members',{organization_id:A,user_id:U.mema,role:'admin',status:'active'});log('raw INSERT organization_members as '+n,x.s+' '+String(x.j.code||''));const d=await pg(T,'DELETE',`/organization_members?user_id=eq.${U.scheda}&organization_id=eq.${A}`);log('raw DELETE other member as '+n,d.s+' rows='+(Array.isArray(d.j)?d.j.length:''));}
console.log('roles after:',Q(`select string_agg(u.email||'='||m.role,', ') from organization_members m join auth.users u on u.id=m.user_id where m.organization_id='${A}' and u.email like any(array['ownera%','admina%','mema%','scheda%'])`));
