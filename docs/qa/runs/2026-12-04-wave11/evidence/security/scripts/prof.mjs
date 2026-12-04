import {login,pg,SB,ANON,SVC} from './h.mjs';
const cnt=async(T,path)=>{const r=await fetch(SB+'/rest/v1'+path,{headers:{apikey:T?ANON:ANON,...(T?{Authorization:'Bearer '+T}:{}),Prefer:'count=exact',Range:'0-0'}});return r.status>=400?'E'+r.status:Number((r.headers.get('content-range')||'*/0').split('/')[1]);};
for(const c of ['ownera','mema','ownerb','memb','outsider',null]){const T=c?await login(c):null;
 const out={c};
 for(const t of ['profiles','conversation_messages','plan_item_comments','arrangement_file_links','notifications','attachments','user_blocks','conversation_message_reports','assignment_time_responses','assignment_attendance_times','organization_members']) out[t]=await cnt(T,`/${t}?select=*`);
 console.log(JSON.stringify(out));}
