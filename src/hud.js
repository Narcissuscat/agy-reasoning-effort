/**
 * agy-reasoning-effort · 推理强度跑步滑块（Antigravity 版原型 v0.1）
 *
 * 挂载点：Antigravity 原生模型菜单里的 "Thinking effort" 子面板
 *   [role="menu"] > [data-testid="model-selector-effort-header"] + [role="group"]>div[role="menuitemradio"]
 * 做法：把档位列表换成一条可拖动的滑轨，角色沿轨道跑；松手吸附后点一下对应的
 *       menuitemradio（等价于用户手动点那一档）。
 */
;(() => {
  // 支持热重载：停掉上一份实例，避免多份 observer 各自建面板
  try { window.__AGY_EFFORT_CTRL__?.dispose?.() } catch {}
  if (window.__AGY_EFFORT_SLIDER__) return 'already-mounted'
  window.__AGY_EFFORT_SLIDER__ = true

  const NS = 'agy-effort'
  const ID = { style: NS + '-style', panel: NS + '-panel' }
  const SPRITES = window.__AGY_SPRITES__ || {}
  const FRAMES = 16
  const FRAME_W = 80
  const FRAME_H = 110
  const SCALE = 0.5
  const TRACK_PAD = 14

  // ---------- 模型家族 → 角色 ----------
  const families = [
    [/^(?:gemini|gemma)/i, 'gemini'],
    [/^(?:claude|anthropic)/i, 'claude'],
    [/^(?:gpt|openai|chatgpt|codex|o[134])/i, 'openai'],
    [/^(?:deepseek)/i, 'deepseek'],
    [/^(?:grok|xai)/i, 'grok'],
    [/^(?:kimi|moonshot)/i, 'kimi'],
    [/^(?:glm|chatglm|zhipu)/i, 'glm'],
    [/^(?:qwen|qwq|tongyi)/i, 'qwen'],
    [/^(?:minimax|hailuo|abab)/i, 'minimax'],
  ]
  const familyOf = (label) => {
    const base = String(label || '').replace(/\s*\((?:low|medium|high|xhigh|max)(?:\s+thinking)?\)\s*$/i, '')
    for (const [re, fam] of families) if (re.test(base.trim())) return fam
    return 'deepseek'
  }
  // 子菜单属于哪个模型组：优先读 aria-labelledby 指向的那个菜单项，其次看 hover/展开态，最后退回当前选中模型
  const resolveModelBase = (menu) => {
    const lb = menu.getAttribute('aria-labelledby')
    const ownerItem = lb ? document.getElementById(lb) : null
    const fromOwner = ownerItem?.querySelector('[data-testid="model-selector-effort-group"]')?.dataset.modelBase
    if (fromOwner) return fromOwner
    const groups = [...document.querySelectorAll('[data-testid="model-selector-effort-group"]')]
    const hovered = groups.find((e) => e.matches(':hover') || e.closest('[data-popup-open]'))
    if (hovered?.dataset.modelBase) return hovered.dataset.modelBase
    return document.querySelector('[data-testid="model-selector-trigger"]')?.dataset.modelLabel || ''
  }
  const ownerLabel = (menu) => {
    const lb = menu.getAttribute('aria-labelledby')
    const el = lb ? document.getElementById(lb) : null
    return el ? (el.innerText || el.textContent || '') : ''
  }
  const cleanName = (s) => String(s || '').split('\n')[0]
    .replace(/\s*(?:低|中|高|Extra High|Low|Medium|High|Extra|Max)\s*$/i, '').trim()

  // 两处挂载点：①Orchestrator 的 planner 档位弹层（更内层，优先）②模型组的 Thinking effort 子菜单
  // 第三层（Orchestrator 的 planner 档位）代码已写好但未验证通过，先关；验证后再置 true
  const ORCH_ENABLED = false
  const TARGETS = [
    ...(ORCH_ENABLED ? [{ optSel: '[data-testid="orchestrator-picker-effort"]', ownHeader: true }] : []),
    { optSel: '[data-testid="model-selector-effort-option"]', ownHeader: false },
  ]
  const detectTarget = () => {
    for (const t of TARGETS) {
      const el = [...document.querySelectorAll(t.optSel)].find((e) => e.getBoundingClientRect().width > 0)
      if (!el) continue
      const menu = el.closest('[role="menu"]')
      if (!menu) continue
      return { menu, optSel: t.optSel, ownHeader: t.ownHeader }
    }
    return null
  }
  const PALETTE = {
    gemini: ['#7c9cff', '#b48bff'],
    claude: ['#e08b5b', '#e0b25b'],
    openai: ['#4ad0a1', '#2f9e7a'],
    deepseek: ['#5b8cff', '#2f6ae0'],
    grok: ['#c6c6c6', '#8a8a8a'],
    kimi: ['#5bd0c0', '#2f9e94'],
    glm: ['#6b8bff', '#4466dd'],
    qwen: ['#f0a24a', '#d8742a'],
    minimax: ['#f06b8b', '#c0446a'],
  }

  const CSS = `
.${NS}-panel{position:fixed;z-index:9000;display:flex;flex-direction:column;justify-content:center;box-sizing:border-box;padding:4px 8px;border-radius:6px;user-select:none;-webkit-user-select:none}
.${NS}-stage{position:relative;height:68px;touch-action:none}
.${NS}-track{position:absolute;left:${TRACK_PAD}px;right:${TRACK_PAD}px;bottom:10px;height:7px;border-radius:3.5px;
  background:color-mix(in srgb,currentColor 16%,transparent)}
.${NS}-fill{position:absolute;left:0;top:0;bottom:0;border-radius:3px;
  background:linear-gradient(90deg,var(--c1),var(--c2));opacity:.95}
.${NS}-glow{position:absolute;bottom:2px;height:22px;width:66px;margin-left:-33px;
  background:radial-gradient(ellipse at center,var(--c1) 0%,transparent 70%);opacity:.28;pointer-events:none}
.${NS}-dot{position:absolute;bottom:10px;width:7px;height:7px;margin-left:-3.5px;border-radius:50%;
  background:color-mix(in srgb,currentColor 32%,transparent);transition:background .15s,transform .15s}
.${NS}-dot[data-on="1"]{background:#fff;box-shadow:0 0 6px var(--c1)}
.${NS}-runner{position:absolute;bottom:9px;width:${FRAME_W * SCALE}px;height:${FRAME_H * SCALE}px;margin-left:-${FRAME_W * SCALE / 2}px;
  background-repeat:no-repeat;background-size:${FRAME_W * FRAMES * SCALE}px ${FRAME_H * SCALE}px;
  animation:${NS}-run 720ms steps(${FRAMES}) infinite;pointer-events:none;
  filter:drop-shadow(0 3px 4px rgba(0,0,0,.35))}
.${NS}-stage[data-drag="1"] .${NS}-runner{animation-duration:420ms}
.${NS}-badge{display:inline-block;box-sizing:border-box;width:62px;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:none;font-size:11px;font-weight:600;margin-right:4px;color:var(--c1)}
.${NS}-title{display:flex;justify-content:space-between;align-items:center;font-size:11px;line-height:1;padding:0 2px 5px;opacity:.75}
.${NS}-value{font-weight:600;color:var(--c1);opacity:1}
@keyframes ${NS}-run{from{background-position:0 0}to{background-position:${-FRAME_W * FRAMES * SCALE}px 0}}
`
  const injectStyle = () => {
    if (document.getElementById(ID.style)) return
    const st = document.createElement('style')
    st.id = ID.style
    st.textContent = CSS
    ;(document.head || document.documentElement).appendChild(st)
  }

  // ---------- 状态 ----------
  let panelEl, menuEl, stageEl, fillEl, runnerEl, glowEl, badgeEl
  let dots = []
  let efforts = []
  let items = []
  let labels = {}
  let family = 'deepseek'
  let idx = 0
  let dragPos = null
  let hiddenGroup = null
  let ownerItem = null
  let popupEl = null
  let hoverTimer = null
  let anchorEl = null
  let panelSized = false
  // 防重建风暴：React 若反复移除我们的节点，别无限重建
  let lastBuildMenu = null
  let lastBuildAt = 0
  let recentBuilds = 0
  const bannedMenus = new WeakSet()
  const stats = { builds: 0, teardowns: 0, banned: 0 }

  const posOf = (i) => (efforts.length <= 1 ? 0 : i / (efforts.length - 1))
  const readIdx = () => {
    const a = items.findIndex((it) => it.getAttribute('aria-checked') === 'true')
    return a >= 0 ? a : 0
  }

  const placePanel = (force) => {
    if (!panelEl || !anchorEl) return
    const r = anchorEl.getBoundingClientRect()
    if (!r.width || !r.height) { panelEl.style.display = 'none'; return }
    panelEl.style.display = ''
    panelEl.style.left = Math.round(r.left) + 'px'
    panelEl.style.top = Math.round(r.top) + 'px'
    // 尺寸只量一次：档位名从「高」变「Extra High」时菜单会变宽，别让浮层跟着抽
    if (force || !panelSized) {
      panelEl.style.width = Math.max(150, Math.round(r.width)) + 'px'
      panelEl.style.height = Math.max(74, Math.round(r.height)) + 'px'
      panelSized = true
    }
  }

  const applyVisual = (pos, dragging) => {
    if (!stageEl) return
    const p = Math.max(0, Math.min(1, pos))
    const w = stageEl.clientWidth || 140
    const trackW = Math.max(1, w - TRACK_PAD * 2)
    fillEl.style.width = trackW * p + 'px'
    const x = TRACK_PAD + trackW * p
    const runnerX = Math.max(FRAME_W * SCALE / 2, Math.min(w - FRAME_W * SCALE / 2, x))
    runnerEl.style.left = runnerX + 'px'
    glowEl.style.left = runnerX + 'px'
    const near = Math.round(p * (efforts.length - 1))
    dots.forEach((d, i) => d.setAttribute('data-on', String(i === near)))
    if (badgeEl) badgeEl.textContent = labels[efforts[near]] || efforts[near] || ''
    stageEl.dataset.drag = dragging ? '1' : '0'
  }

  const commit = (i) => {
    if (i === idx) return
    const it = items[i]
    if (!it) return
    idx = i
    it.click() // 原生菜单项点击 = 真正切换档位（菜单会随之关闭，这是 Antigravity 原有行为）
  }

  const build = (menu, target) => {
    if (bannedMenus.has(menu)) return false
    const now = Date.now()
    if (lastBuildMenu === menu && now - lastBuildAt < 400) {
      if (++recentBuilds > 3) {
        bannedMenus.add(menu)
        stats.banned++
        return false
      }
    } else {
      recentBuilds = 0
    }
    lastBuildMenu = menu
    lastBuildAt = now
    stats.builds++
    menuEl = menu
    const optionEls = [...menu.querySelectorAll(target.optSel)]
    efforts = optionEls.map((e) => e.dataset.effort)
    items = efforts.map((ef) => menu.querySelector(`[data-effort="${ef}"]`)?.closest('[role="menuitemradio"]')).filter(Boolean)
    if (efforts.length < 2 || items.length !== efforts.length) return false
    labels = optionEls.reduce((m, e) => { m[e.dataset.effort] = e.textContent.trim(); return m }, {})

    const lb = menu.getAttribute('aria-labelledby')
    ownerItem = lb ? document.getElementById(lb) : null
    popupEl = menu
    family = familyOf(cleanName(ownerLabel(menu)) || resolveModelBase(menu))
    const [c1, c2] = PALETTE[family] || PALETTE.deepseek
    injectStyle()

    const panel = document.createElement('div')
    panel.id = ID.panel
    panel.className = NS + '-panel'
    panel.style.setProperty('--c1', c1)
    panel.style.setProperty('--c2', c2)

    const stage = document.createElement('div')
    stage.className = NS + '-stage'

    const track = document.createElement('div')
    track.className = NS + '-track'
    const fill = document.createElement('div')
    fill.className = NS + '-fill'
    track.appendChild(fill)
    stage.appendChild(track)

    const glow = document.createElement('div')
    glow.className = NS + '-glow'
    stage.appendChild(glow)

    dots = efforts.map((ef, i) => {
      const d = document.createElement('div')
      d.className = NS + '-dot'
      d.dataset.name = labels[ef] || ef
      d.style.left = `calc(${TRACK_PAD}px + (100% - ${TRACK_PAD * 2}px) * ${posOf(i)})`
      stage.appendChild(d)
      return d
    })

    const runner = document.createElement('div')
    runner.className = NS + '-runner'
    runner.style.backgroundImage = `url(${SPRITES[family] || SPRITES.deepseek || ''})`
    stage.appendChild(runner)

    if (target.ownHeader) {
      const title = document.createElement('div')
      title.className = NS + '-title'
      const cap = document.createElement('span')
      cap.textContent = 'Thinking effort'
      const val = document.createElement('span')
      val.className = NS + '-value'
      title.append(cap, val)
      panel.appendChild(title)
    }
    panel.append(stage)
    // 挂到 body：React 重渲染不会把我们的节点删掉
    document.body.appendChild(panel)
    panel.style.background = (() => {
      try { return getComputedStyle(menu).backgroundColor || 'rgba(30,30,34,.98)' } catch { return 'rgba(30,30,34,.98)' }
    })()
    panel.style.boxShadow = '0 0 0 1px rgba(255,255,255,.06)'

    // 藏起原生档位列表（用 visibility，保留占位让菜单尺寸不变）
    const group = menu.querySelector('[role="group"]')
    if (group) { group.style.visibility = 'hidden'; hiddenGroup = group }
    anchorEl = group || menu

    // 档位名：有原生 header 就塞进去，第三层则用自建标题行里的那个
    const header = menu.querySelector('[data-testid="model-selector-effort-header"]')
    const info = header?.querySelector('[data-testid="model-selector-effort-info"]')
    let badge = null
    if (header && info) {
      badge = document.createElement('span')
      badge.className = NS + '-badge'
      header.insertBefore(badge, info)
    } else if (target.ownHeader) {
      badge = panel.querySelector('.' + NS + '-value')
    }

    panelEl = panel; stageEl = stage; fillEl = fill; runnerEl = runner; glowEl = glow; badgeEl = badge
    idx = readIdx()
    placePanel(true)
    applyVisual(posOf(idx), false)

    // ---------- 手势 ----------
    let dragging = false
    const ratioFromEvent = (ev) => {
      const r = stage.getBoundingClientRect()
      const x = ev.clientX - r.left - TRACK_PAD
      return Math.max(0, Math.min(1, x / Math.max(1, r.width - TRACK_PAD * 2)))
    }
    // 面板是 position:fixed 挂在 body 上的，鼠标在它上面等于「离开了菜单」，
    // base-ui 的 hover 子菜单会在几百毫秒后自动收起。拖动期间定期给原菜单项补 hover 事件维持住。
    const keepHover = () => {
      if (!ownerItem || !ownerItem.isConnected) return
      const r = ownerItem.getBoundingClientRect()
      if (!r.width || !r.height) return
      const o = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, pointerType: 'mouse', isPrimary: true }
      try {
        ownerItem.dispatchEvent(new PointerEvent('pointerover', o))
        ownerItem.dispatchEvent(new MouseEvent('mouseover', o))
        ownerItem.dispatchEvent(new PointerEvent('pointermove', o))
        ownerItem.dispatchEvent(new MouseEvent('mousemove', o))
        // 关键：子菜单 popup 自己也要「感觉」鼠标还在它上面，否则它会走 hover-leave 收起
        if (popupEl && popupEl.isConnected) {
          const mr = popupEl.getBoundingClientRect()
          const o2 = { bubbles: true, cancelable: true, clientX: mr.x + mr.width / 2, clientY: mr.y + mr.height / 2, pointerType: 'mouse', isPrimary: true }
          popupEl.dispatchEvent(new PointerEvent('pointerover', o2))
          popupEl.dispatchEvent(new PointerEvent('pointermove', o2))
          popupEl.dispatchEvent(new MouseEvent('mouseover', o2))
          popupEl.dispatchEvent(new MouseEvent('mousemove', o2))
        }
      } catch {}
    }
    const startKeepHover = () => {
      if (hoverTimer) return
      hoverTimer = setInterval(keepHover, 90)
    }
    const stopKeepHover = () => {
      if (hoverTimer) { clearInterval(hoverTimer); hoverTimer = null }
    }

    stage.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return
      dragging = true
      startKeepHover()
      try { stage.setPointerCapture?.(ev.pointerId) } catch {}
      dragPos = ratioFromEvent(ev)
      applyVisual(dragPos, true)
      ev.preventDefault(); ev.stopPropagation()
    }, true)
    stage.addEventListener('pointermove', (ev) => {
      if (!dragging) return
      dragPos = ratioFromEvent(ev)
      applyVisual(dragPos, true)
      ev.preventDefault(); ev.stopPropagation()
    }, true)
    const release = (ev) => {
      if (!dragging) return
      dragging = false
      stopKeepHover()
      const target = Math.round((dragPos ?? posOf(idx)) * (efforts.length - 1))
      dragPos = null
      applyVisual(posOf(target), false)
      ev.preventDefault(); ev.stopPropagation()
      commit(target)
    }
    stage.addEventListener('pointerup', release, true)
    stage.addEventListener('pointercancel', release, true)
    panel.addEventListener('mousedown', (e) => e.stopPropagation(), true)
    panel.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault() }, true)
    return true
  }

  const teardown = () => {
    stats.teardowns++
    if (hoverTimer) { clearInterval(hoverTimer); hoverTimer = null }
    ownerItem = null
    popupEl = null
    if (hiddenGroup) { try { hiddenGroup.style.visibility = '' } catch {} hiddenGroup = null }
    anchorEl = null
    panelSized = false
    if (panelEl) { panelEl.remove(); panelEl = null }
    if (badgeEl) { badgeEl.remove(); badgeEl = null }
    menuEl = null; stageEl = null
  }

  const sync = () => {
    const t = detectTarget()
    if (!t) { teardown(); return }
    if (panelEl && panelEl.isConnected && menuEl === t.menu) {
      // 同一个菜单：只做位置校正和隐藏维护，绝不重建
      placePanel()
      const g = t.menu.querySelector('[role="group"]')
      if (g && g.style.visibility !== 'hidden') { g.style.visibility = 'hidden'; hiddenGroup = g }
      return
    }
    if (t.menu.querySelector('#' + ID.panel)) return
    teardown()
    build(t.menu, t)
  }

  let scheduled = false
  const mo = new MutationObserver(() => {
    if (scheduled) return
    scheduled = true
    setTimeout(() => { scheduled = false; sync() }, 60)
  })
  const start = () => {
    sync()
    mo.observe(document.body, { childList: true, subtree: true })
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') teardown() }, true)
    // 兜底：菜单重新出现但 DOM 变更未被观察到的场合
    window.__AGY_EFFORT_SYNC__ = sync
    window.__AGY_EFFORT_STATS__ = stats
    const timer = setInterval(() => { if (!panelEl || !panelEl.isConnected) sync() }, 1500)
    window.__AGY_EFFORT_CTRL__ = {
      dispose() {
        clearInterval(timer)
        mo.disconnect()
        teardown()
        const st = document.getElementById(ID.style)
        if (st) st.remove()
        window.__AGY_EFFORT_SLIDER__ = false
      },
    }
  }
  if (document.body) start()
  else document.addEventListener('DOMContentLoaded', start, { once: true })
  return 'mounted'
})()
