/* Движение: заголовки блоков проявляются по буквам, у кнопок и ссылок буквы на миг меняются при наведении.
   Отключается при «уменьшить движение». Тексты для экранных дикторов не меняются: на элементе остаётся aria-label. */
(() => {
  /* ---------- Фото в фоне блоков: подгружаются заранее, но не все сразу ---------- */
  const bgIo = new IntersectionObserver((entries, obs) => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      obs.unobserve(en.target);
      const img = new Image();
      const url = new URL(en.target.dataset.bg, location.href).href; // путь считается от страницы, а не от файла стилей
      img.onload = () => { en.target.style.setProperty('--bg-img', `url("${url}")`); en.target.classList.add('has-bg'); };
      img.src = url;
    });
  }, { rootMargin: '700px 0px' });
  document.querySelectorAll('[data-bg]').forEach(el => bgIo.observe(el));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  /* ---------- Заголовки по буквам ---------- */
  const titles = [...document.querySelectorAll('.sec-title, .sblock__h, .article__title, .shero__title')]
    .filter(el => el.textContent.trim() && !el.closest('.snav'));
  const io = new IntersectionObserver((entries, obs) => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      obs.unobserve(en.target);
      const letters = [...en.target.querySelectorAll('.fx-l')];
      const order = letters.map((_, i) => i).sort(() => Math.random() - .5);
      // всё проявляется за ~0,7 с независимо от длины заголовка
      const step = Math.min(60, 650 / Math.max(letters.length, 1));
      order.forEach((k, n) => setTimeout(() => letters[k].classList.add('is-on'), 30 + n * step));
    });
  }, { threshold: .35 });

  titles.forEach(el => {
    const text = el.textContent;
    el.setAttribute('aria-label', text.trim());
    el.textContent = '';
    text.split(/(\s+)/).forEach(part => {
      if (!part) return;
      if (/^\s+$/.test(part)) { el.append(' '); return; }
      const w = document.createElement('span');
      w.className = 'fx-w'; w.setAttribute('aria-hidden', 'true');
      [...part].forEach(ch => { const s = document.createElement('span'); s.className = 'fx-l'; s.textContent = ch; w.append(s); });
      el.append(w);
    });
    io.observe(el);
  });

  /* ---------- Смена букв при наведении (только мышь) ---------- */
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const ABC = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ';
  const targets = [...document.querySelectorAll('.btn, .top__nav a, .jcard__go')]
    .filter(el => !el.children.length && /[А-Яа-яЁё]/.test(el.textContent));
  targets.forEach(el => {
    const orig = el.textContent;
    el.setAttribute('aria-label', orig.trim());
    let timer;
    const stop = () => { clearInterval(timer); el.textContent = orig; el.style.width = el.style.overflow = el.style.whiteSpace = ''; };
    el.addEventListener('mouseenter', () => {
      clearInterval(timer);
      el.style.width = el.offsetWidth + 'px'; el.style.overflow = 'hidden'; el.style.whiteSpace = 'nowrap'; // ширина не прыгает, пока буквы меняются
      let n = 0;
      timer = setInterval(() => {
        n++;
        el.textContent = [...orig].map((ch, i) => (/\s/.test(ch) || i < n / 1.5) ? ch : ABC[Math.floor(Math.random() * ABC.length)]).join('');
        if (n > orig.length * 1.5) stop();
      }, 32);
    });
    el.addEventListener('mouseleave', stop);
  });
})();
