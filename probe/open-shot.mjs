// 一次会话内：打开模型菜单 → hover 分组 → 截图（裁剪到 effort 子菜单）
import fs from 'node:fs'
const portFile = 'C:/Users/Administrator/AppData/Roaming/Antigravity/DevToolsActivePort'
const port = fs.readFileSync(portFile, 'utf8').split('\n')[0].trim()
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const page = list.find((t) => t.type === 'page' && /^https?:\/\/127\.0\.0\.1/.test(t.url))
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) } }
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const evalJs = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value
const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: 1, ...extra })

const out = process.argv[2] || 'shot.png'
const targetGroup = process.argv[3] || 'Gemini 4 Hydrogen'

const trig = await evalJs(`(()=>{const t=document.querySelector('[data-testid="model-selector-trigger"]');if(!t)return null;const r=t.getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`)
if (!trig) { console.log('no trigger'); process.exit(1) }
console.log('trigger', trig)
const hasSub = await evalJs(`!!document.querySelector('[data-testid="model-selector-effort-header"]')`)
console.log('hasSub before', hasSub)
if (!hasSub) {
  await mouse('mouseMoved', trig.x, trig.y, { buttons: 0, button: 'none' })
  await mouse('mousePressed', trig.x, trig.y)
  await sleep(80)
  await mouse('mouseReleased', trig.x, trig.y)
  await sleep(600)
  console.log('menus after click', await evalJs(`[...document.querySelectorAll('[role=menu]')].filter(m=>m.getBoundingClientRect().width>0).length`))
}
const grp = await evalJs(`(()=>{const gs=[...document.querySelectorAll('[data-testid="model-selector-effort-group"]')].filter(e=>e.getBoundingClientRect().width>0);const g=gs.find(e=>e.dataset.modelBase===${JSON.stringify(targetGroup)})||gs[0];if(!g)return null;const r=g.getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),base:g.dataset.modelBase}})()`)
if (!grp) { console.log('no group'); process.exit(1) }
await mouse('mouseMoved', grp.x, grp.y, { buttons: 0, button: 'none' })
await sleep(600)
const rect = await evalJs(`(()=>{const ms=[...document.querySelectorAll('[role=menu]')].filter(m=>m.getBoundingClientRect().width>0);const r=ms[ms.length-1].getBoundingClientRect();return[Math.round(r.x)-8,Math.round(r.y)-8,Math.round(r.width)+16,Math.round(r.height)+16]})()`)
const dpr = await evalJs(`devicePixelRatio`)
console.log('group', grp.base, 'rect', rect, 'dpr', dpr)
const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: rect[0], y: rect[1], width: rect[2], height: rect[3], scale: 1 } })
if (shot.result?.data) { fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64')); console.log('saved', out) } else console.log('fail', JSON.stringify(shot).slice(0, 300))
ws.close()
