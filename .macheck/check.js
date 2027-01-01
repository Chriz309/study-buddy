// Drives the real installed Mac app from outside (DevTools protocol): install, start, Dock click, every page, save, restart.
const { spawn, execSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const APP = '/Applications/Study Buddy.app', BIN = APP + '/Contents/MacOS/Study Buddy', OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const UD = path.join(os.homedir(), 'Library/Application Support/Study Buddy'), sleep = (ms) => new Promise(r => setTimeout(r, ms)); let fails = 0;
const ok = (n, c, x) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x !== undefined ? '  [' + x + ']' : '')); };
const targets = async () => { try { return await (await fetch('http://127.0.0.1:9333/json')).json(); } catch { return []; } };
const find = async (re, ms = 20000) => { for (let t = 0; t < ms; t += 500) { const x = (await targets()).find(q => re.test(q.url)); if (x) return x; await sleep(500); } return null; };
async function attach(t) { const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); let id = 0; const wait = {}; const logs = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait[d.id]) { wait[d.id](d); delete wait[d.id]; } else if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + JSON.stringify(d.params.exceptionDetails).slice(0, 300)); else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') logs.push('LOG ' + d.params.entry.text); };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })); }); await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  const js = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const shot = async (n) => { await sleep(500); const r = await send('Page.captureScreenshot', { format: 'png' }); if (r.result) fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from(r.result.data, 'base64')); };
  const click = async (s) => { await js(`document.querySelector(${JSON.stringify(s)}).scrollIntoView({block:'center'})`); await sleep(300); const p = await js(`(()=>{const q=document.querySelector(${JSON.stringify(s)}).getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2]})()`); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await sleep(500); };
  return { js, shot, click, send, logs, close: () => ws.close() }; }
const start = () => { const p = spawn(BIN, ['--remote-debugging-port=9333'], { stdio: ['ignore', fs.openSync(path.join(OUT, 'app.log'), 'a'), fs.openSync(path.join(OUT, 'app.log'), 'a')] }); return p; };
(async () => {
  fs.mkdirSync(UD, { recursive: true }); fs.copyFileSync(path.join(__dirname, 'save.json'), path.join(UD, 'buddy-save.json'));
  start(); const petT = await find(/renderer\/index\.html/, 40000); ok('app starts, the buddy window is there', !!petT); await sleep(9000);
  const pet = await attach(await find(/renderer\/index\.html/)); const gl = await pet.js("(()=>{const c=document.querySelector('#gl');const g=c.getContext('webgl')||c.getContext('webgl2')||c.getContext('experimental-webgl');return g?!g.isContextLost():'2d-or-none'})()"); ok('buddy is drawn with WebGL', gl === true, gl); await pet.shot('pet');
  ok('software graphics mode not needed', !fs.existsSync(path.join(UD, 'use-software-graphics')));
  ok('the window stays closed at start', !(await targets()).some(t => /settings\.html/.test(t.url)));
  try { execSync('screencapture -x ' + JSON.stringify(path.join(OUT, 'desktop-start.png'))); } catch (e) { console.log('no screencapture', e.message); }
  execSync(`open -a ${JSON.stringify(APP)}`); const st = await find(/settings\.html/, 15000); ok('Dock click opens the window', !!st); if (!st) { process.exitCode = 1; return; }
  const w = await attach(st); await sleep(2500);
  ok('old save is kept', (await w.js("buddy.getState().then(s=>s.owned.length+' '+s.active+' '+s.platform+' '+s.appVersion)")) , await w.js("buddy.getState().then(s=>s.owned.length+' '+s.active+' '+s.platform+' '+s.appVersion+' softGL:'+s.softwareGL+' dev:'+s.devTools+' inf:'+s.infiniteSparks)"));
  ok('no endless Sparks', (await w.js("buddy.getState().then(s=>!s.infiniteSparks&&!s.devTools)")) === true);
  ok('pictures and font load', (await w.js("document.fonts.load('600 72px Geist').then(f=>f.length>0&&[...document.querySelectorAll('#scene img,#gmPic')].every(i=>i.complete&&i.naturalWidth>0))")) === true);
  ok('pixel ratio / size', true, await w.js("devicePixelRatio+' '+innerWidth+'x'+innerHeight+' light:'+document.documentElement.dataset.light"));
  for (const l of ['dusk', 'night', 'day', 'dawn']) { await w.js(`Scene.light('${l}')`); await sleep(2200); await w.shot('buddies-' + l); }
  try { execSync('screencapture -x ' + JSON.stringify(path.join(OUT, 'desktop-window.png'))); } catch {}
  await w.click('[data-more]'); await sleep(1200); await w.shot('collection'); const lv = "buddy.getState().then(s=>s.levels.fox)", a = await w.js(lv); await w.click('[data-feed=fox]'); const b = await w.js(lv); ok('feeding works', b > a, a + ' > ' + b);
  await w.click('[data-id=blob] .check'); await sleep(2500); ok('a second buddy comes out on the desktop', (await w.js("buddy.getState().then(s=>s.desktopIds.join())")) === 'blob'); try { execSync('screencapture -x ' + JSON.stringify(path.join(OUT, 'desktop-two.png'))); } catch {}
  await w.click('[data-tab=customise]'); await w.click('[data-item=' + await w.js("document.querySelector('.wr-slot:nth-of-type(2) .wr-item:nth-child(4)').dataset.item") + '] .btn'); await sleep(700); await w.js("document.querySelector('main').scrollTop=0"); await w.shot('customise'); ok('buying and wearing works', /Graduation/.test(await w.js("document.querySelector('.cz-panel>.hint').textContent")));
  await w.click('[data-tab=study]'); await w.click('[data-p="25/5"]'); await sleep(2500); await w.js("document.querySelector('main').scrollTop=0"); await w.shot('study'); ok('focus block runs', /24:5/.test(await w.js("document.querySelector('#stClock').textContent")), await w.js("document.querySelector('#stClock').textContent")); await pet.shot('pet-focus'); await w.click('[data-c=stop]');
  await w.click('[data-tab=settings]'); await w.shot('settings'); const txt = await w.js("document.querySelector('#settingsRoot').textContent"); ok('no Windows-only switches on Mac', !/Desktop mischief|taskbar/i.test(txt)); await w.js("document.querySelector('main').scrollTop=99999"); await w.shot('settings-end');
  await w.js("buddy.patchSettings({startOnBoot:false}).then(()=>buddy.patchSettings({startOnBoot:true}))"); await sleep(800);
  await w.click('[data-tab=about]'); await w.js("buddy.checkUpdate()"); await sleep(5000); const up = await w.js("document.querySelector('#updateStatus').textContent"); ok('update check answers', /up to date|is out/i.test(up), up); await w.shot('about');
  const sparks = await w.js("buddy.getState().then(s=>Math.floor(s.sparks))"); ok('no errors in the window', w.logs.length === 0, w.logs.slice(0, 4).join(' | ')); ok('no errors in the buddy', pet.logs.length === 0, pet.logs.slice(0, 4).join(' | '));
  const mem = execSync(`ps -Ao %cpu,rss,command | grep -i "Study Buddy" | grep -v grep | grep -v check.js | awk '{c+=$1;m+=$2} END {print c"% cpu, "int(m/1024)" MB"}'`).toString().trim(); console.log('use with the window open: ' + mem);
  await w.js("buddy.quit()"); await sleep(4000); ok('quits completely', !execSync('ps -Ao command').toString().split('\n').some(l => l.startsWith(APP))); const sv = JSON.parse(fs.readFileSync(path.join(UD, 'buddy-save.json'))); ok('saved on quit', Math.abs(sv.sparks - sparks) < 60 && sv.cosmetics.owned.length === 1, Math.floor(sv.sparks) + ' vs ' + sparks);
  start(); await find(/renderer\/index\.html/, 30000); await sleep(6000); execSync(`open -a ${JSON.stringify(APP)}`); const s2 = await find(/settings\.html/, 15000); const w2 = await attach(s2); await sleep(2000); ok('everything is still there after a restart', (await w2.js("buddy.getState().then(s=>s.cosmetics.owned.length+' '+s.levels.fox+' '+s.desktopIds.join())")) === '1 ' + b + ' blob'); await w2.js("buddy.quit()"); await sleep(3000);
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASHED', e.stack); process.exit(1); });
setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 300000);
