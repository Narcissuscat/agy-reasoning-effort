// 验证角色跟随 hover 的模型组（而不是当前选中的模型）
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
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true })
  return r.result?.result?.value
}
const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: 1, ...extra })
const sig = () => evalJs(`(()=>{const r=document.querySelector('#agy-effort-panel .agy-effort-runner');if(!r)return null;const s=r.style.backgroundImage;return {len:s.length, tail:s.slice(-40), badge:document.querySelector('.agy-effort-badge')?.textContent}})()`)

// 打开菜单
const tr = await evalJs(`(()=>{const t=document.querySelector('[data-testid="model-selector-trigger"]');const r=t.getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`)
await mouse('mouseMoved', tr.x, tr.y, { buttons: 0, button: 'none' })
await mouse('mousePressed', tr.x, tr.y); await sleep(80); await mouse('mouseReleased', tr.x, tr.y)
await sleep(700)

const groups = await evalJs(`[...document.querySelectorAll('[data-testid="model-selector-effort-group"]')].filter(e=>e.getBoundingClientRect().width>0).map(e=>{const r=e.getBoundingClientRect();return{base:e.dataset.modelBase,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})`)
const current = await evalJs(`document.querySelector('[data-testid="model-selector-trigger"]')?.dataset.modelLabel`)
console.log('current:', current)
const results = []
for (const g of groups) {
  await mouse('mouseMoved', g.x, g.y, { buttons: 0, button: 'none' })
  await sleep(700)
  const s = await sig()
  results.push({ base: g.base, sig: s })
  console.log(g.base, '→', s ? `${s.badge} imgLen=${s.len} tail=${s.tail.slice(0, 12)}` : 'no panel')
  const rect = await evalJs(`(()=>{const ms=[...document.querySelectorAll('[role=menu]')].filter(m=>m.getBoundingClientRect().width>0);const r=ms[ms.length-1].getBoundingClientRect();return[Math.round(r.x)-8,Math.round(r.y)-8,Math.round(r.width)+16,Math.round(r.height)+16]})()`)
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: rect[0], y: rect[1], width: rect[2], height: rect[3], scale: 1 } })
  if (shot.result?.data) fs.writeFileSync(`family-${g.base.replace(/\W+/g, '_')}.png`, Buffer.from(shot.result.data, 'base64'))
}
const uniq = new Set(results.map((r) => r.sig && r.sig.len + ':' + r.sig.tail))
console.log('distinct sprites:', uniq.size, 'of', results.length)
ws.close()
