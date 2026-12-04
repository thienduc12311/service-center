import {login,SB,ANON} from './h.mjs';
const get=async(T,p)=>{const r=await fetch(SB+'/rest/v1'+p,{headers:{apikey:ANON,...(T?{Authorization:'Bearer '+T}:{}),Prefer:'count=exact',Range:'0-0'}});return r.status>=400?'E'+r.status:Number((r.headers.get('content-range')||'*/0').split('/')[1]);};
for(const c of ['ownera','mema','ownerb','memb','outsider',null]){const T=c?await login(c):null;console.log(c,'profiles',await get(T,'/profiles?select=id'),'atr',await get(T,'/assignment_time_responses?select=assignment_id'))}
