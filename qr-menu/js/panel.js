/* Tiny drawer / bottom-sheet helper shared by the staff screens. */
window.Panel = (() => {
  let scrim = null, current = null;
  function ensureScrim() {
    if (scrim) return scrim;
    scrim = document.createElement('div');
    scrim.className = 'pnl-scrim';
    scrim.addEventListener('click', () => current && current.close());
    document.body.appendChild(scrim);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && current) current.close(); });
    return scrim;
  }
  function make({ title, sub = '', wide = false, foot = false }) {
    ensureScrim();
    const el = document.createElement('section');
    el.className = 'pnl' + (wide ? ' wide' : '');
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="pnl-head"><h2><span class="pnl-t"></span><small class="pnl-s"></small></h2>
      <button class="pnl-x" type="button" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <div class="pnl-body"></div>${foot ? '<div class="pnl-foot"></div>' : ''}`;
    document.body.appendChild(el);
    const p = {
      el, body: el.querySelector('.pnl-body'), foot: el.querySelector('.pnl-foot'),
      setTitle(t, s) { el.querySelector('.pnl-t').textContent = t; el.querySelector('.pnl-s').textContent = s || ''; el.querySelector('.pnl-s').hidden = !s; },
      open() {
        if (current && current !== p) current.close();
        current = p;
        el.classList.add('on'); scrim.classList.add('on');
        document.body.style.overflow = 'hidden';
        setTimeout(() => el.querySelector('.pnl-x').focus({ preventScroll: true }), 80);
      },
      close() {
        el.classList.remove('on'); scrim.classList.remove('on');
        document.body.style.overflow = '';
        if (current === p) current = null;
        p.onclose && p.onclose();
      },
      get isOpen() { return el.classList.contains('on'); }
    };
    p.setTitle(title, sub);
    el.querySelector('.pnl-x').addEventListener('click', () => p.close());
    return p;
  }
  return { make };
})();
