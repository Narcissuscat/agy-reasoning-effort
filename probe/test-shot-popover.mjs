// 测试：CDP 截图是否会把 popover 关掉
import fs from 'node:fs'
const port = fs.readFileSync(`${process.env.APPDATA}/Antigravity/DevToolsActivePort`, 'utf8').split('\n')[0].trim()
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const page = list.find((t) => t.type === 'page' && /^https?:\/\/127\.0\.0\.1/.test(t.url))
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) } }
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
await new Promise((res, rej) => { if (ws.readyState === 1) return res(); ws.onopen = res; ws.onerror = rej })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const evalJs = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true, userGesture: true })).result?.result?.value
const mouse = (t, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type: t, x, y, button: 'left', clickCount: 1, buttons: 1, ...extra })

await mouse('mouseMoved', 300, 200, { buttons: 0, button: 'none' })
await evalJs(`(()=>{document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,clientX:300,clientY:200}));document.body.click();return 1})()`)
await sleep(400)
await evalJs(`(async()=>{const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));const t=document.querySelector('[data-testid="model-selector-trigger"]');if(document.querySelector('[data-testid="model-selector-panel"]'))return 1;const r=t.getBoundingClientRect();const o={bubbles:true,cancelable:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,button:0,buttons:1,pointerType:'mouse',isPrimary:true};t.dispatchEvent(new PointerEvent('pointerdown',o));t.dispatchEvent(new MouseEvent('mousedown',o));t.dispatchEvent(new PointerEvent('pointerup',o));t.dispatchEvent(new MouseEvent('mouseup',o));await sleep(700);return 1})()`)
const g = await evalJs(`(()=>{const g=document.querySelector('[data-testid="model-selector-effort-group"]');const r=g.getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`)
await mouse('mouseMoved', g.x, g.y, { buttons: 0, button: 'none' })
await sleep(900)
console.log('hover 后 panel:', await evalJs(`!!document.querySelector('#agy-effort-panel')`))
for (let i = 0; i < 4; i++) {
  const r = await evalJs(`(()=>{const p=document.querySelector('#agy-effort-panel');if(!p)return null;const b=p.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]})()`)
  if (!r) { console.log(i, 'panel 已消失（截前）'); break }
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: r[0], y: r[1], width: r[2], height: r[3], scale: 1 } })
  const okShot = !!shot.result?.data
  await sleep(120)
  const still = await evalJs(`!!document.querySelector('#agy-effort-panel')`)
  console.log(i, 'shot ok=' + okShot, '截图后 panel 仍在=' + still)
}
ws.close()
