'use strict';
(() => {
  const get = id => document.getElementById(id);
  const items = window.schoolStories || [];
  const rack = get('rack'), film = get('film'), watch = get('watch'), notice = get('notice');
  const wrap = index => (index + items.length) % items.length;
  const drawer = get('storyDrawer'), pull = get('openDrawer');
  const cinema = get('cinema'), screen = get('cinemaScreen');
  const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement;
  let active = 0, playback = 0, nativeOpen = false, opener = null;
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

  }
  function select(index, refocus = false) {
    active = wrap(index);
    stopVideo();
    const item = items[active];
    get('poster').src = item.poster;
    get('viewer').style.backgroundImage = 'url("' + item.poster + '")';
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
      button.onclick = () => { if (n !== active) select(n, true); else if (item.src) play(button); };
      return button;
    }));
    get('prev').disabled = get('next').disabled = items.length < 2;
    if (refocus) rack.querySelector('[aria-current=true]').focus({preventScroll:true});
  }
  function exitNative() {
    if (fullscreenElement() !== screen) return;
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) Promise.resolve(exit.call(document)).catch(() => {});
  }
  function leave() {
    if (!cinema.open) return;
    playback++;
    nativeOpen = false;
    stopVideo();
    exitNative();
    cinema.close();
    if (opener?.isConnected) opener.focus({preventScroll:true});
  }
  function fullscreenChanged() {
    if (fullscreenElement() === screen) {
      if (cinema.open) nativeOpen = true;
      else exitNative();
    } else if (nativeOpen) leave();
  }
  document.addEventListener('fullscreenchange', fullscreenChanged);
  document.addEventListener('webkitfullscreenchange', fullscreenChanged);
  cinema.addEventListener('cancel', event => { event.preventDefault(); leave(); });
  get('leaveCinema').onclick = leave;
  film.addEventListener('ended', leave);
  function play(trigger) {
    const item = items[active];
    if (!item.src || cinema.open) return;
    const generation = ++playback;
    opener = trigger;
    nativeOpen = false;
    message('');
    cinema.setAttribute('aria-label', 'Просмотр истории «' + item.title + '»');
    film.poster = item.poster;
    film.setAttribute('aria-label', item.title);
    const failed = () => {
      if (generation !== playback || !cinema.open) return;
      leave();
      message('Не удалось открыть видео. Попробуйте ещё раз.');
    };
    film.onerror = failed;
    film.src = item.src;
    cinema.showModal();
    get('leaveCinema').focus({preventScroll:true});
    film.play().catch(error => {
      if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') failed();
    });
    const request = screen.requestFullscreen || screen.webkitRequestFullscreen;
    if (request) {
      try { Promise.resolve(request.call(screen)).catch(() => {}); } catch {}
    }
  }
  if (!items.length) { message('Первые истории скоро появятся'); return; }
  watch.onclick = () => play(watch);
  get('prev').onclick = () => select(active - 1);
  get('next').onclick = () => select(active + 1);
  document.addEventListener('keydown', e => {
    if (drawer.open || cinema.open || e.target === film || e.altKey || e.ctrlKey || e.metaKey) return;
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
  window.addEventListener('pagehide', () => { if (cinema.open) leave(); });
  window.addEventListener('pageshow', event => { if (event.persisted) select(active); });
  select(active);
})();
