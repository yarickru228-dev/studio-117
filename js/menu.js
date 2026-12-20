/* Меню разделов: шторка снизу. Открывается кнопкой «Меню», закрывается жестом вниз, по затемнению, крестиком и Esc. */
(() => {
  const dlg = document.getElementById('menuSheet');
  const openBtn = document.querySelector('.menu-open');
  if (!dlg || !openBtn) return;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const drag = dlg.querySelector('.msheet__drag');
  let closeTimer = 0;

  const setBackdrop = v => dlg.style.setProperty('--bd', String(v));

  const open = () => {
    clearTimeout(closeTimer);
    dlg.classList.remove('is-closing', 'is-dragging');
    dlg.style.transform = '';
    setBackdrop(1);
    if (!dlg.open) dlg.showModal();
    root.classList.add('has-menu');
    openBtn.setAttribute('aria-expanded', 'true');
    dlg.querySelector('.msheet__title')?.focus({ preventScroll: true });
  };
  const finish = () => {
    if (dlg.open) dlg.close();
    dlg.classList.remove('is-closing', 'is-dragging');
    dlg.style.transform = '';
    root.classList.remove('has-menu');
    openBtn.setAttribute('aria-expanded', 'false');
  };
  const close = instant => {
    if (!dlg.open) return;
    clearTimeout(closeTimer);
    if (instant || reduce.matches) return finish();
    dlg.style.transform = '';
    dlg.classList.remove('is-dragging');
    dlg.classList.add('is-closing');
    setBackdrop(0);
    closeTimer = setTimeout(finish, 230);
  };

  openBtn.addEventListener('click', open);
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dlg.addEventListener('click', e => {
    if (e.target === dlg || e.target.closest('[data-menu-close]')) return close();
    const a = e.target.closest('.msheet__link');
    if (!a) return;
    // «Запись» открывает окно записи (его ловит app.js), поэтому шторку закрываем сразу и не отменяем клик
    if (a.getAttribute('href').endsWith('#book')) return close(true);
    // остальные: закрыть с анимацией и перейти
    e.preventDefault();
    close();
    const href = a.getAttribute('href');
    if (window.inkJump) window.inkJump(href);
    setTimeout(() => { location.href = href; }, reduce.matches ? 0 : 250);
  });
  // телефон, повернули в ландшафт или растянули окно: шторка на компьютере не нужна
  matchMedia('(min-width: 1360px)').addEventListener('change', e => { if (e.matches && document.querySelector('.top__nav')) close(true); });

  /* Жест: шапка шторки тянется пальцем 1:1, на отпускании решают расстояние или скорость */
  let id = null, y0 = 0, dy = 0, t0 = 0, h = 1, lastY = 0, lastT = 0, v = 0;
  drag.addEventListener('pointerdown', e => {
    if (id !== null || (e.button && e.pointerType === 'mouse') || e.target.closest('button')) return;
    id = e.pointerId; y0 = lastY = e.clientY; t0 = lastT = e.timeStamp; dy = 0; v = 0;
    h = dlg.getBoundingClientRect().height || 1;
    dlg.classList.add('is-dragging');
    drag.setPointerCapture(id);
  });
  drag.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const raw = e.clientY - y0;
    dy = raw > 0 ? raw : raw * .12; // вверх: тянется с сопротивлением
    const dt = e.timeStamp - lastT;
    if (dt > 0) v = (e.clientY - lastY) / dt;
    lastY = e.clientY; lastT = e.timeStamp;
    dlg.style.transform = `translateY(${dy}px)`;
    setBackdrop(Math.max(0, 1 - dy / h));
  });
  const release = e => {
    if (e.pointerId !== id) return;
    id = null;
    try { drag.releasePointerCapture(e.pointerId); } catch (_) {}
    dlg.classList.remove('is-dragging');
    if (dy > h * .4 || v > .5) {
      // уходит дальше в том же направлении, откуда пришла
      dlg.classList.add('is-closing');
      dlg.style.transform = '';
      setBackdrop(0);
      clearTimeout(closeTimer);
      closeTimer = setTimeout(finish, 230);
    } else {
      dlg.style.transform = '';
      setBackdrop(1);
    }
  };
  drag.addEventListener('pointerup', release);
  drag.addEventListener('pointercancel', release);
})();
