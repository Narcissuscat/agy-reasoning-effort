// 用 CDP screencast 录滑轨拖动（截图 API 会关 popover，screencast 不会）
// 用法：node scripts/record-gif.mjs <输出帧目录> [目标模型组名]
import fs from 'node:fs'
import path from 'node:path'

const outDir = process.argv[2] || 'docs/gif-frames'
const wantGroup = process.argv[3] || ''
const port = fs.readFileSync(`${process.env.APPDATA}/Antigravity/DevToolsActivePort`, 'utf8').split('\n')[0].trim()

const openPage = async () => {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  return list.find((t) => t.type === 'page' && /^https?:\/\/127\.0\.0\.1/.test(t.url))
}

const connect = async (target) => {
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  const frames = [] // { data, t }
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data)
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return }
    if (m.method === 'Page.screencastFrame') {
      frames.push({ data: m.params.data, t: Date.now() })
      ws.send(JSON.stringify({ id: ++id, method: 'Page.screencastFrameAck', params: { sessionId: m.params.sessionId } }))
    }
  }
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
  await new Promise((res, rej) => { if (ws.readyState === 1) return res(); ws.onopen = res; ws.onerror = rej })
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const evalJs = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true, userGesture: true })).result?.result?.value
  const mouse = (t, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type: t, x, y, button: 'left', clickCount: 1, buttons: 1, ...extra })
  return { ws, send, sleep, evalJs, mouse, frames }
}

const page = await openPage()
if (!page) { console.error('没找到 Hub 页面'); process.exit(1) }
const { send, sleep, evalJs, mouse, frames, ws } = await connect(page)

const original = await evalJs(`document.querySelector('[data-testid="model-selector-trigger"]')?.dataset.modelLabel || ''`)
console.log('原模型:', original)

// 打开菜单
await mouse('mouseMoved', 300, 200, { buttons: 0, button: 'none' })
await evalJs(`(()=>{document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,clientX:300,clientY:200}));document.body.click();return 1})()`)
await sleep(400)
await evalJs(`(async()=>{const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));const t=document.querySelector('[data-testid="model-selector-trigger"]');if(document.querySelector('[data-testid="model-selector-panel"]'))return 1;const r=t.getBoundingClientRect();const o={bubbles:true,cancelable:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,button:0,buttons:1,pointerType:'mouse',isPrimary:true};t.dispatchEvent(new PointerEvent('pointerdown',o));t.dispatchEvent(new MouseEvent('mousedown',o));t.dispatchEvent(new PointerEvent('pointerup',o));t.dispatchEvent(new MouseEvent('mouseup',o));await sleep(700);return 1})()`)

const g = await evalJs(`(()=>{const gs=[...document.querySelectorAll('[data-testid="model-selector-effort-group"]')].filter(e=>e.getBoundingClientRect().width>0);
  const want=${JSON.stringify(wantGroup)};
  const g=(want?gs.find(e=>e.dataset.modelBase===want):null)||gs[0];
  if(!g) return null;const r=g.getBoundingClientRect();return{base:g.dataset.modelBase,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`)
if (!g) { console.error('没有可用的模型组'); process.exit(1) }
console.log('录制组:', g.base)

await mouse('mouseMoved', 300, 200, { buttons: 0, button: 'none' })
await sleep(150)
await mouse('mouseMoved', g.x, g.y, { buttons: 0, button: 'none' })
await sleep(1000)

const geo = await evalJs(`(()=>{
  const p=document.querySelector('#agy-effort-panel'); const h=document.querySelector('[data-testid=model-selector-effort-header]');
  const menu=h?h.closest('[role=menu]'):null;
  const s=document.querySelector('#agy-effort-panel .agy-effort-stage');
  if(!p||!s) return null;
  const pr=p.getBoundingClientRect(), sr=s.getBoundingClientRect();
  const mr=menu?menu.getBoundingClientRect():pr;
  const x=Math.max(0,Math.min(pr.left,mr.left)-10), y=Math.max(0,Math.min(pr.top,mr.top)-8);
  const r2=Math.max(pr.right,mr.right), b2=Math.max(pr.bottom,mr.bottom);
  return {clip:{x:Math.round(x),y:Math.round(y),w:Math.round(r2-x+10),h:Math.round(b2-y+8)},
    stage:{x:sr.x,y:sr.y,w:sr.width,h:sr.height},
    runner:(()=>{const r=document.querySelector('#agy-effort-panel .agy-effort-runner').getBoundingClientRect();return r.x+r.width/2})(),
    page:{w:innerWidth,h:innerHeight}}})()`)
if (!geo) { console.error('滑轨没出现'); process.exit(1) }

// 开始录
let cutAt = Infinity
const aliveLog = []
let aliveTimer = null
await send('Page.enable')
await send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: 2400, maxHeight: 2400, everyNthFrame: 1 })
aliveTimer = setInterval(async () => {
  try { const ok = await evalJs('!!document.querySelector(\'#agy-effort-panel\')'); aliveLog.push({ t: Date.now(), ok }) } catch {}
}, 60)
await sleep(450)

const y = geo.stage.y + geo.stage.h - 16
const x0 = geo.stage.x + 14
const xw = geo.stage.w - 28
let cur = geo.runner

const sweep = async (fromX, toX, steps, stepMs) => {
  for (let i = 1; i <= steps; i++) {
    await mouse('mouseMoved', fromX + (toX - fromX) * i / steps, y)
    await sleep(stepMs)
    const alive = await evalJs('!!document.querySelector(\'#agy-effort-panel\')')
    if (!alive) { cutAt = frames.length; console.log('子菜单提前关闭，截到第', cutAt, '帧'); return false }
  }
  return true
}
// 一次按下、来回走完再松手：松手会切档并关菜单，所以录到松手那一刻就停，前后都不夹背景帧
await mouse('mouseMoved', cur, y, { buttons: 0, button: 'none' })
await mouse('mousePressed', cur, y)
await sleep(80)
const ok1 = await sweep(cur, x0, 5, 34)
let ok2 = false
if (ok1) { await sleep(70); ok2 = await sweep(x0, x0 + xw * 0.9, 6, 34) }
// 一发现子菜单没了就立刻停录，绝不再多录一帧
await send('Page.stopScreencast')
if (aliveTimer) { clearInterval(aliveTimer); aliveTimer = null }
await mouse('mouseReleased', x0 + xw * 0.9, y)

// 均匀取样 ~30 帧
const lastAlive = aliveLog.filter((x) => x.ok).reduce((m, x) => Math.max(m, x.t), 0)
const usable = lastAlive ? frames.filter((f) => f.t <= lastAlive) : frames
const total = Math.max(1, Math.min(usable.length, cutAt) - 1)
const want = 24
const idx = []
for (let i = 0; i < want; i++) idx.push(Math.min(total - 1, Math.round(i * (total - 1) / (want - 1))))
fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(outDir, { recursive: true })
let n = 0
for (const i of idx) {
  const f = path.join(outDir, `frame_${String(n++).padStart(3, '0')}.jpg`)
  fs.writeFileSync(f, Buffer.from(usable[i].data, 'base64'))
}
fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify({ ...geo, frames: n, raw: total }, null, 2))
console.log(`采样 ${n}/${total} 帧 → ${outDir}`)
console.log('clip(CSS):', JSON.stringify(geo.clip), 'page:', JSON.stringify(geo.page))
ws.close()

// 恢复原模型档位
const m2 = String(original).match(/^(.*)\s(低|中|高|Extra High|low|medium|high|xhigh|max)$/i)
const origBase = m2 ? m2[1].trim() : g.base
const effMap = { '低': 'low', '中': 'medium', '高': 'high', 'Extra High': 'xhigh', low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh', max: 'max' }
const origEff = m2 ? (effMap[m2[2]] || effMap[String(m2[2]).toLowerCase()] || 'medium') : 'medium'
try {
  const pg2 = await openPage()
  const c2 = await connect(pg2)
  await c2.evalJs(`(async()=>{const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
    const t=document.querySelector('[data-testid="model-selector-trigger"]');
    if(!document.querySelector('[data-testid="model-selector-effort-header"]')){
      const r=t.getBoundingClientRect();const o={bubbles:true,cancelable:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,button:0,buttons:1,pointerType:'mouse',isPrimary:true};
      t.dispatchEvent(new PointerEvent('pointerdown',o));t.dispatchEvent(new MouseEvent('mousedown',o));t.dispatchEvent(new PointerEvent('pointerup',o));t.dispatchEvent(new MouseEvent('mouseup',o));
      await sleep(700);
      const gs=[...document.querySelectorAll('[data-testid="model-selector-effort-group"]')];
      const g=gs.find(e=>e.dataset.modelBase===${JSON.stringify(origBase)})||gs[0];
      if(g){const gr=g.getBoundingClientRect();const h={bubbles:true,cancelable:true,clientX:gr.x+gr.width/2,clientY:gr.y+gr.height/2,pointerType:'mouse',isPrimary:true};for(const ty of ['pointerover','pointerenter','pointermove','mouseover','mousemove']) g.dispatchEvent(new (ty.startsWith('pointer')?PointerEvent:MouseEvent)(ty,h));await sleep(700)}
    }
    const opt=document.querySelector('[data-effort="${origEff}"]');
    if(opt) opt.closest('[role="menuitemradio"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    await sleep(700);
    return document.querySelector('[data-testid="model-selector-trigger"]')?.dataset.modelLabel})()`)
  c2.ws.close()
  console.log('已恢复档位 →', origBase, origEff)
} catch (e) { console.log('恢复失败（可手动改回）:', e.message) }
