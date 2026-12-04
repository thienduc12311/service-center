import {login,api,adminApi,E,PW,ORG_A as A} from './h.mjs';
import {execSync} from 'node:child_process';
const Q=q=>execSync(`docker exec supabase_db_service-center psql -U postgres -Atc "${q}"`).toString().trim();
const T=await login('ownera'); const base='http://localhost:4650';
const acc=async(tok,session)=>{const r=await fetch(`${base}/api/v1/invitations/${tok}/accept`,{method:'POST',headers:{'content-type':'application/json',...(session?{Authorization:'Bearer '+session}:{})},body:JSON.stringify({password:PW})});return r.status;};
for(const [label,email,existing] of [['new-account',`w11race${Date.now()}@example.test`,false],['existing-confirmed-login',E('outsider'),true]]){
 const pid=Q(`insert into people(organization_id,first_name,email) values ('${A}','Race ${label}','${email}') returning id`).split('\n')[0];
 const inv=await api(T,'POST',`/api/v1/people/${pid}/invitations`,{role:'member'},A);
 const tok=new URL(inv.j.invite_url).searchParams.get('token');
 console.log(label,'invite',inv.s,Object.keys(inv.j).join(','),'tok?',!!tok);
 if(!tok)continue;
 const session=existing?await login('outsider'):null;
 const res=await Promise.all(Array.from({length:12},()=>acc(tok,session)));
 const tally={};res.forEach(s=>tally[s]=(tally[s]||0)+1);console.log(label,'12 concurrent accepts ->',JSON.stringify(tally),'5xx:',res.filter(s=>s>=500).length);
 console.log('  linked:',Q(`select count(*) from people where id='${pid}' and profile_id is not null`),' member rows:',Q(`select count(*) from organization_members m join people p on p.profile_id=m.user_id where p.id='${pid}' and m.organization_id='${A}'`));
}
