import {login,pg,ORG_A as A} from './h.mjs';
import {execSync} from 'node:child_process';
const Q=q=>execSync(`docker exec supabase_db_service-center psql -U postgres -Atc "${q}"`).toString().trim();
const U='aaaaaaaa-0000-4000-8000-0000000000', ST1='0cf7cdb4-3770-4c6b-91b8-55ac7a10faa3', BANDA='5454c528-42ea-44dc-b97a-73dbd3bd8e64',TEAM2='39d2f6db-e6c9-4111-acb9-1609a3f4795f';
const callers=['ownera','admina','scheda','scopeda','mema','ownerb','memb','outsider','anon'];
const min={Prefer:'return=minimal'};
const out=[];
for(const c of callers){const T=c==='anon'?null:await login(c);
 // people (minimal): insert, update, delete
 const nm='W11p'+c;
 const i=await pg(T,'POST','/people',{organization_id:A,first_name:nm},min);
 const cnt=Number(Q(`select count(*) from people where first_name='${nm}'`));
 const u=await pg(T,'PATCH',`/people?id=eq.${U}40`,{last_name:'W11'+c},min);
 const lastn=Q(`select coalesce(last_name,'') from people where id='${U}40'`);
 const d=await pg(T,'DELETE',`/people?id=eq.${U}40`,null,min);
 const still=Number(Q(`select count(*) from people where id='${U}40'`));
 const s=await pg(T,'GET',`/people?id=eq.${U}40&select=id`);
 out.push({t:'people',c,ins:i.s+(i.j?.code?'/'+i.j.code:''),insRows:cnt,upd:u.s,updApplied:lastn===('W11'+c),del:d.s,victimSurvived:still===1,sel:s.s+(Array.isArray(s.j)?'/'+s.j.length:'/'+s.j?.code)});
 if(cnt) Q(`delete from people where first_name='${nm}'`);
 if(still===0) Q(`insert into people(id,organization_id,first_name) values ('${U}40','${A}','VictimPerson')`);
}
// plan_note_teams (no-op update) and service_type_teams (insert per victim)
for(const c of callers){const T=c==='anon'?null:await login(c);
 const f=`note_id=eq.${U}a0&team_id=eq.${BANDA}`;
 const ent=['ownera','admina','scheda','scopeda'].includes(c);
 const s=await pg(T,'GET',`/plan_note_teams?${f}`); const u=await pg(T,'PATCH',`/plan_note_teams?${f}`,{organization_id:A});
 const i=await pg(T,'POST','/plan_note_teams',{note_id:U+'a0',organization_id:A,team_id:TEAM2});
 let d; if(i.s===201){d=await pg(T,'DELETE',`/plan_note_teams?note_id=eq.${U}a0&team_id=eq.${TEAM2}`);} else {d=await pg(T,'DELETE',`/plan_note_teams?${f}`);}
 out.push({t:'plan_note_teams',c,ent,sees:Array.isArray(s.j)?s.j.length:s.s,upd:Array.isArray(u.j)?u.j.length:u.s,ins:i.s+(i.j?.code?'/'+i.j.code:''),del:Array.isArray(d.j)?d.j.length:d.s});
 if(!Number(Q(`select count(*) from plan_note_teams where note_id='${U}a0' and team_id='${BANDA}'`)))Q(`insert into plan_note_teams values ('${U}a0','${A}','${BANDA}')`);
}
for(const [vi,stid,ok] of [[0,ST1,['ownera','admina','scheda','scopeda']],[1,U+'01',['ownera','admina','scheda']]]) for(const c of callers){const T=c==='anon'?null:await login(c);
 const i=await pg(T,'POST','/service_type_teams',{service_type_id:stid,team_id:TEAM2,organization_id:A});
 let d='-'; if(i.s===201){const x=await pg(T,'DELETE',`/service_type_teams?service_type_id=eq.${stid}&team_id=eq.${TEAM2}`);d=x.j.length;}
 out.push({t:'service_type_teams',v:vi,c,ent:ok.includes(c),ins:i.s+(i.j?.code?'/'+i.j.code:''),del:d});
 Q(`delete from service_type_teams where team_id='${TEAM2}' and organization_id='${A}'`);
}
console.log(JSON.stringify(out));
