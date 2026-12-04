import {login,api,ORG_A as A} from './h.mjs'; import {execSync} from 'node:child_process'; import {randomUUID} from 'node:crypto';
const Q=q=>execSync(`docker exec supabase_db_service-center psql -U postgres -Atc "${q}"`).toString().trim();
const adm=await login('admina'), mem=await login('mema');
// --- FGH-D10: two concurrent plan-position deletes
const PLAN='ac3a1282-9322-462f-a0cd-2cf32c4f2c7f', BAND='5454c528-42ea-44dc-b97a-73dbd3bd8e64';
const tally={};let bad5=0,rowsGone=0;
for(let i=0;i<15;i++){
 const c=await api(adm,'POST',`/api/v1/plans/${PLAN}/positions`,{team_id:BAND,name:'W11 race '+i+' '+Date.now(),needed:1},A);
 const pid=c.j.position_id||c.j.id||c.j.position?.id||(Object.values(c.j).find(v=>typeof v==='string'&&/^[0-9a-f-]{36}$/.test(v)));
 if(!pid){console.log('create',c.s,JSON.stringify(c.j).slice(0,150));break;}
 const r=await Promise.all([0,1].map(()=>api(adm,'DELETE',`/api/v1/plans/${PLAN}/positions/${pid}`,undefined,A)));
 const k=r.map(x=>x.s).sort().join('/');tally[k]=(tally[k]||0)+1;if(r.some(x=>x.s>=500))bad5++;
 if(Q(`select count(*) from team_positions where id='${pid}'`)==='0')rowsGone++;
}
console.log('FGH-D10 15 iterations of 2 concurrent DELETE ->',JSON.stringify(tally),'5xx:',bad5,'rows gone:',rowsGone);
// --- CD-D10: 3 concurrent same-key replacement requests
const asg=Q(`select id from assignments where person_id='d27ce077-1fb5-4448-82f3-5dc48931061c' and status='unconfirmed' and position_id is not null order by id limit 10`).split('\n');
const t2={};let rows=[];
for(const id of asg){
 Q(`update assignments set status='declined' where id='${id}'`);
 const rev=Number(Q(`select request_revision from assignments where id='${id}'`));
 const body={assignment_id:id,expected_revision:rev,idempotency_key:randomUUID(),expires_at:new Date(Date.now()+86400e3).toISOString()};
 const r=await Promise.all([0,1,2].map(()=>api(mem,'POST','/api/v1/replacement-requests',body,A)));
 const k=r.map(x=>x.s).sort().join('/');t2[k]=(t2[k]||0)+1;
 const ids=new Set(r.filter(x=>x.s===201||x.s===200).map(x=>x.j.id));
 rows.push(Q(`select count(*) from replacement_requests where original_assignment_id='${id}'`)+'/'+ids.size);
 if(r.some(x=>x.s>=500))console.log('5xx',JSON.stringify(r.map(x=>x.j)));
 else if(r.some(x=>x.s===409)&&!globalThis.shown){globalThis.shown=1;console.log('sample 409 body:',JSON.stringify(r.find(x=>x.s===409).j));}
}
console.log('CD-D10 concurrent same-key replacement x'+asg.length,JSON.stringify(t2),'rows/distinct-ids per iter:',rows.join(' '));
