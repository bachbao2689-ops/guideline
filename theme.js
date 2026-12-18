(() => {
  'use strict';

  const root = document.documentElement;
  const storageKey = 'kcoffee-ver2-theme';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let dark = true;
  try {
    dark = localStorage.getItem(storageKey) !== 'light';
  } catch {
    // A storage restriction only affects persistence.
  }
  root.classList.toggle('dark', dark);

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('#theme-toggle');
    const label = toggle.querySelector('[data-theme-label]');
    const icon = toggle.querySelector('[data-theme-icon]');
    const aura = document.querySelector('.ambient-aura');
    const auraBlueTop = aura?.querySelector('.aura-blue-top');
    const auraGreenTop = aura?.querySelector('.aura-green-top');
    const auraBlueBot = aura?.querySelector('.aura-blue-bottom');
    const auraGreenBot = aura?.querySelector('.aura-green-bottom');
    let frame = 0;
    let scrollExtent = 1;
    let lastProgress = -1;

    function paintAura() {
      frame = 0;
      if (!aura) return;
      const progress = reducedMotion.matches ? 0 : Math.min(1, Math.max(0, scrollY / scrollExtent));
      if (Math.abs(progress - lastProgress) < 0.0015) return;
      lastProgress = progress;
      // Match the blue–green crossfade in Local_guideline using direct compositor writes (zero CSS var cascade).
      const greenMix = .5 - .5 * Math.cos(progress * 3 * Math.PI);
      const blueOpacity = .92 - greenMix * .78;
      const greenOpacity = .08 + greenMix * .84;
      const driftPx = (progress - .5) * innerHeight * 0.06;
      if (auraBlueTop) {
        auraBlueTop.style.opacity = blueOpacity.toFixed(3);
        auraBlueTop.style.transform = `translate3d(0,${driftPx.toFixed(1)}px,0)`;
      }
      if (auraGreenTop) {
        auraGreenTop.style.opacity = greenOpacity.toFixed(3);
        auraGreenTop.style.transform = `translate3d(0,${(-driftPx).toFixed(1)}px,0)`;
      }
      if (auraBlueBot) auraBlueBot.style.opacity = (blueOpacity * .42).toFixed(3);
      if (auraGreenBot) auraGreenBot.style.opacity = (greenOpacity * .36).toFixed(3);
    }

    function requestPaint() {
      if (!frame) frame = requestAnimationFrame(paintAura);
    }

    function measure() {
      scrollExtent = Math.max(1, root.scrollHeight - innerHeight);
      lastProgress = -1;
      requestPaint();
    }

    let switchTimer = 0;

    function renderTheme() {
      root.classList.toggle('dark', dark);
      const action = dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';
      toggle.setAttribute('aria-label', action);
      toggle.title = action;
      if (label) label.textContent = dark ? 'Sáng' : 'Tối';
      measure();
    }

    function commitThemeSwitch() {
      dark = !dark;
      renderTheme();
      try {
        localStorage.setItem(storageKey, dark ? 'dark' : 'light');
      } catch {
        // The current page can still switch themes.
      }
    }

    toggle.addEventListener('click', () => {
      if (typeof document.startViewTransition === 'function' && !reducedMotion.matches) {
        const rect = toggle.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const endR = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
        const vt = document.startViewTransition(commitThemeSwitch);
        vt.ready.then(() => {
          root.animate(
            { clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${endR}px at ${cx}px ${cy}px)`] },
            { duration: 580, easing: 'cubic-bezier(.22, 1, .36, 1)', pseudoElement: '::view-transition-new(root)' }
          );
        }).catch(() => {});
        return;
      }
      root.classList.add('theme-switching');
      commitThemeSwitch();
      clearTimeout(switchTimer);
      switchTimer = setTimeout(() => root.classList.remove('theme-switching'), 560);
    });

    window.addEventListener('scroll', requestPaint, {passive: true});
    window.addEventListener('resize', measure);
    reducedMotion.addEventListener('change', requestPaint);
    const resize = new ResizeObserver(measure);
    const mainEl = document.querySelector('main');
    const footerEl = document.querySelector('footer');
    if (mainEl) resize.observe(mainEl);
    if (footerEl) resize.observe(footerEl);

    renderTheme();
    toggle.hidden = false;
  }, {once: true});
})();
