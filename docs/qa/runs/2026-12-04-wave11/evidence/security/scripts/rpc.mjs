import {login,rpc,pg,ORG_A as A,ORG_B as B} from './h.mjs';
const callers=['ownera','admina','scheda','scopeda','mema','ownerb','memb','outsider','anon'];
const CA='46a225ee-6dad-4c0a-b229-d293380245ca', CB='7b5a3a3f-453c-4842-b799-51de54da04cc';
const sm=r=>{const j=r.j;let d;if(Array.isArray(j))d='arr'+j.length;else if(j&&j.code)d=j.code+':'+(j.message||'').slice(0,40);else if(j&&typeof j==='object')d='obj{'+Object.keys(j).slice(0,5).join(',')+'}'+(j.total!==undefined?' total='+j.total:'');else d=String(j).slice(0,40);return r.s+' '+d;};
for(const c of callers){const T=c==='anon'?null:await login(c);
 const row={c};
 row.ctxA=sm(await rpc(T,'my_org_context',{p_org:A}));
 row.ctxB=sm(await rpc(T,'my_org_context',{p_org:B}));
 row.ctxAll=sm(await rpc(T,'my_org_context',{p_all:true}));
 row.convPageA=sm(await rpc(T,'my_conversations_page',{p_organization_id:A,p_limit:10}));
 row.convPageB=sm(await rpc(T,'my_conversations_page',{p_organization_id:B,p_limit:10}));
 row.convA=sm(await rpc(T,'my_conversation',{p_organization_id:A,p_conversation_id:CA}));
 row.convAviaB=sm(await rpc(T,'my_conversation',{p_organization_id:B,p_conversation_id:CA}));
 row.songsA=sm(await rpc(T,'list_curated_songs',{p_org:A,p_query:{}}));
 row.songsB=sm(await rpc(T,'list_curated_songs',{p_org:B,p_query:{}}));
 row.priv=sm(await rpc(T,'capability_for',{p_user:'80d5e824-80a5-4840-9209-f71b4804592b',p_org:A,p_cap:'plans.edit'}));
 console.log(JSON.stringify(row));
}
// private schema reachable via REST?
const T=await login('ownera');
const r=await fetch(process.env.SB||'http://127.0.0.1:54321/rest/v1/rpc/effective_access_rows',{method:'POST',headers:{'Content-Profile':'private',apikey:(await import('./h.mjs')).ANON,Authorization:'Bearer '+T,'content-type':'application/json'},body:JSON.stringify({p_user:'80d5e824-80a5-4840-9209-f71b4804592b',p_org:A})});console.log('private schema via Content-Profile:',r.status,(await r.text()).slice(0,120));
