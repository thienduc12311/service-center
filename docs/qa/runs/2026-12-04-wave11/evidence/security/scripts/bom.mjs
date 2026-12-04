import {login,api,CRON,ORG_A as A,ORG_B as B} from './h.mjs';
import {randomUUID} from 'node:crypto';
const log=(k,v)=>console.log(k.padEnd(50),v);
const w=async(auth,method='GET')=>{const r=await fetch('http://localhost:4300/api/v1/internal/deliveries/run?limit=5',{method,headers:auth?{Authorization:auth}:{}});return r.status+' '+(await r.text()).slice(0,160)};
const T=await login('ownera'); const ob=await login('ownerb'); const mem=await login('mema');
const ids={};
for(const kind of ['staffing','participation','song_usage','run_times','schedule']){
 const r=await api(T,'POST','/api/v1/reports/exports',{kind,filters:{from:'2026-01-01',to:'2026-12-31'},idempotency_key:randomUUID()},A);
 ids[kind]=r.j.id||r.j.export?.id; log('request export '+kind,r.s+' '+JSON.stringify(r.j).slice(0,300));
}
console.log(JSON.stringify(ids)); import('node:fs').then(f=>f.writeFileSync('exports.json',JSON.stringify(ids)));
// cross-tenant: other tenant requests/downloads
for(const [k,id] of Object.entries(ids)){const d=await api(ob,'POST',`/api/v1/reports/exports/${id}/download`,{},B);log('ownerb download A export '+k,d.s);}
const d=await api(mem,'POST',`/api/v1/reports/exports/${Object.values(ids)[0]}/download`,{},A);log('mema (member) download other user export',d.s+' '+JSON.stringify(d.j).slice(0,80));
