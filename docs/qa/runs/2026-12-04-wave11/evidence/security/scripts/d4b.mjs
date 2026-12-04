import {login,api,ORG_A as A} from './h.mjs'; import {execSync} from 'node:child_process';
const T=await login('ownera');const pid=execSync(`docker exec supabase_db_service-center psql -U postgres -Atc "select id from people where first_name='Race new-account' limit 1"`).toString().trim();
const inv=await api(T,'POST',`/api/v1/people/${pid}/invitations`,{role:'member'},A);console.log(inv.s,inv.j.invite_url?.replace(/[A-Za-z0-9_-]{20,}/,'<TOK>'),inv.j.invite_url?.length);
