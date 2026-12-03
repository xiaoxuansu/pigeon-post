const list = await (await fetch('http://127.0.0.1:9224/json')).json();
const ws = new WebSocket(list.find(x => x.type === 'page').webSocketDebuggerUrl);
let id = 0;
const send = (m, p = {}) => new Promise((res) => { const i = ++id; const h = (ev) => { const x = JSON.parse(ev.data); if (x.id === i) { ws.removeEventListener('message', h); res(x.result); } }; ws.addEventListener('message', h); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fs = await import('node:fs');
await new Promise(r => ws.addEventListener('open', r));
for (const t of process.argv.slice(2)) {
  await send('Page.navigate', { url: `http://localhost:8472/frame.html?t=${t}` });
  for (let k = 0; k < 80; k++) { await sleep(400); const title = (await send('Runtime.evaluate', { expression: 'document.title', returnByValue: true })).result?.value; if (title === 'done') break; }
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
  fs.writeFileSync(`frame-${t}.jpg`, Buffer.from(shot.data, 'base64'));
  console.log('frame', t);
}
process.exit(0);
