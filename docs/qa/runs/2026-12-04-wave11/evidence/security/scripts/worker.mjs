import {CRON} from './h.mjs';
const r=await fetch('http://localhost:4300/api/v1/internal/deliveries/run?limit=50',{method:process.argv[2]||'POST',headers:{Authorization:'Bearer '+CRON}});
console.log(new Date().toISOString(),r.status,(await r.text()).slice(0,600));
