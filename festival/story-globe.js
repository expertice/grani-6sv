'use strict';
(() => {
  const film = document.getElementById('globeFilm');
  const letter = document.getElementById('teacherLetter');
  const covers = (window.schoolStories || []).map(story => new URL('stories/' + story.poster, document.baseURI).href);
  if (!covers.length) return;

  const school = film.firstElementChild;
  const stills = new Map();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0, timer = 0, busy = false, movement = null;
  const canRun = () => !document.hidden && !letter.open && !reduced.matches;

  function frame(number) {
    if (number === 0) return school;
    if (stills.has(number)) return stills.get(number);
    const url = covers[number - 1];
    const ready = new Promise(resolve => {
      const photo = new Image();
      photo.alt = '';
      photo.decoding = 'async';
      photo.fetchPriority = 'low';
      photo.onload = () => {
        const panel = document.createElement('div');
        panel.className = 'globe-frame globe-still';
        panel.style.setProperty('--cover', 'url("' + url + '")');
        panel.append(photo);
        resolve(panel);
      };
      photo.onerror = () => resolve(null);
      photo.src = url;
    });
    stills.set(number, ready);
    return ready;
  }

  function schedule() {
    clearTimeout(timer);
    if (reduced.matches && movement) {
      movement.finish();
      return;
    }
    if (!canRun()) {
      if (movement) movement.pause();
      return;
    }
    if (movement) movement.play();
    if (!busy) timer = setTimeout(advance, 3900);
  }

  async function advance() {
    busy = true;
    try {
      // Skip an unavailable cover while keeping the current image in the glass.
      for (let offset = 1; offset <= covers.length; offset++) {
        const next = (index + offset) % (covers.length + 1);
        const entering = await frame(next);
        if (!canRun()) return;
        if (!entering) continue;
        const leaving = film.firstElementChild;
        film.append(entering);
        if (film.animate) {
          movement = film.animate([{transform:'translateX(0)'}, {transform:'translateX(-100%)'}], {
            duration:1050, easing:'cubic-bezier(.45,0,.2,1)', fill:'forwards'
          });
          await movement.finished;
        }
        leaving.remove();
        if (movement) movement.cancel();
        movement = null;
        index = next;
        break;
      }
    } finally {
      busy = false;
      schedule();
    }
  }

  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', schedule);
  new MutationObserver(schedule).observe(letter, {attributes:true, attributeFilter:['open']});
  schedule();
})();
