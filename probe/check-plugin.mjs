// 验证插件（CDP sidecar）注入的滑块是否工作
import fs from 'node:fs'
const port = fs.readFileSync(`${process.env.APPDATA}/Antigravity/DevToolsActivePort`, 'utf8').split('\n')[0].trim()
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const page = list.find((t) => t.type === 'page' && /^https?:\/\/127\.0\.0\.1/.test(t.url))
if (!page) { console.log('no page'); process.exit(1) }
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) } }
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
await new Promise((res, rej) => { if (ws.readyState === 1) return res(); ws.onopen = res; ws.onerror = rej })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const evalJs = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true })).result?.result?.value
const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: 1, ...extra })

console.log('alive:', await evalJs('window.__AGY_EFFORT_ALIVE__ ? Date.now()-window.__AGY_EFFORT_ALIVE__ : -1'))
await mouse('mouseMoved', 400, 300, { buttons: 0, button: 'none' })
await evalJs(`(()=>{document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,clientX:400,clientY:300}));document.body.click();return 1})()`)
await sleep(400)
await evalJs(`(async()=>{const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));const t=document.querySelector('[data-testid="model-selector-trigger"]');if(document.querySelector('[data-testid="model-selector-panel"]'))return 1;const r=t.getBoundingClientRect();const o={bubbles:true,cancelable:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,button:0,buttons:1,pointerType:'mouse',isPrimary:true};t.dispatchEvent(new PointerEvent('pointerdown',o));t.dispatchEvent(new MouseEvent('mousedown',o));t.dispatchEvent(new PointerEvent('pointerup',o));t.dispatchEvent(new MouseEvent('mouseup',o));await sleep(700);return 1})()`)

const g = await evalJs(`(()=>{const gs=[...document.querySelectorAll('[data-testid="model-selector-effort-group"]')].filter(e=>e.getBoundingClientRect().width>0);const g=gs[0];if(!g)return null;const r=g.getBoundingClientRect();return{base:g.dataset.modelBase,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`)
if (!g) { console.log('no effort group (模型目录可能全是单档位)'); ws.close(); process.exit(0) }
await mouse('mouseMoved', 300, 250, { buttons: 0, button: 'none' })
await sleep(200)
await mouse('mouseMoved', g.x, g.y, { buttons: 0, button: 'none' })
await sleep(1000)
const st = await evalJs(`(()=>{const p=document.querySelector('#agy-effort-panel');if(!p)return null;const r=p.getBoundingClientRect();return {rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)], badge:document.querySelector('.agy-effort-badge')?.textContent, parent:p.parentElement.tagName}})()`)
console.log('hover', g.base, JSON.stringify(st))
if (st) {
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: st.rect[0] - 30, y: st.rect[1] - 46, width: st.rect[2] + 60, height: st.rect[3] + 80, scale: 1 } })
  if (shot.result?.data) { fs.writeFileSync('plugin-live.png', Buffer.from(shot.result.data, 'base64')); console.log('saved plugin-live.png') }
}
ws.close()
