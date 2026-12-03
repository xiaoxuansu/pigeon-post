const list = await (await fetch('http://127.0.0.1:9224/json')).json();
const ws = new WebSocket(list.find(x => x.type === 'page').webSocketDebuggerUrl);
let id = 0;
const send = (m, p = {}) => new Promise((res) => { const i = ++id; const h = (ev) => { const x = JSON.parse(ev.data); if (x.id === i) { ws.removeEventListener('message', h); res(x.result); } }; ws.addEventListener('message', h); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fs = await import('node:fs');
await new Promise(r => ws.addEventListener('open', r));
const jobs = [['how',82,3],['how',118,3],['how',154,3]];
for (const [v, s, d] of jobs) {
  await send('Page.navigate', { url: `http://localhost:8472/sheet.html?v=${v}.mp4&s=${s}&d=${d}` });
  let title = '';
  for (let k = 0; k < 120; k++) { await sleep(500); title = (await send('Runtime.evaluate', { expression: 'document.title', returnByValue: true })).result?.value; if (title === 'done' || title === 'error') break; }
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
  fs.writeFileSync(`dense-${v}-${s}.jpg`, Buffer.from(shot.data, 'base64'));
  console.log(v, s, title);
}
process.exit(0);
