import {login,api,ORG_A as A} from './h.mjs';
process.env.API='http://localhost:4650';
const T=await login('ownera'); const g=async(p)=>{const r=await fetch('http://localhost:4650'+p,{headers:{Authorization:'Bearer '+T,'X-Organization-Id':A}});return r.status+' '+(await r.text()).slice(0,90).replace(/\s+/g,' ')};
for(const p of ['/api/v1/plans?page=1','/api/v1/plans?page=100000','/api/v1/plans?page=100001','/api/v1/plans?page=1e21','/api/v1/plans?page=999999999999','/api/v1/songs?page=100000','/api/v1/songs?page=100001','/api/v1/songs?page=1e21','/api/v1/songs?page=-1','/api/v1/songs?page=0','/api/v1/people?page=100001','/api/v1/plans?per_page=100000'])console.log(p.padEnd(40),await g(p));
