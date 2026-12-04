import {login,api,ORG_A as A} from './h.mjs'; import fs from 'node:fs';
const ids=JSON.parse(fs.readFileSync('exports.json')); const T=await login('ownera');
for(const [k,id] of Object.entries(ids)){const d=await api(T,'POST',`/api/v1/reports/exports/${id}/download`,{},A);
 const url=d.j.url||d.j.signed_url||d.j.download_url; if(!url){console.log(k,d.s,JSON.stringify(d.j).slice(0,200));continue;}
 const r=await fetch(url.startsWith('http')?url:'http://127.0.0.1:54321'+url);const b=Buffer.from(await r.arrayBuffer());
 console.log(k.padEnd(14),r.status,'bytes',b.length,'first3=',b.subarray(0,3).toString('hex'),'BOM=',b[0]===0xEF&&b[1]===0xBB&&b[2]===0xBF,'ct=',r.headers.get('content-type'),'lines',b.toString('utf8').split('\n').length,'|',JSON.stringify(b.toString('utf8').slice(1,70)));
 if(k==='staffing')fs.writeFileSync('export-staffing.csv',b);}
