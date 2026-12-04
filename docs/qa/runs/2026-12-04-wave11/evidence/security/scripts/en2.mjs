import {login,SB,ANON} from './h.mjs';const t=await login('sa');
const r=await fetch(SB+'/auth/v1/factors',{method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+t,'content-type':'application/json'},body:JSON.stringify({factor_type:'totp',friendly_name:'w11-x'})});console.log(r.status,await r.text());
