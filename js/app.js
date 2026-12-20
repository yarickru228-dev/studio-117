(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const M = window.MASTERS, W = window.WORKS, R = window.REVIEWS, BEST = window.BEST;
  const byId = Object.fromEntries(M.map(m => [m.id, m]));
  const mobile = matchMedia('(max-width: 759px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const isMasterPage = document.body.classList.contains('page-master');
  const isStylePage = document.body.classList.contains('page-style');
  const isArticle = document.body.classList.contains('page-article');
  const now = () => performance.now();

  /* Скорость за последние ~100 мс (пикселей в миллисекунду) */
  const velocity = pts => {
    const a = pts[0], b = pts[pts.length - 1], dt = Math.max(1, b.t - a.t);
    return { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt };
  };
  const track = (pts, x, y) => { const t = now(); pts.push({ x, y, t }); while (pts.length > 1 && t - pts[0].t > 100) pts.shift(); };

  /* ---------- Открытие страницы: всегда с начала (кроме «назад» и ссылок с якорем) ---------- */
  const navType = (performance.getEntriesByType('navigation')[0] || {}).type;
  if (!location.hash && navType && navType !== 'back_forward') {
    if ('scrollRestoration' in history) { history.scrollRestoration = 'manual'; addEventListener('pagehide', () => { history.scrollRestoration = 'auto'; }); } // при уходе со страницы «назад» снова восстанавливает место
    scrollTo({ top: 0, behavior: 'instant' });
  }

  /* ---------- Шапка ---------- */
  const topBar = $('#top');
  const onScroll = () => topBar.classList.toggle('is-scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- Кнопка связи: открывается по нажатию, закрывается по Esc и клику мимо ---------- */
  const fab = $('#fab');
  if (fab) {
    const fabBtn = $('.fab__btn', fab);
    const setFab = open => {
      fab.classList.toggle('is-open', open);
      fabBtn.setAttribute('aria-expanded', String(open));
      fabBtn.setAttribute('aria-label', open ? 'Закрыть' : 'Связаться со студией');
    };
    fabBtn.addEventListener('click', () => setFab(!fab.classList.contains('is-open')));
    document.addEventListener('pointerdown', e => { if (!fab.contains(e.target)) setFab(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && fab.classList.contains('is-open')) { setFab(false); fabBtn.focus({ preventScroll: true }); } });
    fab.addEventListener('click', e => { if (e.target.closest('.fab__item')) setFab(false); });
  }

  /* ---------- Спина: тату проявляется сверху вниз вместе с прокруткой (1:1, без пружины) ----------
     Высота блока не меняется и прокрутку мы не трогаем: иначе на телефоне рвётся инерция, а переходы по ссылкам останавливаются на полпути.
     Размеры берём из вёрстки (svh), а не из innerHeight: тот скачет, когда прячется адресная строка. */
  const ink = $('#ink');
  if (ink) {
    const layer = $('.ink__reveal', ink), pin = $('.ink__pin', ink);
    {
      // Проявление идёт ровно за пальцем, без времени и пружины, поэтому режим «уменьшить движение» его не отключает: на телефонах он часто включён вместе с экономией заряда, и тату пропадало бы совсем
      const clamp01 = v => Math.min(1, Math.max(0, v));
      let queued = false, last = -1;
      // Как только тату проявилось целиком, блок перестаёт держать страницу и дальше работает как обычная картинка.
      // Высота блока уменьшается до одного экрана, а прокрутка подгоняется так, чтобы картинка осталась на экране ровно там, где была: кадр не меняется.
      // Срабатывает один раз; на это мгновение отключаем scroll anchoring, чтобы браузер не сдвинул страницу второй раз.
      const release = () => {
        if (last < 106 || ink.classList.contains('is-done')) return;
        const html = document.documentElement, y = scrollY;
        const r = ink.getBoundingClientRect(), pinTop = pin.getBoundingClientRect().top;
        html.style.overflowAnchor = 'none';
        ink.classList.add('is-done');
        const next = Math.max(0, Math.round(y + r.top - pinTop));
        if (next !== Math.round(y)) scrollTo({ top: next, behavior: 'instant' });
        requestAnimationFrame(() => { html.style.overflowAnchor = ''; });
      };
      // Положение блока читаем заново на каждом кадре: шрифты, картинки и адресная строка двигают вёрстку выше него, и запомненное значение быстро устаревает
      const update = () => {
        queued = false;
        const extra = Math.max(1, ink.offsetHeight - pin.offsetHeight);
        const p = clamp01(clamp01(-ink.getBoundingClientRect().top / extra) / .85); // на последних 15% тату уже целиком, блок ещё закреплён
        const e = Math.max(last, +(8 + p * 98).toFixed(1)); // только вперёд: проявилось один раз и больше не исчезает, сколько ни листай вверх
        if (e !== last) { last = e; layer.style.setProperty('--e', e); }
        release();
      };
      const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
      addEventListener('scroll', onScroll, { passive: true });
      // Страховка: часть браузеров редко присылает scroll во время инерции, пока блок на экране, читаем положение каждый кадр
      let watching = false;
      const tick = () => { update(); if (watching) requestAnimationFrame(tick); };
      if ('IntersectionObserver' in window) new IntersectionObserver(en => { const on = en[0].isIntersecting; if (on && !watching) { watching = true; requestAnimationFrame(tick); } else if (!on) watching = false; }).observe(ink);
      addEventListener('resize', onScroll); addEventListener('load', onScroll); update();
      // Переход по ссылке на раздел ниже статуи («Работы», «Студия» и т. д.): сначала сворачиваем блок, потом браузер считает, куда крутить.
      // Иначе плавная прокрутка идёт к старой высоте страницы, а блок схлопывается на полпути и прокрутка встаёт на статуе.
      window.inkJump = href => {
        if (!href || href.charAt(0) !== '#' || href.length < 2) return;
        const t = document.getElementById(decodeURIComponent(href.slice(1)));
        if (!t || t.getBoundingClientRect().top <= ink.getBoundingClientRect().top) return;
        last = 106; layer.style.setProperty('--e', 106); release();
      };
      document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) window.inkJump(a.getAttribute('href')); }, true);
    }
  }

  /* ---------- Мастера: портрет + имя + стили, ведёт на страницу мастера ---------- */
  const currentId = isMasterPage ? new URLSearchParams(location.search).get('m') : null;
  const current = byId[currentId] || (isMasterPage ? M[1] : null);
  const mList = $('#mastersList');
  if (mList) {
    const items = M.filter(m => !current || m.id !== current.id);
    mList.innerHTML = items.map((m, i) => `
      <li><a class="mcard" href="master.html?m=${m.id}">
        <span class="mcard__ph${m.portrait ? '' : ' mcard__ph--empty'}">${m.portrait
          ? `<img src="${m.portrait}" alt="Мастер ${m.name}" loading="lazy" decoding="async" width="320" height="320">`
          : `<span aria-hidden="true">${m.short[0]}</span>`}</span>
        <span class="mcard__name">${m.name}</span>
        <span class="mcard__style">${m.styles.length ? m.styles.join(' · ') : m.role}</span>
      </a></li>`).join('');
  }

  /* ---------- Запись: выбор мастера, короткая анкета, готовый текст уходит в Telegram мастера ---------- */
  const TG_ICON = '<svg class="pick__go" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.5 4.4 2.9 11.6c-1.3.5-1.3 1.2-.2 1.5l4.7 1.5 1.8 5.5c.2.6.4.8.8.8.5 0 .7-.2 1-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.3-.5-1.9-1.4-1.5zM8.5 13.6l9.9-6.2c.5-.3.9-.1.5.2l-8.1 7.3-.3 3.5z"/></svg>';
  const PLACES = ['Предплечье', 'Плечо', 'Кисть', 'Спина', 'Грудь', 'Нога', 'Шея', 'Другое'];
  const SIZES = ['До 10 см', '10–20 см', 'Больше 20 см', 'Пока не знаю'];
  const REFS = { 'Пришлю в чате': 'Референсы пришлю в чате', 'Референсов пока нет': 'Референсов пока нет' };
  const STEPS = 4;
  const pickHtml = M.map(m => `
    <li><a class="pick__item" data-m="${m.id}" href="${m.book}" target="_blank" rel="noopener">
      <span class="pick__ph${m.portrait ? '' : ' pick__ph--empty'}">${m.portrait
        ? `<img src="${m.portrait}" alt="" width="112" height="112" loading="lazy" decoding="async">`
        : `<span aria-hidden="true">${m.short[0]}</span>`}</span>
      <span class="pick__txt"><b>${m.name}</b><small>${m.styles.length ? m.styles.join(' · ') : (m.hint || m.role)}</small></span>
      ${TG_ICON}
    </a></li>`).join('');
  $$('[data-pick-list]').forEach(el => { el.innerHTML = pickHtml; });

  const dlg = document.createElement('dialog');
  dlg.className = 'pick';
  dlg.setAttribute('aria-labelledby', 'pickTitle');
  dlg.innerHTML = `
    <button type="button" class="pick__x" data-act="close" aria-label="Закрыть"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
    <div class="pick__grab" aria-hidden="true"><span></span></div>
    <div class="pick__box" id="pickBox"></div>`;
  document.body.append(dlg);
  const box = $('#pickBox', dlg);
  const brief = { m: null, step: 0, idea: '', place: '', size: '', refs: '', sent: false };

  const listView = () => `
    <h2 class="pick__h" id="pickTitle" tabindex="-1">Выберите мастера</h2>
    <p class="pick__lead">Ответьте на четыре коротких вопроса, и готовое сообщение уйдёт мастеру в Telegram. Консультация бесплатная.</p>
    <ul class="pick__list">${pickHtml}</ul>
    <p class="pick__alt">Или позвоните: <a href="tel:+79773577935">+7 (977) 357-79-35</a></p>`;
  const msgText = () => {
    const b = brief, idea = b.idea.trim().replace(/[.!\s]+$/, '') || 'пока не определился с идеей';
    return `Здравствуйте, ${b.m.short}! Хочу татуировку: ${idea.charAt(0).toLowerCase() + idea.slice(1)}. Место: ${b.place.toLowerCase()}. Размер: ${b.size.toLowerCase()}. ${REFS[b.refs]}. Когда можно записаться?`;
  };
  const chips = (label, list, cur) => `<div class="pick__chips" role="radiogroup" aria-label="${label}">${list.map(v => `<button type="button" class="chip${v === cur ? ' is-on' : ''}" role="radio" aria-checked="${v === cur}" data-v="${v}">${v}</button>`).join('')}</div>`;
  const briefView = () => {
    const b = brief, n = b.step;
    const dots = `<div class="pick__dots" aria-hidden="true">${Array.from({ length: STEPS }, (_, k) => `<span${k <= n ? ' class="on"' : ''}></span>`).join('')}</div>`;
    const skip = `<p class="pick__alt"><a href="${b.m.book}" target="_blank" rel="noopener">Написать ${b.m.short} без анкеты</a></p>`;
    if (b.sent) return `
      <h2 class="pick__h" id="pickTitle" tabindex="-1">Текст скопирован</h2>
      <p class="pick__lead">Telegram открылся в новой вкладке. В чате с мастером ${b.m.short} вставьте текст и отправьте. Если чат не открылся, нажмите кнопку ниже.</p>
      <div class="pick__nav"><a class="btn" href="${b.m.book}" target="_blank" rel="noopener">Открыть Telegram</a><button type="button" class="btn btn--ghost" data-act="close">Закрыть</button></div>`;
    const heads = ['Что хотите набить?', 'Где будет татуировка?', 'Какой размер?', 'Есть референсы?'];
    let body = '';
    if (n === 0) body = `<textarea class="pick__ta" rows="4" placeholder="Например: дракон на плечо, чёрная графика" aria-label="Что хотите набить"></textarea><button type="button" class="chip" data-idea-skip>Пока не знаю, нужен совет</button>`;
    if (n === 1) body = chips('Место на теле', PLACES, b.place);
    if (n === 2) body = chips('Размер', SIZES, b.size);
    if (n === 3) body = chips('Референсы', Object.keys(REFS), b.refs) + `<label class="pick__cap" for="pickMsg">Сообщение мастеру</label><textarea class="pick__ta pick__msg" id="pickMsg" rows="5" readonly></textarea>`;
    return `
      ${dots}
      <p class="pick__cap">Мастер ${b.m.short} · шаг ${n + 1} из ${STEPS}</p>
      <h2 class="pick__h" id="pickTitle" tabindex="-1">${heads[n]}</h2>
      ${body}
      <p class="pick__err" id="pickErr" role="alert" hidden></p>
      <div class="pick__nav">
        <button type="button" class="btn btn--ghost" data-act="back">Назад</button>
        <button type="button" class="btn" data-act="${n === STEPS - 1 ? 'send' : 'next'}">${n === STEPS - 1 ? 'Скопировать и открыть Telegram' : 'Дальше'}</button>
      </div>
      ${skip}`;
  };
  const render = focus => {
    box.innerHTML = brief.m ? briefView() : listView();
    if (brief.m && !brief.sent) {
      const ta = $('.pick__ta:not(.pick__msg)', box); if (ta) ta.value = brief.idea;
      const mg = $('#pickMsg', box); if (mg && brief.refs) mg.value = msgText();
    }
    box.scrollTop = 0;
    if (focus) $('#pickTitle', box)?.focus({ preventScroll: true });
  };
  const showErr = t => { const e = $('#pickErr', box); e.textContent = t; e.hidden = false; };
  const startBrief = id => {
    Object.assign(brief, { m: byId[id], step: 0, idea: '', place: '', size: '', refs: '', sent: false });
    openPick(true);
  };
  let pickTimer;
  function openPick(keepBrief) {
    clearTimeout(pickTimer);
    if (!keepBrief) brief.m = null;
    dlg.classList.remove('is-closing');
    render(false);
    if (!dlg.open) dlg.showModal();
    document.documentElement.classList.add('has-pick');
    $('#pickTitle', box)?.focus({ preventScroll: true });
  }
  const closePick = () => {
    if (!dlg.open || dlg.classList.contains('is-closing')) return;
    dlg.classList.add('is-closing');
    pickTimer = setTimeout(() => { dlg.close(); dlg.classList.remove('is-closing'); document.documentElement.classList.remove('has-pick'); }, reduce.matches ? 0 : 180);
  };
  // любая кнопка «Записаться» открывает окно; без скрипта она ведёт к блоку «Запись»
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button) return;
    const item = e.target.closest('.pick__item');
    if (item) { e.preventDefault(); return startBrief(item.dataset.m); }
    if (e.target.closest('a[href$="#book"]')) { e.preventDefault(); openPick(false); }
  });
  box.addEventListener('input', e => { if (e.target.matches('.pick__ta:not(.pick__msg)')) brief.idea = e.target.value; });
  box.addEventListener('click', e => {
    const chip = e.target.closest('[data-v]');
    if (chip) {
      const key = ['place', 'size', 'refs'][brief.step - 1];
      brief[key] = chip.dataset.v;
      $$('[data-v]', box).forEach(c => { const on = c === chip; c.classList.toggle('is-on', on); c.setAttribute('aria-checked', String(on)); });
      const err = $('#pickErr', box); if (err) err.hidden = true;
      const mg = $('#pickMsg', box); if (mg && brief.refs) mg.value = msgText();
      return;
    }
    if (e.target.closest('[data-idea-skip]')) { brief.idea = ''; brief.step = 1; return render(true); }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') return closePick();
    if (act === 'back') { if (brief.step === 0) { brief.m = null; } else brief.step--; return render(true); }
    if (act === 'next') {
      if (brief.step === 0 && !brief.idea.trim()) return showErr('Напишите идею или нажмите «Пока не знаю».');
      if (brief.step === 1 && !brief.place) return showErr('Выберите место на теле.');
      if (brief.step === 2 && !brief.size) return showErr('Выберите размер.');
      brief.step++; return render(true);
    }
    if (act === 'send') {
      if (!brief.refs) return showErr('Выберите один из вариантов.');
      const text = msgText();
      navigator.clipboard?.writeText(text).catch(() => {}); // не вышло: текст остаётся в поле выше, его можно скопировать вручную
      window.open(brief.m.book, '_blank', 'noopener');
      brief.sent = true; return render(true);
    }
  });
  dlg.addEventListener('click', e => {
    if (e.target.closest('.pick__x')) return closePick();
    if (e.target === dlg) closePick(); // нажатие мимо окна попадает на сам dialog, клик с клавиатуры (Enter на кнопке) сюда не попадает
  });
  dlg.addEventListener('cancel', e => { e.preventDefault(); closePick(); });
  /* Жест на телефоне: шторку записи можно утянуть вниз за ручку сверху (тянется 1:1, закрытие по расстоянию или скорости) */
  { const grab = $('.pick__grab', dlg); let pid = null, y0 = 0, dy = 0, v = 0, ly = 0, lt = 0, h = 1;
    grab.addEventListener('pointerdown', e => { if (pid !== null) return; pid = e.pointerId; y0 = ly = e.clientY; lt = e.timeStamp; dy = 0; v = 0; h = dlg.getBoundingClientRect().height || 1; dlg.classList.add('is-dragging'); grab.setPointerCapture(pid); });
    grab.addEventListener('pointermove', e => { if (e.pointerId !== pid) return; const raw = e.clientY - y0; dy = raw > 0 ? raw : raw * .12; const dt = e.timeStamp - lt; if (dt > 0) v = (e.clientY - ly) / dt; ly = e.clientY; lt = e.timeStamp; dlg.style.transform = `translateY(${dy}px)`; });
    const end = e => { if (e.pointerId !== pid) return; pid = null; try { grab.releasePointerCapture(e.pointerId); } catch (_) {} dlg.classList.remove('is-dragging'); dlg.style.transform = ''; if (dy > h * .4 || v > .5) closePick(); };
    grab.addEventListener('pointerup', end); grab.addEventListener('pointercancel', end); }
  /* ---------- Страница мастера: портрет, текст, его работы ---------- */
  if (isMasterPage && current) {
    document.title = `${current.name}: тату-мастер — СТОСЕМНАДЦАТЬ`;
    $('#crumbName').textContent = current.short;
    $('#mTitle').textContent = current.id === 'nikolay' ? current.name : `Тату-мастер ${current.name}`;
    $('#mPhoto').innerHTML = current.portrait
      ? `<img src="${current.portrait}" alt="Мастер ${current.name}" width="320" height="320">`
      : `<span aria-hidden="true">${current.short[0]}</span>`;
    $('#mBio').textContent = current.bio;
    $('#mStyles').innerHTML = current.styles.length ? `<b>Стили:</b> ${current.styles.join(', ')}` : '';
    $('#mCta').textContent = `Записаться к мастеру: ${current.short}`;
    $('#mCta').href = current.book;
    $('#mCta').addEventListener('click', e => { e.preventDefault(); startBrief(current.id); });
    const ln = $('#mLinks');
    if (ln) ln.innerHTML = (current.links || []).map(l => `<a class="chip" href="${l.u}" target="_blank" rel="noopener">${l.t}</a>`).join('');
  }

  /* ---------- Работы ---------- */
  const grid = $('#worksGrid'), moreBtn = $('#worksMore');
  const stylesWrap = $('#stylesWrap');
  const STEP = () => (mobile.matches ? 12 : 15);
  let shown = 0, list = [];

  const itemHtml = (w, i) => `
      <button type="button" class="grid__item" data-i="${i}" aria-label="Открыть работу: ${byId[w.master].name}">
        <img src="${w.src}" alt="Работа мастера ${byId[w.master].name}" loading="lazy" decoding="async" width="600" height="800"><span>${byId[w.master].name}</span>
      </button>`;
  const syncMore = () => { if (moreBtn) moreBtn.hidden = shown >= list.length; };
  const renderMore = () => {
    const next = list.slice(shown, shown + STEP());
    grid.insertAdjacentHTML('beforeend', next.map((w, i) => itemHtml(w, shown + i)).join(''));
    shown += next.length; syncMore();
  };
  const styleCards = S => S.map((g, i) => `
      <li><a class="scard" href="style.html?s=${g.id}">
        <span class="scard__ph"><img src="${g.cover}" alt="" loading="lazy" decoding="async" width="480" height="600"></span>
        <span class="scard__name"><i class="no">${String(i + 1).padStart(2, '0')}</i>${g.name}</span>
      </a></li>`).join('');
  const setList = l => { shown = 0; grid.innerHTML = ''; list = l; renderMore(); };

  if (stylesWrap) {
    /* Страница «Все работы»: по разделу на стиль, лайтбокс листает все работы подряд */
    const S = window.WORK_STYLES;
    list = S.flatMap(g => g.works);
    let idx = 0;
    stylesWrap.innerHTML = S.map(g => `
      <section class="style" id="style-${g.id}" aria-labelledby="h-${g.id}">
        <h2 class="style__h" id="h-${g.id}"><a href="style.html?s=${g.id}">${g.name}</a><span>${g.works.length}</span></h2>
        <div class="grid grid--styles">${g.works.map(w => itemHtml(w, idx++)).join('')}</div>
      </section>`).join('');
    const nav = $('#styleNav');
    nav.innerHTML = S.map(g => `<a class="chip" href="#style-${g.id}">${g.name}</a>`).join('');
  } else if (isStylePage) {
    /* Страница стиля: баннер, работы, мастера этого стиля, другие стили */
    const S = window.WORK_STYLES;
    const st = S.find(g => g.id === new URLSearchParams(location.search).get('s')) || S[0];
    document.title = `${st.title} — СТОСЕМНАДЦАТЬ`;
    $('#crumbStyle').textContent = st.name;
    $('#styleBanner').src = st.cover;
    $('#styleTitle').textContent = st.title;
    $('#styleLead').textContent = st.desc;
    $('#styleWorksH').textContent = `Работы в этом стиле`;
    setList(st.works);
    moreBtn.addEventListener('click', renderMore);
    const ids = [...new Set(st.works.map(w => w.master))];
    $('#styleMasters').innerHTML = ids.map(id => byId[id]).map(m => `
      <li>
        <a class="mpick" href="master.html?m=${m.id}" tabindex="-1" aria-hidden="true">
          <span class="mpick__ph${m.portrait ? '' : ' mcard__ph--empty'}">${m.portrait
            ? `<img src="${m.portrait}" alt="" loading="lazy" decoding="async" width="640" height="640">`
            : `<span>${m.short[0]}</span>`}</span>
        </a>
        <a class="btn mpick__btn" href="master.html?m=${m.id}" aria-label="Посмотреть работы: ${m.name}">Посмотреть работы</a>
      </li>`).join('');
    $('#styleAboutH').textContent = st.about.h;
    $('#styleAbout').innerHTML = `<p class="sabout__lead">${st.about.lead}</p>
      <div class="sabout__body">${st.about.p.map(t => `<p>${t}</p>`).join('')}</div>`;
    $('#styleOthers').innerHTML = styleCards(S.filter(g => g.id !== st.id));
    // вопросы и ответы: первый про сам стиль, остальные общие для всех стилей
    const faq = [{ q: `Кто в студии работает в стиле «${st.name}»?`, a: 'Мастера этого стиля показаны выше. Нажмите «Посмотреть работы» у любого из них.' }, ...(window.FAQ || [])];
    $('#styleFaq').innerHTML = faq.map(f => `<details class="faq__item"><summary>${f.q}</summary><p>${f.a}${f.more ? ` <a href="article.html?a=${f.more.id}">${f.more.t}</a>` : ''}</p></details>`).join('');
    // полоска со всеми стилями вверху страницы: текущий подсвечен и стоит по центру
    const snav = $('#styleNav');
    snav.innerHTML = `<div class="snav__in">${S.map(g => `<a class="chip" href="style.html?s=${g.id}"${g.id === st.id ? ' aria-current="page"' : ''}>${g.name}</a>`).join('')}</div>`;
    const snavIn = $('.snav__in', snav), snavCur = $('[aria-current]', snav);
    if (snavCur) snavIn.scrollLeft = snavCur.offsetLeft - (snavIn.clientWidth - snavCur.offsetWidth) / 2;
  } else if (grid) {
    if (isMasterPage) {
      const own = current ? W.filter(w => w.master === current.id) : [];
      setList(own);
      $('#worksEmpty').hidden = own.length > 0;
      $('#mworks-h').hidden = false;
      moreBtn.addEventListener('click', renderMore);
    }
  }
  /* ---------- Журнал: карточки на главной и страница статьи ---------- */
  const ART = window.ARTICLES || [];
  const jcards = items => items.map(a => `
      <li><a class="jcard" href="article.html?a=${a.id}">
        <span class="jcard__n">0${ART.indexOf(a) + 1}</span><span class="jcard__tag">${a.tag}</span>
        <span class="jcard__t">${a.title}</span><span class="jcard__l">${a.lead}</span><span class="jcard__go">Читать</span>
      </a></li>`).join('');
  const jhome = $('#journalCards');
  if (jhome) jhome.innerHTML = jcards(ART);
  if (isArticle) {
    const art = ART.find(x => x.id === new URLSearchParams(location.search).get('a')) || ART[0];
    document.title = `${art.title} — СТОСЕМНАДЦАТЬ`;
    $('#crumbArticle').textContent = art.title; $('#articleTag').textContent = art.tag;
    $('#articleTitle').textContent = art.title; $('#articleLead').textContent = art.lead;
    $('#articleBody').innerHTML = art.sections.map(s => `<h2 class="article__h">${s.h}</h2>${(s.p || []).map(t => `<p class="article__p">${t}</p>`).join('')}${s.items ? `<ul class="article__list">${s.items.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}`).join('')
      + (art.sources ? `<h2 class="article__h">Что читали</h2><ul class="article__src">${art.sources.map(x => `<li><a href="${x.u}" target="_blank" rel="noopener noreferrer">${x.t}</a></li>`).join('')}</ul>` : '');
    $('#articleOthers').innerHTML = jcards(ART.filter(x => x.id !== art.id));
  }
  /* Главная: карточки стилей ведут на страницы стилей */
  const cards = $('#styleCards');
  if (cards) cards.innerHTML = styleCards(window.WORK_STYLES);

  /* ---------- Лайтбокс: стрелки мгновенно, палец 1:1, отпускание — физика ---------- */
  const lb = $('#lb'), lbImg = $('#lbImg'), lbCap = $('#lbCap');
  let cur = 0;
  const lbReset = () => { lbImg.classList.remove('is-settling'); lbImg.style.transform = ''; lbImg.style.opacity = ''; lb.style.removeProperty('--lbo'); };
  const show = i => {
    cur = (i + list.length) % list.length;
    lbImg.src = list[cur].src; lbImg.alt = `Работа мастера ${byId[list[cur].master].name}`;
    lbCap.textContent = `${byId[list[cur].master].name} · ${cur + 1} из ${list.length}`;
  };
  (stylesWrap || grid || document.createElement('div')).addEventListener('click', e => { const b = e.target.closest('.grid__item'); if (b) { lbReset(); show(+b.dataset.i); lb.showModal(); } });
  $('[data-lb-close]').addEventListener('click', () => lb.close());
  $('[data-lb-prev]').addEventListener('click', () => { lbReset(); show(cur - 1); });
  $('[data-lb-next]').addEventListener('click', () => { lbReset(); show(cur + 1); });
  lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { lbReset(); show(cur - 1); } if (e.key === 'ArrowRight') { lbReset(); show(cur + 1); } });
  lb.addEventListener('close', lbReset);
  lbImg.addEventListener('dragstart', e => e.preventDefault());

  let g = null;
  const settle = (transform, opacity, ms = 300) => new Promise(res => {
    lbImg.classList.add('is-settling');
    lbImg.style.transform = transform; lbImg.style.opacity = opacity;
    setTimeout(res, reduce.matches ? 0 : ms);
  });
  lbImg.addEventListener('pointerdown', e => {
    if (g || e.button > 0) return; // второй палец игнорируем, иначе фото перепрыгивает
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: null, dx: 0, dy: 0, pts: [{ x: e.clientX, y: e.clientY, t: now() }] };
    lbImg.setPointerCapture(e.pointerId); lbImg.classList.remove('is-settling');
  });
  lbImg.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.axis && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    track(g.pts, e.clientX, e.clientY);
    if (g.axis === 'x') { g.dx = dx; lbImg.style.transform = `translateX(${dx}px)`; }
    if (g.axis === 'y') {
      g.dy = dy < 0 ? dy * .15 : dy; lbImg.style.transform = `translateY(${g.dy}px)`;
      lb.style.setProperty('--lbo', String(.96 * (1 - Math.min(Math.max(g.dy, 0) / 400, .7))));
    }
  });
  const endLb = async e => {
    if (!g || e.pointerId !== g.id) return;
    const s = g; g = null; const v = velocity(s.pts), cancel = e.type === 'pointercancel';
    const w = lbImg.getBoundingClientRect().width || innerWidth;
    if (s.axis === 'x' && !cancel && (Math.abs(s.dx) > w * .2 || Math.abs(v.x) > .11)) {
      const dir = s.dx < 0 ? 1 : -1;
      await settle(`translateX(${-dir * w * 1.05}px)`, '0', 220);
      lbImg.classList.remove('is-settling'); show(cur + dir);
      lbImg.style.transform = `translateX(${dir * w * .3}px)`; lbImg.style.opacity = '0'; void lbImg.offsetWidth;
      await settle('', '', 300); lbImg.classList.remove('is-settling');
    } else if (s.axis === 'y' && !cancel && (s.dy > 120 || v.y > .5)) {
      lb.style.setProperty('--lbo', '0');
      await settle(`translateY(${innerHeight * .5}px)`, '0', 200); lb.close();
    } else {
      lb.style.setProperty('--lbo', '.96'); await settle('', '', 300); lbImg.classList.remove('is-settling');
    }
  };
  lbImg.addEventListener('pointerup', endLb);
  lbImg.addEventListener('pointercancel', endLb);

  if (isMasterPage || isStylePage || isArticle || stylesWrap) return;

  /* ---------- Отзывы ---------- */
  const feat = $('#revFeature'), who = $('#revWho'), revBox = $('.reviews__feature'), revList = $('#revList');
  revList.innerHTML = R.map((r, i) => `<li><button type="button" data-i="${i}" aria-current="${i === 0}"><span>${r.who}</span><small>${r.when}</small></button></li>`).join('');
  /* Обводка отзыва: одна замкнутая линия-вензель от руки. Каждый раз новая: своё начало, своё направление, свои петли.
     Линия замкнута (число петель целое, амплитуда периодична), поэтому начало и конец сходятся без шва. */
  const inkSvg = $('.reviews__ink', revBox), inkPath = $('path', inkSvg);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // Профиль одного завитка: курс поворачивается на 360° плавно (smoothstep), поэтому вход и выход идут по касательной к линии
  const LOOP = (() => {
    const M = 90, pts = []; let x = 0, y = 0;
    for (let k = 0; k <= M; k++) {
      const u = k / M, th = 2 * Math.PI * u * u * (3 - 2 * u);
      pts.push([x, y]);
      x += (Math.cos(th) + .18) / M; y += Math.sin(th) / M; // + .18: линия идёт вперёд, пока закручивается, и петля получается вытянутой, как в скорописи
    }
    return { pts, h: Math.max(...pts.map(p => p[1])), adv: x };
  })();
  const inkGeometry = () => {
    const W = revBox.offsetWidth, H = revBox.offsetHeight, cs = getComputedStyle(revBox);
    const px = parseFloat(cs.paddingLeft), py = parseFloat(cs.paddingTop);
    const TAU = Math.PI * 2, N = 1400, rnd = Math.random;
    const sp = (v, e) => Math.sign(v) * Math.abs(v) ** e;
    const dir = rnd() < .5 ? 1 : -1, t0 = rnd() * TAU, f1 = rnd() * TAU, f2 = rnd() * TAU;
    let n = 8 + Math.floor(rnd() * 9);                   // 8–16 петель
    let Hmax = Math.min(80, py * .78), out = { W, H, n: 0, pts: [[2, 2], [W - 2, 2], [W - 2, H - 2], [2, H - 2], [2, 2]] };
    // настоящие строки текста (цитата и подпись) в координатах блока
    const origin = revBox.getBoundingClientRect(), lines = [];
    [feat, who].forEach(el => { const r = document.createRange(); r.selectNodeContents(el); [...r.getClientRects()].forEach(q => { if (q.width > 1) lines.push([q.left - origin.left - 8, q.top - origin.top - 8, q.right - origin.left + 8, q.bottom - origin.top + 8]); }); });
    // если линия задевает текст: сначала делаем контур квадратнее, потом уменьшаем петли
    const cross = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(c, d, a) * o(c, d, b) < 0 && o(a, b, c) * o(a, b, d) < 0; };
    const selfCrossings = pts => { const q = pts.filter((_, i) => i % 3 === 0); let k = 0; for (let i = 0; i < q.length - 1; i++) for (let j = i + 2; j < q.length - 1; j++) { if (i === 0 && j >= q.length - 3) continue; if (cross(q[i], q[i + 1], q[j], q[j + 1])) k++; } return k; };
    // три попытки с новой раскладкой петель на каждую форму; если не вышло: контур квадратнее, затем петли меньше
    for (let tries = 0; tries < 45; tries++, tries % 3 === 0 && tries > 18 && (Hmax *= .9)) {
      const NN = 2.8 + .7 * Math.min(Math.floor(tries / 3), 6);
      const a = W / 2 - Hmax - 7, b = H / 2 - Hmax - 7, C = [W / 2, H / 2];
      const B = [], S = [0];
      for (let i = 0; i <= N; i++) {
        const t = t0 + dir * i / N * TAU, w = 2.5 * Math.sin(2 * t + f1) + 1.5 * Math.sin(3 * t + f2); // неровность руки, в пикселях
        B.push([C[0] + (a + w) * sp(Math.cos(t), 2 / NN), C[1] + (b + w) * sp(Math.sin(t), 2 / NN)]);
        if (i) S.push(S[i - 1] + Math.hypot(B[i][0] - B[i - 1][0], B[i][1] - B[i - 1][1]));
      }
      const P = S[N];
      const at = q => { // точка и внешняя нормаль на длине дуги q
        q = Math.min(P, Math.max(0, q));
        let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= q) lo = m; else hi = m; }
        const k = (q - S[lo]) / ((S[hi] - S[lo]) || 1), x = B[lo][0] + (B[hi][0] - B[lo][0]) * k, y = B[lo][1] + (B[hi][1] - B[lo][1]) * k;
        let tx = B[hi][0] - B[lo][0], ty = B[hi][1] - B[lo][1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        let nx = ty, ny = -tx; if (nx * (x - C[0]) + ny * (y - C[1]) < 0) { nx = -nx; ny = -ny; }
        return [x, y, nx, ny];
      };
      // размеры и места петель
      // у каждой петли свой размер: от 55 до 100% максимума, чтобы не мелкие и не огромные
      const loops = []; let wSum = 0;
      for (let j = 0; j < n; j++) { const f = Hmax * (.55 + .45 * rnd()) / LOOP.h; loops.push({ f, w: LOOP.adv * f }); wSum += LOOP.adv * f; }
      const free = P - 100 - wSum;
      if (free < n * 22) { if (n > 6) n--; continue; }   // петли не помещаются: берём на одну меньше
      const sh = Array.from({ length: n + 1 }, () => .6 + .8 * rnd()), shSum = sh.reduce((a, b) => a + b, 0);
      let pos = 50;
      loops.forEach((l, j) => { pos += free * sh[j] / shSum; l.s = pos; pos += l.w; l.e = pos; });
      const pts = []; let idx = 0;
      loops.forEach(l => {
        while (idx <= N && S[idx] < l.s) pts.push(B[idx++]);
        LOOP.pts.forEach(([ux, uy]) => { const q = at(l.s + ux * l.f); pts.push([q[0] + q[2] * uy * l.f, q[1] + q[3] * uy * l.f]); });
        while (idx <= N && S[idx] <= l.e) idx++;
      });
      while (idx <= N) pts.push(B[idx++]);
      out = { W, H, n, pts };
      // линия не должна заходить на текст и выходить за блок
      if (pts.every(p => p[0] > 1 && p[0] < W - 1 && p[1] > 1 && p[1] < H - 1 && !lines.some(l => p[0] > l[0] && p[0] < l[2] && p[1] > l[1] && p[1] < l[3])) && selfCrossings(pts) === n) { out.ok = true; break; }
    }
    out.lines = lines; out.hmax = Hmax;
    out.d = 'M' + out.pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
    return out;
  };  const drawInk = animate => {
    const g = inkGeometry();
    inkSvg.setAttribute('width', g.W); inkSvg.setAttribute('height', g.H); inkSvg.setAttribute('viewBox', `0 0 ${g.W} ${g.H}`);
    inkPath.setAttribute('d', g.d);
    inkPath.classList.remove('is-draw', 'is-done'); void inkPath.getBBox();
    if (!animate || reduceMotion.matches) return inkPath.classList.add('is-done');
    inkPath.style.animationDuration = (1.2 + Math.random() * .3).toFixed(2) + 's'; // 1.2–1.5 с
    inkPath.classList.add('is-draw');
  };
  let revTimer, inkShown = false;
  const setReview = (i, instant) => {
    const apply = () => {
      feat.textContent = `«${R[i].text}»`; who.textContent = `${R[i].who}, ${R[i].when}. Яндекс Карты`;
      $$('button', revList).forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
      if (inkShown) drawInk(true);
    };
    clearTimeout(revTimer);
    if (instant) return apply();
    revBox.classList.add('swap'); revTimer = setTimeout(() => { apply(); revBox.classList.remove('swap'); }, 200);
  };
  revList.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setReview(+b.dataset.i); });
  setReview(0, true);
  // первая обводка рисуется, когда отзыв попал на экран
  new IntersectionObserver((en, io) => { if (en[0].isIntersecting) { inkShown = true; drawInk(true); io.disconnect(); } }, { threshold: .6 }).observe(revBox);
  let inkW = revBox.offsetWidth;
  addEventListener('resize', () => { if (inkShown && Math.abs(revBox.offsetWidth - inkW) > 2) { inkW = revBox.offsetWidth; drawInk(false); } });
})();
