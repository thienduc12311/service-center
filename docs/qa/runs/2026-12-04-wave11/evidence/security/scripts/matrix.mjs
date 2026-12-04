import {login,pg,ORG_A as A} from './h.mjs';
import {execSync} from 'node:child_process';
const Q=q=>execSync(`docker exec supabase_db_service-center psql -U postgres -Atc "${q}"`).toString().trim();
const U='aaaaaaaa-0000-4000-8000-0000000000';
const ST1='0cf7cdb4-3770-4c6b-91b8-55ac7a10faa3', P1='ac3a1282-9322-462f-a0cd-2cf32c4f2c7f', P2=U+'02';
const BANDA='5454c528-42ea-44dc-b97a-73dbd3bd8e64', TEAM2='39d2f6db-e6c9-4111-acb9-1609a3f4795f', TEAM3='d76704ae-c38a-42f2-af73-851c6f29b708';
const OWNERA_PERSON='1738b2e9-3836-4988-8194-1db996a2e188';
const callers=['ownera','admina','scheda','scopeda','mema','ownerb','memb','outsider','anon'];
const OWN=['ownera'], ADM=['ownera','admina','scheda'], PLAN1=[...ADM,'scopeda'], PLAN2=ADM;
const tok={}; for(const c of callers) tok[c]=c==='anon'?null:await login(c);
let n=0;
const specs=[
 {t:'plan_items',v:[{f:`id=eq.${U}10`,ok:PLAN1},{f:`id=eq.${U}11`,ok:PLAN2}],ins:p=>({plan_id:p,title:'W11 ins'}),insPlan:[P1,P2],upd:{title:'W11 upd'}},
 {t:'plan_times',v:[{f:`id=eq.${U}20`,ok:PLAN1},{f:`id=eq.${U}21`,ok:PLAN2}],ins:p=>({plan_id:p,starts_at:'2030-01-01T10:00:00Z',ends_at:'2030-01-01T11:00:00Z'}),insPlan:[P1,P2],upd:{name:'W11 upd'}},
 {t:'plan_position_needs',v:[{f:`id=eq.${U}30`,ok:PLAN1},{f:`id=eq.${U}31`,ok:PLAN2}],ins:p=>({plan_id:p,position_id:U+'60',needed:1}),insPlan:[P1,P2],upd:{needed:2}},
 {t:'people',v:[{f:`id=eq.${U}40`,ok:OWN}],ins:()=>({organization_id:A,first_name:'W11ins'}),upd:{last_name:'W11'}},
 {t:'songs',v:[{f:`id=eq.${U}50`,ok:ADM}],ins:()=>({organization_id:A,title:'W11ins'}),upd:{notes:'W11'}},
 {t:'arrangements',v:[{f:`id=eq.${U}51`,ok:ADM}],ins:()=>({song_id:U+'50',name:'W11ins'}),upd:{name:'W11u'}},
 {t:'team_positions',v:[{f:`id=eq.${U}60`,ok:ADM}],ins:()=>({team_id:BANDA,name:'W11ins'}),upd:{name:'W11u'}},
 {t:'songbooks',v:[{f:`id=eq.${U}70`,ok:ADM}],ins:()=>({organization_id:A,title:'W11ins'}),upd:{description:'W11'}},
 {t:'songbook_items',v:[{f:`id=eq.${U}71`,ok:ADM}],ins:()=>({songbook_id:U+'70',song_id:U+'52'}),upd:{sort_order:5}},
 {t:'plan_note_teams',v:[{f:`note_id=eq.${U}a0&team_id=eq.${BANDA}`,ok:PLAN1}],ins:()=>({note_id:U+'a0',organization_id:A,team_id:TEAM2}),upd:{team_id:TEAM2}},
 {t:'person_tags',v:[{f:`person_id=eq.${U}40&tag=eq.victimtag`,ok:OWN}],ins:()=>({organization_id:A,person_id:OWNERA_PERSON,tag:'victimtag'}),upd:{tag:'victimtag'}},
 {t:'person_tag_catalog',v:[{f:`tag=eq.victimtag&organization_id=eq.${A}`,ok:OWN}],ins:()=>({organization_id:A,tag:'w11newtag'}),upd:{group_id:U+'80'}},
 {t:'person_tag_groups',v:[{f:`id=eq.${U}80`,ok:OWN}],ins:()=>({organization_id:A,name:'W11ins'}),upd:{name:'W11u'}},
 {t:'scheduling_preferences',v:[{f:`id=eq.${U}90`,ok:['ownera','admina','scheda']}],ins:()=>({organization_id:A,person_id:OWNERA_PERSON,team_id:BANDA}),upd:{max_per_month:3}},
 {t:'service_type_teams',v:[{f:`service_type_id=eq.${ST1}&team_id=eq.${BANDA}`,ok:PLAN1},{f:`service_type_id=eq.${U}01&team_id=eq.${BANDA}`,ok:PLAN2}],ins:()=>({service_type_id:ST1,team_id:TEAM2,organization_id:A}),upd:{team_id:BANDA}},
 {t:'team_related_visibility',v:[{f:`team_id=eq.${TEAM2}&related_team_id=eq.${BANDA}`,ok:ADM}],ins:()=>({team_id:TEAM2,related_team_id:TEAM3,organization_id:A}),upd:{team_id:TEAM2}},
 {t:'team_tag_rules',v:[{f:`team_id=eq.${BANDA}&tag=eq.victimtag`,ok:ADM}],ins:()=>({team_id:BANDA,organization_id:A,tag:'w11newtag'}),upd:{tag:'victimtag'}},
];
const out=[];
for(const sp of specs){
 for(const [vi,v] of sp.v.entries()){
  for(const c of callers){
   const ent=v.ok.includes(c); const T=tok[c];
   // SELECT
   const sel=await pg(T,'GET',`/${sp.t}?${v.f}&select=*`);
   const sees=Array.isArray(sel.j)?sel.j.length:-1;
   // UPDATE
   const u=await pg(T,'PATCH',`/${sp.t}?${v.f}`,sp.upd);
   const upd=Array.isArray(u.j)?u.j.length:`ERR${u.s}`;
   // INSERT
   let insS, insRow;
   const body=sp.ins(sp.insPlan?sp.insPlan[vi]:undefined);
   const i=await pg(T,'POST',`/${sp.t}`,body);
   insS=i.s; let insCode=i.j?.code;
   // DELETE: entitled -> delete the inserted row; non-entitled -> try victim
   let del;
   if(ent && i.s===201){ // delete inserted row
     const row=i.j[0]; const f=row.id?`id=eq.${row.id}`:Object.entries(body).filter(([k])=>['note_id','team_id','person_id','tag','organization_id','service_type_id','related_team_id'].includes(k)).map(([k,vv])=>`${k}=eq.${vv}`).join('&');
     const d=await pg(T,'DELETE',`/${sp.t}?${f}`); del=Array.isArray(d.j)?d.j.length:`ERR${d.s}`;
   } else { const d=await pg(T,'DELETE',`/${sp.t}?${v.f}`); del=Array.isArray(d.j)?d.j.length:`ERR${d.s}:${d.j?.code}`; if(ent) del='(no row)'+del; }
   out.push({t:sp.t,v:vi,c,ent,sees,upd,ins:insS+(insCode?'/'+insCode:''),del});
  }
 }
}
console.log(JSON.stringify(out));
