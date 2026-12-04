import {login,api,ORG_A as A} from './h.mjs';
const sch=await login('scheda'); const id='0484e93e-8b6f-4d77-a518-32ab1551d02d';
let r=await api(sch,'PATCH',`/api/v1/plan-templates/${id}`,{name:'api rename archived',expected_revision:99},A);console.log('API rename archived (rev 99)',r.s,JSON.stringify(r.j).slice(0,200));
r=await api(sch,'PATCH',`/api/v1/plan-templates/${id}`,{name:'api rename archived',expected_revision:1},A);console.log('API rename archived (rev 1)',r.s,JSON.stringify(r.j).slice(0,200));
