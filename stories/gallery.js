'use strict';
(() => {
  const get = id => document.getElementById(id);
  const items = window.schoolStories || [];
  const rack = get('rack'), film = get('film'), watch = get('watch'), notice = get('notice');
  const wrap = index => (index + items.length) % items.length;
  const drawer = get('storyDrawer'), pull = get('openDrawer');
  let active = 0;
  pull.onclick = () => {
    film.pause();
    const item = items[active];
    get('drawerTitle').textContent = item.title;
    get('drawerText').textContent = item.description;
    get('drawerPosition').textContent = 'История ' + (active + 1) + ' из ' + items.length;
    drawer.showModal();
  };
  get('closeDrawer').onclick = () => drawer.close();
  drawer.addEventListener('click', e => { if (e.target === drawer) drawer.close(); });
  drawer.addEventListener('close', () => pull.focus({preventScroll:true}));
  function message(value) {
    notice.textContent = value;
    notice.hidden = !value;
  }
  function stopVideo() {
    film.pause();
    film.onloadeddata = null;
    film.onerror = null;
    if (film.hasAttribute('src')) {
      film.removeAttribute('src');
      film.load();
    }
    film.hidden = true;
  }
  function select(index, refocus = false) {
    active = wrap(index);
    stopVideo();
    const item = items[active];
    get('poster').src = item.poster;
    get('storyTitle').textContent = item.title;
    pull.hidden = !item.description;
    pull.setAttribute('aria-label', 'Открыть ящик с подсказкой к истории «' + item.title + '»');
    get('position').textContent = (active + 1) + ' / ' + items.length;
    watch.hidden = !item.src;
    watch.setAttribute('aria-label', 'Смотреть: ' + item.title);
    message(item.src ? '' : 'Видео готовится к публикации');
    const slots = items.length > 2 ? [-1, 0, 1] : items.length === 2 ? [0, 1] : [0];
    rack.replaceChildren(...slots.map(offset => {
      const n = wrap(active + offset), story = items[n];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ornament';
      button.setAttribute('aria-label', story.title);
      button.setAttribute('aria-current', String(!offset));
      const glass = document.createElement('span');
      glass.className = 'glass';
      const img = document.createElement('img');
      img.alt = '';
      img.src = story.poster;
      glass.append(img);
      button.append(glass);
      button.onclick = () => { if (n !== active) select(n, true); else if (item.src) play(); };
      return button;
    }));
    get('prev').disabled = get('next').disabled = items.length < 2;
    if (refocus) rack.querySelector('[aria-current=true]').focus({preventScroll:true});
  }
  function play() {
    const item = items[active];
    if (!item.src) return;
    const generation = active;
    const failed = () => {
      if (active !== generation || !film.hasAttribute('src')) return;
      stopVideo(); watch.hidden = false;
      message('Не удалось открыть видео. Попробуйте ещё раз.');
    };
    film.onerror = failed;
    film.onloadeddata = () => message('');
    film.poster = item.poster;
    film.setAttribute('aria-label', item.title);
    film.src = item.src;
    watch.hidden = true;
    film.hidden = false;
    message('');
    film.play().catch(err => {
      if (active !== generation || err.name === 'AbortError') return;
      if (err.name !== 'NotAllowedError') failed();
    });
  }
  if (!items.length) { message('Первые истории скоро появятся'); return; }
  watch.onclick = play;
  get('prev').onclick = () => select(active - 1);
  get('next').onclick = () => select(active + 1);
  document.addEventListener('keydown', e => {
    if (drawer.open || e.target === film || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault(); select(active + (e.key === 'ArrowLeft' ? -1 : 1), rack.contains(document.activeElement));
    }
  });
  let touch = null, suppressClick = false;
  const shelf = document.querySelector('.collection');
  shelf.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null;
    suppressClick = false;
  }, {passive:true});
  shelf.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1];
    touch = null;
    if (Math.abs(dx) > 35 && Math.abs(dx) > 1.4 * Math.abs(dy)) {
      suppressClick = true; select(active + (dx < 0 ? 1 : -1));
    }
  }, {passive:true});
  shelf.addEventListener('touchcancel', () => {touch = null;});
  shelf.addEventListener('click', e => {
    if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); }
  }, true);
  window.addEventListener('pagehide', stopVideo);
  window.addEventListener('pageshow', event => { if (event.persisted) select(active); });
  select(active);
})();
