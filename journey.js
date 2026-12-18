(() => {
  'use strict';
  const section = document.querySelector('#origin');
  const rail = section.querySelector('.journey-rail');
  const canvas = rail.querySelector('canvas');
  // Replace the cup triangle in the Rive artboard with K COFFEE's crisp letter K
  const kLogoPath = typeof Path2D !== 'undefined' ? new Path2D('M14,9.53c-.51.16-1.03.25-1.57.3-.15.03-.19.2-.06.28,2.45,1.4,4.22,3.86,4.69,6.76,0,.08-.06.16-.15.16h-2.47c-.07,0-.13-.04-.15-.12-.68-3.24-3.56-5.68-7.01-5.68h-.87c-.08,0-.14.07-.14.15v5.51c0,.07-.08.14-.15.14h-2.44c-.08,0-.14-.07-.14-.14V3.54c0-.09.06-.15.14-.15h2.44c.07,0,.15.06.15.15v5.15c0,.09.06.16.14.16h5.31c3.72,0,6.74-2.98,6.82-6.68,0-.08-.07-.14-.14-.14h-1.22c-2.85,0-5.29,1.75-6.32,4.22-.04.1.04.21.14.21h1.18s.1-.03.13-.09c.85-1.66,2.52-2.83,4.48-2.96.11,0,.18.09.16.19-.67,2.25-2.76,3.89-5.23,3.89h-3.95c-.08,0-.14-.08-.14-.15V2.17c0-.08-.07-.14-.14-.14H2.32c-.09,0-.15.06-.15.14v16.08c0,.09.06.15.15.15h5.17c.07,0,.14-.06.14-.15v-5.49c0-.08.07-.14.16-.14,2.91.25,5.22,2.67,5.3,5.63,0,.09.06.15.14.15h5.17c.07,0,.14-.07.14-.15C18.49,14.67,16.71,11.49,14,9.53') : null;
  const origGetContext = canvas.getContext.bind(canvas);
  canvas.getContext = function(type, opts) {
    const ctx = origGetContext(type, opts);
    if (type === '2d' && ctx && !ctx.__kCoffeePatched) {
      ctx.__kCoffeePatched = true;
      const origFill = ctx.fill.bind(ctx);
      ctx.fill = function(...args) {
        const t = ctx.getTransform();
        const w = canvas.width || 1;
        const h = canvas.height || 1;
        if (kLogoPath && t.e > w * 0.68 && t.e < w * 0.80 && t.f > h * 0.25 && t.f < h * 0.52) {
          ctx.save();
          ctx.fillStyle = '#ffffff';
          // K-logo.svg viewBox is 20.86 x 19.93; scale ~1.48x and center at (0, 0)
          const s = 1.15;
          ctx.scale(s, s);
          ctx.translate(-10.43, -9.965);
          origFill(kLogoPath);
          ctx.restore();
          return;
        }
        return origFill(...args);
      };
    }
    return ctx;
  };
  const film = section.querySelector('video');
  const pause = section.querySelector('button');
  const reduced = matchMedia('(prefers-reduced-motion: reduce), print');
  const compact = matchMedia('(max-width: 1023px)');
  let player;
  let ready = false;
  let visible = false;
  let started = false;
  let paused = false;
  let userScrolling = false;
  let panFrame = 0;
  const active = () => visible && !document.hidden && !paused && !reduced.matches;

  // End on the last two, three or all four stages, depending on available space.
  function mapOffset(end) {
    const width = canvas.clientWidth;
    const fraction = rail.clientWidth / width;
    const centre = fraction >= .66 ? .5 : fraction >= .48 ? .58 : .661;
    return Math.max(0, width * (end ? centre : .336) - rail.clientWidth / 2);
  }
  function layout() {
    if (ready) player.resizeDrawingSurfaceToCanvas(Math.min(devicePixelRatio, 2));
    rail.tabIndex = compact.matches ? 0 : -1;
    if (!compact.matches) rail.scrollLeft = 0;
    else if (!userScrolling && !panFrame) {
      rail.scrollLeft = mapOffset(started && !reduced.matches);
    }
  }

  function stopPan() {
    cancelAnimationFrame(panFrame);
    panFrame = 0;
  }

  // Only the diagram pans. Native vertical scroll remains in charge of the page.
  function pan() {
    if (!compact.matches || userScrolling) return;
    const from = rail.scrollLeft;
    const to = mapOffset(true);
    const start = performance.now();
    function step(now) {
      const t = Math.max(0, Math.min(1, (now - start) / 3000));
      rail.scrollLeft = from + (to - from) * (1 - (1 - t) ** 3);
      panFrame = t < 1 ? requestAnimationFrame(step) : 0;
    }
    panFrame = requestAnimationFrame(step);
  }

  for (const event of ['pointerdown', 'touchstart', 'keydown', 'focusin', 'wheel']) {
    rail.addEventListener(event, e => {
      if (e.type === 'wheel' && !e.deltaX && !e.shiftKey) return;
      userScrolling = true;
      stopPan();
    }, {passive: true});
  }

  function reveal() {
    started = true;
    section.classList.remove('is-waiting');
    if (reduced.matches || paused) return;
    const rise = (element, delay, duration, dy) => element.animate(
      [{opacity: 0, transform: 'translateY(' + dy + 'px)'}, {opacity: 1, transform: 'translateY(0)'}],
      {duration, delay, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards'}
    );
    section.querySelectorAll('h2 span').forEach((word, i) => rise(word, i * 90, 1050, 26));
    section.querySelectorAll('li').forEach((label, i) => rise(label, 120 + i * 500, 2000, 10));
    pan();
  }

  function sync() {
    pause.hidden = reduced.matches;
    if (!active()) {
      film.pause();
      if (ready) player.pause();
      stopPan();
      if (reduced.matches || paused) {
        section.getAnimations({subtree:true}).forEach(a => a.cancel());
        section.classList.remove('is-waiting', 'is-loading');
        if (reduced.matches) section.classList.remove('is-live');
      }
      return;
    }
    film.play().catch(() => {}); // Keep the poster in browsers that block autoplay.
    if (ready && started) {
      section.classList.remove('is-loading');
      section.classList.add('is-live');
      player.play();
    }
  }

  // Load the self-contained Rive runtime only on approach, including over file://.
  if (!reduced.matches) section.classList.add('is-waiting', 'is-loading');
  function prepare() {
    if (reduced.matches) return;
    preload.disconnect();
    const script = document.createElement('script');
    script.src = 'assets/journey/cycle.bundle.js';
    const fallback = () => section.classList.remove('is-loading');
    script.onerror = fallback;
    script.onload = () => {
      player = new rive.Rive({
        canvas, buffer: script.cycleBuffer, stateMachine: 'State Machine 1',
        autoplay: false, isTouchScrollEnabled: true,
        onLoadError: fallback,
        onLoad() {
          ready = true;
          player.resizeDrawingSurfaceToCanvas(Math.min(devicePixelRatio, 2));
          sync();
        }
      });
      script.remove();
    };
    document.head.append(script);
  }
  const preload = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) prepare();
  }, {rootMargin: '100% 100%'});
  preload.observe(section);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }, {rootMargin: "-2px 0px"}).observe(section);
  const enter = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || entry.intersectionRatio < 0.35) return;
    enter.disconnect();
    visible = true;
    if (!started) reveal();
    sync();
  }, {threshold: [0.35, 0.5]});
  enter.observe(section);

  pause.addEventListener('click', () => {
    paused = !paused;
    pause.classList.toggle('paused', paused);
    pause.setAttribute('aria-label', paused ? 'Tiếp tục chuyển động' : 'Tạm dừng chuyển động');
    sync();
  });
  reduced.addEventListener('change', () => {
    if (!reduced.matches && !player) preload.observe(section);
    layout();
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  new ResizeObserver(layout).observe(rail);
  layout();
})();
