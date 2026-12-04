import {login,apiAt,SB,ANON,ORG_A as A} from './h.mjs';
const S='http://localhost:4300';const big='aaaaaaaa-0000-4000-8000-0000000000b0';
const pct=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.ceil(p/100*a.length)-1)].toFixed(0);
const N=25;
const tok={ownera:await login('ownera'),mema:await login('mema')};
const eps=[['GET /plans?page=1 (255 plans)','/api/v1/plans?page=1'],['GET /plans?search=Plan (255)','/api/v1/plans?search=Plan'],[`GET /plans/:id (1500 items)`,`/api/v1/plans/${big}`],['GET /songs?page=1 (922)','/api/v1/songs?page=1'],['GET /songs?search=a','/api/v1/songs?search=a'],['GET /people (≈540)','/api/v1/people'],['GET /people?search=a','/api/v1/people?search=a'],['GET /notifications','/api/v1/notifications'],['GET /me/context','/api/v1/me/context'],['GET /teams','/api/v1/teams'],['GET /reports/staffing 2026','/api/v1/reports/staffing?from=2026-01-01&to=2026-12-31'],['GET /reports/song-usage 2026','/api/v1/reports/song-usage?from=2026-01-01&to=2026-12-31']];
const out=[];
for(const who of ['ownera','mema']) for(const [n,p] of eps){const ts=[];let st;let size=0;for(let i=0;i<N;i++){const t0=performance.now();const r=await fetch(S+p,{headers:{Authorization:'Bearer '+tok[who],'X-Organization-Id':A}});const b=await r.arrayBuffer();ts.push(performance.now()-t0);st=r.status;size=b.byteLength;}
 out.push([who,n,st,size,pct(ts,50),pct(ts,95),Math.max(...ts).toFixed(0)]);}
for(const o of out)console.log(o.join(' | '));
// raw PostgREST under RLS
const raw=[['plan_items by plan (1500 rows)',`/plan_items?plan_id=eq.${big}&select=*`],['plan_items all (≈2250 org A + others, RLS)','/plan_items?select=id,plan_id&limit=3000'],['plans all','/plans?select=id,title&limit=1000'],['songs all (922)','/songs?select=id,title&limit=2000'],['people_directory','/people_directory?select=*&limit=1000'],['notifications','/notifications?select=*']];
for(const who of ['ownera','mema']) for(const [n,p] of raw){const ts=[];let rows=0,st;for(let i=0;i<N;i++){const t0=performance.now();const r=await fetch(SB+'/rest/v1'+p,{headers:{apikey:ANON,Authorization:'Bearer '+tok[who]}});const j=await r.json();ts.push(performance.now()-t0);st=r.status;rows=Array.isArray(j)?j.length:-1;}console.log(['RAW',who,n,st,rows+' rows',pct(ts,50),pct(ts,95)].join(' | '));}
