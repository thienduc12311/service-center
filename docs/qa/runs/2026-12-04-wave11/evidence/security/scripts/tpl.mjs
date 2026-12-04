import {login,api,pg,ORG_A as A,ORG_B as B} from './h.mjs';
const ST1='0cf7cdb4-3770-4c6b-91b8-55ac7a10faa3';
const own=await login('ownera'), sch=await login('scheda'), mem=await login('mema'), ob=await login('ownerb'), sc=await login('scopeda');
let r=await api(own,'POST','/api/v1/plan-templates',{kind:'plan',service_type_id:ST1,name:'W11 tpl',content:{items:[]}},A);
console.log('create',r.s,JSON.stringify(r.j).slice(0,200));
const id=r.j.id||r.j.template?.id; if(!id) process.exit();
const get=async()=> (await pg(own,'GET',`/plan_templates?id=eq.${id}&select=name,current_revision,archived_at,updated_by`)).j[0];
console.log('before',JSON.stringify(await get()));
// scheda has plans.edit only (org) -- use raw PostgREST
let p=await pg(sch,'PATCH',`/plan_templates?id=eq.${id}`,{current_revision:99,name:'RENAMED-BY-RAW'});
console.log('scheda raw PATCH current_revision+name',p.s,JSON.stringify(p.j).slice(0,160));
console.log('after',JSON.stringify(await get()));
// archive via raw PATCH (API requires reason? archived rule)
p=await pg(sch,'PATCH',`/plan_templates?id=eq.${id}`,{archived_at:new Date().toISOString()});
console.log('scheda raw archive',p.s,JSON.stringify(p.j).slice(0,120));
// rename archived template via raw
p=await pg(sch,'PATCH',`/plan_templates?id=eq.${id}`,{name:'RENAMED-WHILE-ARCHIVED'});
console.log('rename archived raw',p.s,JSON.stringify(p.j).slice(0,160));
const viaApi=await api(sch,'PATCH',`/api/v1/plan-templates/${id}`,{name:'api rename archived'},A);console.log('same rename via API',viaApi.s,JSON.stringify(viaApi.j).slice(0,160));
// negatives: member without plans.edit, scoped to other service type? other tenant, anon
for(const [n,T] of [['mema',mem],['ownerb',ob],['anon',null]]){const x=await pg(T,'PATCH',`/plan_templates?id=eq.${id}`,{name:'X-'+n});console.log(n,'raw PATCH',x.s,JSON.stringify(x.j).slice(0,100));}
const ins=await pg(sch,'POST','/plan_templates',{organization_id:A,service_type_id:ST1,kind:'plan',name:'raw insert',current_revision:5});console.log('scheda raw INSERT',ins.s,JSON.stringify(ins.j).slice(0,160));
const insB=await pg(ob,'POST','/plan_templates',{organization_id:A,service_type_id:ST1,kind:'plan',name:'x-tenant insert'});console.log('ownerb raw INSERT into A',insB.s,JSON.stringify(insB.j).slice(0,120));
console.log('final',JSON.stringify(await get()), 'id',id);
