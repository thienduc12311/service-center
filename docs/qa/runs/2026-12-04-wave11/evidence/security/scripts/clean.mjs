import {login,apiAt,ORG_A as A} from './h.mjs';const T=await login('ownera');
for(const id of ['50f2e536-7fc6-4cf1-ad56-b5a685c5f045','2749ac81-8087-4fc5-ae12-4a2c5e788372']){const r=await apiAt('http://localhost:4300',T,'POST',`/api/v1/integrations/webhooks/${id}/revoke`,{},A);console.log(id.slice(0,8),r.s);}
