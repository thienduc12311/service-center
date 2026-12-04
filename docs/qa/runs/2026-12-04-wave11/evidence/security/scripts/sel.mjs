import {login,SB,ANON,SVC,ORG_A as A,ORG_B as B} from './h.mjs';
const callers=['ownera','admina','scheda','scopeda','mema','ownerb','memb','outsider','anon'];
const cnt=async(T,path)=>{const r=await fetch(SB+'/rest/v1'+path,{headers:{apikey:ANON,...(T?{Authorization:'Bearer '+T}:{}),Prefer:'count=exact',Range:'0-0'}});return r.status>=400?'E'+r.status:Number((r.headers.get('content-range')||'*/0').split('/')[1]);};
const svc=(path)=>cnt(SVC,path);
const tok={};for(const c of callers)tok[c]=c==='anon'?null:await login(c);
// [table, filter builder by org]
const tabs=[['organizations',o=>`id=eq.${o}`],['organization_members',o=>`organization_id=eq.${o}`],['service_types',o=>`organization_id=eq.${o}`],['teams',o=>`organization_id=eq.${o}`],['plans',o=>`organization_id=eq.${o}`],['songs',o=>`organization_id=eq.${o}`],['media',o=>`organization_id=eq.${o}`],['notifications',o=>`organization_id=eq.${o}`],
 ['plan_templates',o=>`organization_id=eq.${o}`],['people_directory',o=>`organization_id=eq.${o}`],['people_owner_search',o=>`organization_id=eq.${o}`],['people',o=>`organization_id=eq.${o}`],['profiles',o=>`id=in.(${'x'})`]];
const out=[];
for(const [t,f] of tabs){ if(t==='profiles')continue; for(const o of [A,B]){ const oracle=await svc(`/${t}?${f(o)}&select=*`); for(const c of callers){ out.push({t,org:o===A?'A':'B',c,seen:await cnt(tok[c],`/${t}?${f(o)}&select=*`),oracle}); } } }
// child tables via plan_id/team_id/song_id: use in-filter on ids from svc
const ids=async(table,col,v)=>{const r=await fetch(SB+`/rest/v1/${table}?${col}=eq.${v}&select=id&limit=2000`,{headers:{apikey:SVC,Authorization:'Bearer '+SVC}});return (await r.json()).map(x=>x.id)};
for(const o of [A,B]){
 const planIds=await ids('plans','organization_id',o), teamIds=await ids('teams','organization_id',o), songIds=await ids('songs','organization_id',o);
 for(const [t,col,list] of [['plan_times','plan_id',planIds],['plan_items','plan_id',planIds],['plan_position_needs','plan_id',planIds],['plan_item_times','plan_id',planIds],['team_positions','team_id',teamIds],['team_memberships','team_id',teamIds],['arrangements','song_id',songIds]]){
  const f=`${col}=in.(${list.slice(0,300).join(',')})`; const oracle=await svc(`/${t}?${f}&select=*`);
  for(const c of callers) out.push({t,org:o===A?'A':'B',c,seen:await cnt(tok[c],`/${t}?${f}&select=*`),oracle});
 }
}
console.log(JSON.stringify(out));
