import {login,SB,ANON,SVC,ORG_A as A,ORG_B as B} from './h.mjs';
const callers=['ownera','admina','scheda','scopeda','mema','ownerb','memb','outsider','anon'];
const cnt=async(T,path)=>{const r=await fetch(SB+'/rest/v1'+path,{headers:{apikey:ANON,...(T?{Authorization:'Bearer '+T}:{}),Prefer:'count=exact',Range:'0-0'}});return r.status>=400?'E'+r.status:Number((r.headers.get('content-range')||'*/0').split('/')[1]);};
const tok={};for(const c of callers)tok[c]=c==='anon'?null:await login(c);
const out=[];
for(const [t,p] of [['plan_times','plans'],['plan_items','plans'],['plan_position_needs','plans'],['plan_item_times','plans'],['arrangements','songs']]) for(const o of [A,B]){
 const q=`/${t}?select=id,${p}!inner(organization_id)&${p}.organization_id=eq.${o}`; const oracle=await cnt(SVC,q);
 for(const c of callers) out.push({t,org:o===A?'A':'B',c,seen:await cnt(tok[c],q),oracle});}
const byT={};for(const r of out){(byT[r.t]??={});(byT[r.t][r.org]??={oracle:r.oracle});byT[r.t][r.org][r.c]=r.seen;}
for(const [t,v] of Object.entries(byT))for(const org of ["A","B"]){const x=v[org];console.log(t.padEnd(22),org,"oracle="+String(x.oracle).padEnd(5),callers.map(c=>c+":"+x[c]).join(" "))}
