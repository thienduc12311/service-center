import {login,apiAt,pg,ORG_A as A,ORG_B as B} from './h.mjs'; import {execSync} from 'node:child_process';
const Q=q=>execSync(`docker exec supabase_db_service-center psql -U postgres -Atc "${q}"`).toString().trim();
const S='http://localhost:4300';const log=(k,v)=>console.log(k.padEnd(66),v);
const T={ownera:await login('ownera'),admina:await login('admina'),scheda:await login('scheda'),scopeda:await login('scopeda'),mema:await login('mema'),ownerb:await login('ownerb')};
const PID='aaaaaaaa-0000-4000-8000-000000000040';
for(const c of Object.keys(T)){const org=c==='ownerb'?A:A;
 const g=await apiAt(S,T[c],'GET',`/api/v1/people/${PID}`,undefined,org);
 const p=await apiAt(S,T[c],'PATCH',`/api/v1/people/${PID}`,{last_name:'W11'+c},org);
 const l=await apiAt(S,T[c],'GET','/api/v1/people?search=Victim',undefined,org);
 const po=await apiAt(S,T[c],'POST','/api/v1/people',{first_name:'W11ins'},org);
 const row=Array.isArray(l.j)?l.j[0]:(l.j?.data?.[0]);
 log('ACL-03 '+c.padEnd(8)+' GET/PATCH/list/POST person',`${g.s}/${p.s}/${l.s}/${po.s}`+(row?' listfields='+Object.keys(row).filter(k=>/email|phone|birth|address|medical|note/.test(k)).join(',')||' listfields=(no contact keys)':''));
}
console.log('victim last_name after (should stay empty unless owner):',Q(`select coalesce(last_name,'') from people where id='${PID}'`));
Q(`delete from people where first_name='W11ins'`);Q(`update people set last_name=null where id='${PID}'`);
// ACL-05 prepared requests
const prep=Q(`select count(*) from assignments a join plans p on p.id=a.plan_id where p.organization_id='${A}' and a.visibility='prepared'`),rel=Q(`select count(*) from assignments a join plans p on p.id=a.plan_id where p.organization_id='${A}' and a.visibility='released'`);
log('ACL-05 fixture: prepared / released assignments in org A',prep+' / '+rel);
for(const c of ['ownera','admina','scheda','scopeda','mema','ownerb']){const r=await pg(T[c],'GET','/assignments?select=id,visibility,plan_id,person_id&limit=1000');const arr=Array.isArray(r.j)?r.j:[];const mine=Q(`select count(*) from people where profile_id=(select id from auth.users where email like '${c}.%' limit 1)`);log('ACL-05 raw assignments as '+c,`${r.s} rows=${arr.length} prepared=${arr.filter(x=>x.visibility==='prepared').length} released=${arr.filter(x=>x.visibility==='released').length}`);}
// member-visible preparedness via API
const mp=await apiAt(S,T.mema,'GET','/api/v1/me/assignments',undefined,A);log('ACL-05 mema /me/assignments',mp.s+' prepared in payload='+JSON.stringify(mp.j).includes('"prepared"'));
const pl=await apiAt(S,T.mema,'GET','/api/v1/me/calendar',undefined,A);log('ACL-05 mema /me/calendar',String(pl.s));
// ACL-04 roster writes
for(const c of ['scopeda','mema','scheda','admina']){const r=await apiAt(S,T[c],'POST',`/api/v1/teams/5454c528-42ea-44dc-b97a-73dbd3bd8e64/members`,{person_id:PID},A);log('ACL-04 '+c+' POST team member',r.s+' '+String(r.j.code||r.j.error||'').slice(0,40));}
Q(`delete from team_memberships where person_id='${PID}'`);
