const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let list;
for (let i = 0; i < 20; i++) { try { list = await (await fetch('http://127.0.0.1:9225/json')).json(); break; } catch { await sleep(400); } }
const ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
let id = 0;
const send = (m, p = {}) => new Promise((res) => { const i = ++id; const h = (ev) => { const x = JSON.parse(ev.data); if (x.id === i) { ws.removeEventListener('message', h); res(x.result); } }; ws.addEventListener('message', h); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
await new Promise((r) => ws.addEventListener('open', r));
const fs = await import('node:fs');
const code = fs.readFileSync(process.argv[2], 'utf8');
const r = await send('Runtime.evaluate', { expression: `(()=>{${code}})()`, returnByValue: true, timeout: 110000 });
console.log(r.exceptionDetails ? JSON.stringify(r.exceptionDetails).slice(0, 800) : r.result.value);
process.exit(0);
