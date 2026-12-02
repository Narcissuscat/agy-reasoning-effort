// 打开模型菜单并 hover 到第一个分组，返回状态（不重复触发 toggle）。
(() => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fire = (el, types, xy) => {
    for (const ty of types) {
      const Ev = /^pointer/.test(ty) ? PointerEvent : MouseEvent;
      el.dispatchEvent(new Ev(ty, { bubbles: true, cancelable: true, clientX: xy.x, clientY: xy.y, pointerType: 'mouse', isPrimary: true, button: 0, buttons: ty.includes('down') ? 1 : 0 }));
    }
  };
  const c = (el) => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const shot = () => {
    const panels = [...document.querySelectorAll('#agy-effort-panel')];
    const menus = [...document.querySelectorAll('[role="menu"]')].filter((m) => m.getBoundingClientRect().width > 0);
    return {
      headers: document.querySelectorAll('[data-testid="model-selector-effort-header"]').length,
      panels: panels.length,
      menus: menus.length,
      badge: document.querySelector('.agy-effort-badge')?.textContent || null,
      label: document.querySelector('[data-testid="model-selector-trigger"]')?.dataset.modelLabel,
      menuRect: menus.length ? (({ x, y, width, height }) => [Math.round(x), Math.round(y), Math.round(width), Math.round(height)])(menus[menus.length - 1].getBoundingClientRect()) : null,
    };
  };
  return (async () => {
    if (!document.querySelector('[data-testid="model-selector-effort-header"]')) {
      const t = document.querySelector('[data-testid="model-selector-trigger"]');
      fire(t, ['pointerdown'], c(t));
      await sleep(450);
      if (!document.querySelector('[data-testid="model-selector-effort-header"]')) {
        fire(t, ['pointerup', 'mouseup'], c(t));
        await sleep(450);
      }
      const gs = [...document.querySelectorAll('[data-testid="model-selector-effort-group"]')].filter((e) => e.getBoundingClientRect().width > 0);
      const g = gs.find((e) => e.dataset.modelBase === 'Gemini 4 Hydrogen') || gs[0];
      if (g) { fire(g, ['pointerover', 'pointerenter', 'pointermove', 'mouseover', 'mousemove'], c(g)); await sleep(700); }
    }
    return shot();
  })();
})()
