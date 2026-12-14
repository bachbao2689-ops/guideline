(() => {
  'use strict';

  const all = selector => Array.from(document.querySelectorAll(selector));
  const reduced = matchMedia('(prefers-reduced-motion: reduce), print');
  const nav = document.querySelector('[data-intro="nav"]');
  const sections = all('[data-progress]');
  const photos = all('[data-parallax]');
  const reveals = all('[data-reveal]');
  const seen = new WeakSet();
  const running = new Set();
  const segmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('vi', { granularity: 'grapheme' }) : null;

  function play(element, keyframes, duration, delay = 0, easing = 'cubic-bezier(.55,.45,.16,1)') {
    const animation = element.animate(keyframes, { duration, delay, easing, fill: 'backwards' });
    running.add(animation);
    animation.onfinish = animation.oncancel = () => running.delete(animation);
    return animation;
  }

  const sharpen = (offset, blur) => [
    { opacity: 0, translate: `0 ${offset}px`, filter: `blur(${blur}px)` },
    { opacity: 1, translate: '0 0', filter: 'blur(0)' }
  ];

  function intro() {
    if (location.hash || scrollY > 1) return;
    const background = document.querySelector('[data-intro="photo"]');
    if (background) {
      play(background, { opacity: [0, 1] }, 500, 100, 'cubic-bezier(.44,0,.56,1)');
      play(background, { scale: [1.1, 1] }, 1200, 640, 'cubic-bezier(.58,-.13,.17,1.02)');
    }
    all('[data-intro="mark"]').forEach((mark, i) => {
      play(mark, sharpen(50, 10), 900, 240 + i * 85);
    });
    all('[data-intro="caption"]').forEach((caption, i) => {
      play(caption, sharpen(20, 6), 780, 670 + i * 65);
    });
    if (nav) play(nav, { opacity: [0, 1], translate: ['0 -150px', '0 0'] }, 1050, 840);
  }

  // Keep Vietnamese accents together. Restore the original text nodes after the reveal.
  function revealLetters(element, delay) {
    const original = [...element.childNodes];
    const fragment = document.createDocumentFragment();
    const letters = [];
    for (const word of element.textContent.split(/(\s+)/u)) {
      if (!word.trim()) {
        fragment.append(word);
        continue;
      }
      const wrapper = document.createElement('span');
      wrapper.style.whiteSpace = 'nowrap';
      const glyphs = segmenter ? Array.from(segmenter.segment(word), part => part.segment) : [...word.normalize()];
      for (const glyph of glyphs) {
        const letter = document.createElement('span');
        letter.style.display = 'inline-block';
        letter.textContent = glyph;
        wrapper.append(letter);
        letters.push(letter);
      }
      fragment.append(wrapper);
    }
    if (!letters.length) return;
    element.replaceChildren(fragment);
    const stagger = Math.min(46, 600 / letters.length);
    const frames = sharpen(10, 8);
    const animations = letters.map((letter, i) => play(letter, frames, 640, delay + i * stagger));
    const restore = () => element.replaceChildren(...original);
    animations.at(-1).finished.then(restore, restore);
  }

  function reveal(element) {
    const delay = Number(element.dataset.delay) || 0;
    const kind = element.dataset.reveal;
    if (kind === 'letters' && !element.childElementCount) {
      revealLetters(element, delay);
    } else if (kind === 'photo') {
      play(element, { opacity: [0, 1], clipPath: ['inset(9% 0 9%)', 'inset(0% 0 0%)'] }, 950, delay);
    } else if (kind === 'fade') {
      play(element, { opacity: [0, 1] }, 740, delay);
    } else {
      play(element, sharpen(18, 7), 720, delay);
    }
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || seen.has(target) || reduced.matches) continue;
      seen.add(target);
      observer.unobserve(target);
      if (!target.matches(':focus-within')) reveal(target);
    }
  });

  let frame = 0;
  let lastY = scrollY;
  const clamp = value => Math.max(0, Math.min(1, value));

  function render() {
    frame = 0;
    const y = Math.max(0, scrollY);
    const height = innerHeight;
    // Read the untransformed frames first. Sticky titles only travel while pinned.
    const progress = sections.map(section => {
      const box = section.getBoundingClientRect();
      return section.dataset.progress === 'pin' && box.height > height
        ? clamp(-box.top / (box.height - height))
        : clamp((height - box.top) / (height + box.height));
    });
    const offsets = photos.map(photo => {
      const box = photo.parentElement.getBoundingClientRect();
      return clamp((height - box.top) / (height + box.height)) - 0.5;
    });

    if (nav && (y <= 120 || Math.abs(y - lastY) >= 3)) {
      nav.classList.toggle('is-away', y > 120 && y > lastY);
      lastY = y;
    }
    sections.forEach((section, i) => section.style.setProperty('--progress', progress[i].toFixed(5)));
    photos.forEach((photo, i) => {
      const distance = Number(photo.dataset.parallax) || 0;
      photo.style.scale = 1 + Math.abs(distance) / 100;
      photo.style.translate = `0 ${(distance * offsets[i]).toFixed(3)}%`;
    });
  }

  function schedule() {
    if (!frame && !reduced.matches) frame = requestAnimationFrame(render);
  }

  const resize = new ResizeObserver(schedule);
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    observer.disconnect();
    resize.disconnect();
    running.forEach(animation => animation.cancel());
    nav?.classList.remove('is-away');
    sections.forEach(section => section.style.removeProperty('--progress'));
    for (const photo of photos) {
      photo.style.removeProperty('scale');
      photo.style.removeProperty('translate');
    }
  }

  function start() {
    if (reduced.matches) return stop();
    reveals.forEach(element => {
      if (!seen.has(element)) observer.observe(element);
    });
    resize.observe(document.body);
    render();
  }

  if (!reduced.matches) intro();
  start();
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  addEventListener('pagehide', stop);
  addEventListener('pageshow', event => { if (event.persisted) start(); });
  reduced.addEventListener('change', start);
  nav?.addEventListener('focusin', () => {
    nav.classList.remove('is-away');
    running.forEach(animation => {
      if (animation.effect.target === nav) animation.cancel();
    });
  });
})();
