import {login,rpc,ORG_A as A,ORG_B as B} from './h.mjs';
for(const c of ['ownera','mema','ownerb','memb','outsider']){const T=await login(c);
 for(const [lab,args] of [['p_org=A',{p_org:A}],['p_org=B',{p_org:B}],['all',{p_all:true}]]){const r=await rpc(T,'my_org_context',args);
  const m=(r.j.memberships||[]);console.log(c,lab,'orgs=',m.map(x=>(x.organization_id||x.organization?.id||'?').slice(0,4)+':'+x.role).join(','),'disabled=',(r.j.disabled_organizations||[]).length, 'keys:',Object.keys(m[0]||{}).join(','));}}
