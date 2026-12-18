(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const nav = document.createElement('nav');
  nav.className = 'chapter-index';
  nav.setAttribute('aria-label','Chuyển chương');
  const scenes = {p01:'Mở đầu',story:'Nguồn gốc',identity:'Nhận diện',range:'Sản phẩm',commerce:'Gian hàng',p14:'Tài nguyên'};
  for (const [id,label] of Object.entries(scenes)) {
    const jump = document.createElement('a');
    jump.href = '#' + id;
    jump.textContent = label;
    nav.append(jump);
  }
  document.querySelector('#directory').append(nav);

  const terms = document.querySelector('.terms');

  if (!terms) return;
  const triggers = [...terms.querySelectorAll('.terms-trigger')];
  const panels = [...terms.querySelectorAll('.id-stage[data-id-panel]')];

  const sweepControllers = [];
  const clamp01 = v => Math.max(0, Math.min(1, v));
  for (const row of triggers) {
    // Row 1 (LOGO) & Row 3 (KIỂU CHỮ): 2-mode hover (Spotlight while dwelling + Quick Sweep on fast pass)
    if (row.hasAttribute('data-id-sweep')) {
      const items = [...row.querySelectorAll('[data-sweep-item]')];
      const curOp = items.map(() => 0);
      const curSc = items.map(() => 0.94);
      let mode = 'idle'; // 'idle' | 'spotlight' | 'sweep' | 'fadeout'
      let raf = 0;
      let enterTime = 0;
      let mouseX = 0;
      let prevMouseX = 0;
      let enterDir = 1;
      let moveDir = 0;
      let sweepStart = 0;
      let sweepDir = 1;
      let rowRect = null;
      let itemCenters = [];

      const applyItems = () => {
        for (let i = 0; i < items.length; i++) {
          items[i].style.opacity = curOp[i].toFixed(3);
          items[i].style.transform = `translate3d(0,0,0) scale(${curSc[i].toFixed(3)})`;
        }
      };

      const cancelAll = () => {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        mode = 'idle';
        row.classList.remove('is-sweeping');
        for (let i = 0; i < items.length; i++) {
          curOp[i] = 0;
          curSc[i] = 0.94;
          items[i].style.opacity = '0';
          items[i].style.transform = 'translate3d(0,0,0) scale(0.94)';
        }
      };
      sweepControllers.push(cancelAll);

      const tick = now => {
        raf = 0;
        if (mode === 'spotlight' && rowRect) {
          let moving = false;
          const unit = Math.max(1, rowRect.width * 0.25);
          for (let i = 0; i < items.length; i++) {
            const dist = Math.abs(mouseX - itemCenters[i]) / unit;
            const focus = Math.max(0.12, Math.min(1, 1 - dist * 0.78));
            const targetOp = dist < 0.32 ? 1 : focus;
            const targetSc = 0.94 + 0.12 * focus;
            const dOp = targetOp - curOp[i];
            const dSc = targetSc - curSc[i];
            curOp[i] += dOp * 0.14;
            curSc[i] += dSc * 0.14;
            if (Math.abs(dOp) > 0.004 || Math.abs(dSc) > 0.002) moving = true;
          }
          applyItems();
          if (moving) raf = requestAnimationFrame(tick);
          return;
        }
        if (mode === 'sweep') {
          const elapsed = now - sweepStart;
          const order = sweepDir < 0 ? [3, 2, 1, 0] : [0, 1, 2, 3];
          const stagger = 140;
          const itemDur = 920;
          const totalDur = itemDur + (items.length - 1) * stagger + 160;
          for (let k = 0; k < order.length; k++) {
            const idx = order[k];
            const t = clamp01((elapsed - k * stagger) / itemDur);
            const targetOp = t <= 0 || t >= 1 ? 0 : Math.pow(Math.sin(t * Math.PI), 0.72) * 0.98;
            const targetSc = 0.94 + 0.10 * targetOp;
            curOp[idx] += (targetOp - curOp[idx]) * 0.24;
            curSc[idx] += (targetSc - curSc[idx]) * 0.24;
          }
          applyItems();
          if (elapsed < totalDur) {
            raf = requestAnimationFrame(tick);
          } else {
            cancelAll();
          }
          return;
        }
        if (mode === 'fadeout') {
          let moving = false;
          for (let i = 0; i < items.length; i++) {
            curOp[i] += (0 - curOp[i]) * 0.16;
            curSc[i] += (0.94 - curSc[i]) * 0.16;
            if (curOp[i] > 0.006) moving = true;
            else curOp[i] = 0;
          }
          applyItems();
          if (moving) raf = requestAnimationFrame(tick);
          else mode = 'idle';
        }
      };

      const startLoop = () => { if (!raf) raf = requestAnimationFrame(tick); };

      row.addEventListener('pointerenter', e => {
        if (reduce.matches || e.pointerType !== 'mouse' || terms.classList.contains('is-open') || !items.length) return;
        rowRect = row.getBoundingClientRect();
        itemCenters = items.map(el => {
          const b = el.getBoundingClientRect();
          return b.left + b.width * 0.5;
        });
        enterTime = performance.now();
        mouseX = prevMouseX = e.clientX;
        enterDir = (e.clientX - rowRect.left) > rowRect.width * 0.5 ? -1 : 1;
        moveDir = 0;
        mode = 'spotlight';
        row.dataset.sweepMode = 'spotlight';
        row.classList.add('is-sweeping');
        startLoop();
      });

      row.addEventListener('pointermove', e => {
        if (reduce.matches || e.pointerType !== 'mouse' || terms.classList.contains('is-open') || mode !== 'spotlight') return;
        if (Math.abs(e.clientX - prevMouseX) > 3) {
          moveDir = e.clientX >= prevMouseX ? 1 : -1;
          prevMouseX = e.clientX;
        }
        mouseX = e.clientX;
        startLoop();
      }, {passive: true});

      row.addEventListener('pointerleave', () => {
        if (mode !== 'spotlight') return;
        const dwell = performance.now() - enterTime;
        if (dwell < 650) {
          mode = 'sweep';
          sweepStart = performance.now();
          sweepDir = moveDir || enterDir;
          row.dataset.sweepMode = 'sweep';
          row.dataset.sweepDir = sweepDir < 0 ? 'rtl' : 'ltr';
          startLoop();
        } else {
          mode = 'fadeout';
          row.dataset.sweepMode = 'fadeout';
          row.classList.remove('is-sweeping');
          startLoop();
        }
      });
      continue;
    }

    // Row 2 (MÀU SẮC): interactive 3-color brand gradient (dwell follows cursor + quick pass finishes sweep)
    if (row.hasAttribute('data-id-color-row')) {
      const grad = row.querySelector('[data-color-grad]');
      if (!grad) continue;
      let curX = 0, targetX = 0, raf = 0, enterTime = 0, enterDir = 1, sweepTimer = 0;
      const stepGrad = () => {
        raf = 0;
        curX += (targetX - curX) * 0.12;
        grad.style.backgroundPosition = `${curX.toFixed(1)}% 50%`;
        if (Math.abs(targetX - curX) > 0.25) raf = requestAnimationFrame(stepGrad);
      };
      const stopGrad = () => {
        clearTimeout(sweepTimer);
        sweepTimer = 0;
        row.classList.remove('is-color-hover');
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      };
      sweepControllers.push(stopGrad);
      row.addEventListener('pointerenter', e => {
        if (e.pointerType !== 'mouse' || terms.classList.contains('is-open')) return;
        clearTimeout(sweepTimer);
        sweepTimer = 0;
        enterTime = performance.now();
        const rect = row.getBoundingClientRect();
        const frac = clamp01((e.clientX - rect.left) / Math.max(1, rect.width));
        enterDir = frac > 0.5 ? -1 : 1;
        curX = enterDir < 0 ? 100 : 0;
        targetX = enterDir < 0 ? Math.max(0, frac * 100 - 35) : Math.min(100, frac * 100 + 35);
        grad.style.backgroundPosition = `${curX.toFixed(1)}% 50%`;
        row.classList.add('is-color-hover');
        if (!reduce.matches && !raf) raf = requestAnimationFrame(stepGrad);
      });
      row.addEventListener('pointermove', e => {
        if (reduce.matches || e.pointerType !== 'mouse' || terms.classList.contains('is-open')) return;
        const rect = row.getBoundingClientRect();
        const frac = clamp01((e.clientX - rect.left) / Math.max(1, rect.width));
        targetX = frac * 100;
        row.classList.add('is-color-hover');
        if (!raf) raf = requestAnimationFrame(stepGrad);
      }, {passive: true});
      row.addEventListener('pointerleave', () => {
        const dwell = performance.now() - enterTime;
        if (!reduce.matches && dwell < 650 && row.classList.contains('is-color-hover')) {
          targetX = enterDir < 0 ? 0 : 100;
          if (!raf) raf = requestAnimationFrame(stepGrad);
          clearTimeout(sweepTimer);
          sweepTimer = setTimeout(stopGrad, 560);
        } else {
          stopGrad();
        }
      });
    }
  }

  let activeTrigger = null;
  function openIdentity(key, triggerEl) {
    window.dispatchEvent(new CustomEvent('kcoffee:align', {detail: {id: 'identity'}}));
    activeTrigger = triggerEl || null;
    for (const stop of sweepControllers) stop();
    for (const panel of panels) panel.hidden = panel.dataset.idPanel !== key;
    terms.classList.add('is-open');
    const activePanel = panels.find(el => el.dataset.idPanel === key);
    activePanel?.querySelector('[data-id-close]')?.focus({preventScroll:true});
  }
  function closeIdentity() {
    if (!terms.classList.contains('is-open')) return;
    terms.classList.remove('is-open');
    for (const panel of panels) panel.hidden = true;
    activeTrigger?.focus({preventScroll:true});
    activeTrigger = null;
  }

  for (const btn of triggers) {
    btn.addEventListener('click', () => openIdentity(btn.dataset.idOpen, btn));
  }
  for (const closeBtn of terms.querySelectorAll('[data-id-close]')) {
    closeBtn.addEventListener('click', closeIdentity);
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !document.querySelector('#commerce-tools[open]') && terms.classList.contains('is-open')) closeIdentity();
  });

  // Inline Logo background switcher
  const logoGrid = terms.querySelector('#id-logo-grid');
  const logoBgBtns = [...terms.querySelectorAll('#id-logo-bg [data-id-bg]')];
  for (const btn of logoBgBtns) {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.idBg;
      for (const b of logoBgBtns) b.classList.toggle('is-active', b === btn);
      for (const surf of logoGrid.querySelectorAll('.id-logo-surface')) {
        surf.classList.remove('is-light', 'is-navy', 'is-photo');
        if (mode === 'default') surf.classList.add(surf.dataset.orig === 'navy' ? 'is-navy' : 'is-light');
        else if (mode === 'white') surf.classList.add('is-light');
        else if (mode === 'navy') surf.classList.add('is-navy');
        else if (mode === 'photo') surf.classList.add('is-photo');
      }
    });
  }

  // Inline Color 1-click HEX copy
  const copyTimers = new WeakMap();
  for (const col of terms.querySelectorAll('[data-id-copy]')) {
    const label = col.querySelector('.id-copy-state');
    col.addEventListener('click', async () => {
      const hex = col.dataset.idCopy;
      try {
        await navigator.clipboard.writeText(hex);
        if (label) label.textContent = '✓ Đã sao chép ' + hex;
      } catch {
        if (label) label.textContent = 'Sao chép thủ công: ' + hex;
      }
      col.classList.add('is-copied');
      clearTimeout(copyTimers.get(col));
      copyTimers.set(col, setTimeout(() => {
        col.classList.remove('is-copied');
        if (label) label.textContent = 'Sao chép HEX ↗';
      }, 2000));
    });
  }

  // Inline Live Barlow Type Tester
  const typeIn = terms.querySelector('#id-type-input');
  const typeReset = terms.querySelector('#id-type-reset');
  const defaultSample = 'NGUYÊN CHẤT TỪ VÙNG TRỒNG — 100% CÀ PHÊ THẬT';
  const syncType = val => {
    const text = val.trim() || defaultSample;
    const t48 = terms.querySelector('#id-tt-48');
    const t25 = terms.querySelector('#id-tt-25');
    const t12 = terms.querySelector('#id-tt-12');
    if (t48) t48.textContent = text;
    if (t25) t25.textContent = text;
    if (t12) t12.textContent = text;
  };
  typeIn?.addEventListener('input', e => syncType(e.target.value));
  typeReset?.addEventListener('click', () => {
    if (!typeIn) return;
    typeIn.value = defaultSample;
    syncType(defaultSample);
  });

  // ── K COFFEE Product Stage: Blendy-Style 5-Layer Wipe Slider + Detail Zoom & One-Shot Coffee/Tea/Pepper Animations ──
  const stage = document.getElementById('range');
  if (stage && stage.classList.contains('mana-stage')) {
    const CERT_DEFS = {
      rainforest: { img: 'assets/certs/rainforest.png', title: 'Rainforest Alliance', desc: 'Nông nghiệp bền vững vùng trồng' },
      halal:      { img: 'assets/certs/halal.png',      title: 'Halal (HCA)',         desc: 'Tiêu chuẩn Halal quốc tế' },
      brcgs:      { img: 'assets/certs/brcgs.png',      title: 'BRCGS Food Safety',   desc: 'An toàn thực phẩm toàn cầu' },
      fda:        { img: 'assets/certs/fda.png',        title: 'FDA',                 desc: 'Tiêu chuẩn xuất khẩu Hoa Kỳ' },
      iso14064:   { img: 'assets/certs/iso14064.png',   title: 'ISO 14064',           desc: 'Kiểm kê & kiểm soát khí nhà kính' },
      iso50001:   { img: 'assets/certs/iso50001.png',   title: 'ISO 50001',           desc: 'Hệ thống quản lý năng lượng' },
      sedex:      { img: 'assets/certs/sedex.png',      title: 'Sedex',               desc: 'Chuỗi cung ứng đạo đức & minh bạch' },
      klbd:       { img: 'assets/certs/klbd.png',       title: 'KLBD Kosher',         desc: 'Chứng nhận Kosher quốc tế' },
    };

    const FLOAT = {
      beanA:   'assets/packs/float/bean-front.webp',
      beanB:   'assets/packs/float/bean-angle.webp',
      cherry:  'assets/packs/float/cherry-ripe.webp',
      leaf:    'assets/packs/float/leaf-arabica.webp',
      husk:    'assets/packs/float/cascara-husk.webp',
      sachet:  'assets/packs/float/sachet-filter.webp',
      stick:   'assets/packs/float/stick-delight.webp',
      pepBlk:  'assets/packs/float/pepper-black.webp',
      pepWht:  'assets/packs/float/pepper-white.webp',
    };

    const SENSORY_MAP = {
      coffee: { anim: 'assets/packs/anim-coffee-pour.webp', still: 'assets/packs/anim-coffee-final.webp', alt: 'Rót ly cà phê đặc sản K COFFEE' },
      tea:    { anim: 'assets/packs/anim-tea-bag.webp',     still: 'assets/packs/anim-tea-final.webp',     alt: 'Ủ túi trà Cascara K COFFEE' },
      pepper: { anim: 'assets/packs/anim-pepper-drop.webp', still: 'assets/packs/anim-pepper-final.webp', alt: 'Hạt tiêu K PEPPER rơi xuống sàn' },
    };

    // 7 floating items per slide on 1440x900 design frame (5 sharp mid-size + 2 large blurred corners), matching Blendy composition
    const PRODUCTS = [
      {
        id: 'roast', detailImg: 'assets/packs/detail/blue.webp', num: '01', short: 'Rang xay', name: 'Rang xay / Hạt rang',
        sub: 'Blue Son La · Specialty & Horeca', watermark: 'RANG XAY', wmSize: 270, sensory: 'coffee',
        tagline: '100% hạt cà phê rang mộc từ vùng trồng bền vững, giữ trọn màu và vị nguyên bản.',
        imgs: [{ src: 'assets/packs/hq/RANG XAY - HAT/BSL-454.webp', alt: 'Cà phê rang xay Blue Son La' }],
        tno: 'required', tnoNote: '',
        certs: ['rainforest', 'halal', 'brcgs', 'fda', 'iso14064', 'iso50001'],
        pieces: [
          { src: FLOAT.beanA,  x: 335, y: 176, w: 96,  rot: -18, flip: false, corner: false },
          { src: FLOAT.cherry, x: 995, y: 210, w: 98,  rot: 12,  flip: false, corner: false },
          { src: FLOAT.leaf,   x: 256, y: 468, w: 122, rot: -26, flip: false, corner: false },
          { src: FLOAT.beanB,  x: 1188,y: 446, w: 102, rot: 22,  flip: false, corner: false },
          { src: FLOAT.cherry, x: 995, y: 586, w: 92,  rot: -14, flip: true,  corner: false },
          { src: FLOAT.cherry, x: -18, y: 586, w: 225, rot: 14,  flip: false, corner: true  },
          { src: FLOAT.beanB,  x: 1266,y: 34,  w: 195, rot: -22, flip: false, corner: true  },
        ],
      },
      {
        id: 'filter', detailImg: 'assets/packs/detail/phin-giay.webp', num: '02', short: 'Phin giấy', name: 'Phin giấy Filter',
        sub: 'K COFFEE Filter · Pha tiện lợi', watermark: 'PHIN GIẤY', wmSize: 256, sensory: 'coffee',
        tagline: 'Cà phê rang xay nguyên chất trong phin giấy, chuẩn hương vị phin Việt mỗi ngày.',
        imgs: [{ src: 'assets/packs/hq/PHIN GIAY/KC-FILTER-300.webp', alt: 'Hộp cà phê phin giấy K COFFEE Filter' }],
        tno: 'required', tnoNote: '',
        certs: ['rainforest', 'halal', 'brcgs', 'fda', 'iso14064', 'iso50001'],
        pieces: [
          { src: FLOAT.sachet, x: 320, y: 168, w: 118, rot: -14, flip: false, corner: false },
          { src: FLOAT.beanA,  x: 982, y: 214, w: 96,  rot: 18,  flip: false, corner: false },
          { src: FLOAT.beanB,  x: 282, y: 478, w: 104, rot: -12, flip: true,  corner: false },
          { src: FLOAT.leaf,   x: 1180,y: 438, w: 124, rot: 24,  flip: false, corner: false },
          { src: FLOAT.sachet, x: 968, y: 576, w: 112, rot: 12,  flip: false, corner: false },
          { src: FLOAT.beanA,  x: -16, y: 590, w: 220, rot: -16, flip: false, corner: true  },
          { src: FLOAT.sachet, x: 1262,y: 36,  w: 196, rot: 16,  flip: false, corner: true  },
        ],
      },
      {
        id: 'instant', detailImg: 'assets/packs/detail/hoa-tan.webp', num: '03', short: 'Hòa tan', name: 'Cà phê hoà tan',
        sub: 'Delight · Hòa tan & Sữa hòa tan', watermark: 'HÒA TAN', wmSize: 288, sensory: 'coffee',
        tagline: 'Đậm đà tiện lợi từ công nghệ nhà máy Phúc Sinh, đạt chuẩn an toàn xuất khẩu quốc tế.',
        imgs: [{ src: 'assets/packs/hq/HOA TAN/DELIGHT-612.webp', alt: 'Cà phê hòa tan Delight' }],
        tno: 'none',
        tnoNote: 'Dòng Cà phê Hòa tan & Cà phê Sữa hòa tan không thuộc phạm vi gắn tem 3 Không. Tem 3 Không chỉ áp dụng cho 4 dòng: Rang xay, Rang hạt, Filter và Horeca.',
        certs: ['brcgs', 'halal', 'sedex', 'fda', 'iso14064', 'iso50001'],
        pieces: [
          { src: FLOAT.beanB,  x: 342, y: 172, w: 98,  rot: -15, flip: false, corner: false },
          { src: FLOAT.stick,  x: 1004,y: 196, w: 72,  rot: 16,  flip: false, corner: false },
          { src: FLOAT.cherry, x: 274, y: 472, w: 102, rot: -8,  flip: false, corner: false },
          { src: FLOAT.beanA,  x: 1192,y: 448, w: 104, rot: 20,  flip: false, corner: false },
          { src: FLOAT.beanB,  x: 982, y: 588, w: 94,  rot: -24, flip: true,  corner: false },
          { src: FLOAT.beanA,  x: -14, y: 588, w: 224, rot: 12,  flip: false, corner: true  },
          { src: FLOAT.cherry, x: 1272,y: 34,  w: 195, rot: -14, flip: false, corner: true  },
        ],
      },
      {
        id: 'cascara', detailImg: 'assets/packs/detail/tra.webp', num: '04', short: 'Cascara', name: 'Trà Cascara',
        sub: 'Trà túi lọc vỏ quả cà phê cao cấp', watermark: 'CASCARA', wmSize: 276, sensory: 'tea',
        tagline: 'Chắt lọc từ lớp vỏ chín mọng của quả Arabica Sơn La, thanh nhẹ và giàu chất chống oxy hóa.',
        imgs: [{ src: 'assets/packs/3-hop-tra.webp', alt: 'Hộp trà Cascara Blue Son La' }],
        tno: 'none',
        tnoNote: 'Trà túi lọc vỏ quả cà phê Cascara không thuộc nhóm 4 dòng gắn tem 3 Không. Không gắn tem 3 Không lên hình ảnh hoặc bao bì dòng Trà Cascara.',
        certs: ['rainforest', 'brcgs', 'iso14064', 'iso50001', 'fda'],
        pieces: [
          { src: FLOAT.husk,   x: 336, y: 172, w: 108, rot: -16, flip: false, corner: false },
          { src: FLOAT.cherry, x: 992, y: 214, w: 102, rot: 14,  flip: false, corner: false },
          { src: FLOAT.leaf,   x: 262, y: 468, w: 126, rot: -22, flip: false, corner: false },
          { src: FLOAT.husk,   x: 1188,y: 444, w: 112, rot: 24,  flip: true,  corner: false },
          { src: FLOAT.cherry, x: 986, y: 584, w: 96,  rot: -12, flip: false, corner: false },
          { src: FLOAT.husk,   x: -18, y: 580, w: 232, rot: 18,  flip: false, corner: true  },
          { src: FLOAT.cherry, x: 1270,y: 34,  w: 196, rot: -10, flip: false, corner: true  },
        ],
      },
      {
        id: 'giftset', detailImg: 'assets/packs/detail/giftset.webp', num: '05', short: 'Hộp quà', name: 'Hộp quà tặng',
        sub: 'K COFFEE Gift Set · Đối tác & Doanh nghiệp', watermark: 'HỘP QUÀ', wmSize: 282, sensory: 'coffee',
        tagline: 'Tuyển chọn đặc sản nguyên chất trong hộp quà chỉn chu, giữ nguyên bản sắc thương hiệu.',
        imgs: [{ src: 'assets/packs/giftset.webp', alt: 'Bộ quà tặng K COFFEE Gift Set' }],
        tno: 'conditional',
        tnoNote: 'Chỉ gắn tem 3 Không khi hộp quà chứa dòng Rang xay, Rang hạt hoặc Phin giấy Filter. Không gắn chung cho set chứa Hòa tan, Cascara hay Phụ kiện.',
        certs: ['rainforest', 'halal', 'brcgs', 'fda', 'iso14064', 'iso50001'],
        pieces: [
          { src: FLOAT.beanA,  x: 330, y: 168, w: 96,  rot: -12, flip: false, corner: false },
          { src: FLOAT.beanB,  x: 1012,y: 214, w: 94,  rot: 18,  flip: true,  corner: false },
          { src: FLOAT.cherry, x: 262, y: 478, w: 98,  rot: -14, flip: false, corner: false },
          { src: FLOAT.leaf,   x: 1192,y: 444, w: 120, rot: 18,  flip: false, corner: false },
          { src: FLOAT.beanB,  x: 992, y: 590, w: 94,  rot: 24,  flip: false, corner: false },
          { src: FLOAT.beanB,  x: -16, y: 588, w: 222, rot: -18, flip: false, corner: true  },
          { src: FLOAT.cherry, x: 1272,y: 34,  w: 192, rot: 12,  flip: false, corner: true  },
        ],
      },
      {
        id: 'pepper', detailImg: 'assets/packs/detail/tieu.webp', num: '06', short: 'K PEPPER', name: 'Tiêu K PEPPER',
        sub: 'Tiêu Trắng & Tiêu Đen nguyên hạt', watermark: 'K PEPPER', wmSize: 268, sensory: 'pepper',
        tagline: 'Hồ tiêu đặc sản xuất khẩu Phúc Sinh với hệ thống chứng nhận an toàn thực phẩm & Kosher/Halal.',
        imgs: [
          { src: 'assets/packs/hq/TIEU/TIEU-TRANG-125.webp', alt: 'Hũ tiêu trắng K PEPPER' },
          { src: 'assets/packs/hq/TIEU/TIEU-DEN-125.webp', alt: 'Hũ tiêu đen K PEPPER' },
        ],
        tno: 'none',
        tnoNote: 'Ngành hàng gia vị hồ tiêu K PEPPER sử dụng hệ chứng nhận riêng, không áp dụng tem Cam kết 3 Không của cà phê rang xay/filter.',
        certs: ['brcgs', 'halal', 'klbd', 'iso14064', 'iso50001'],
        pieces: [
          { src: FLOAT.pepBlk, x: 356, y: 182, w: 82,  rot: 0,   flip: false, corner: false },
          { src: FLOAT.pepWht, x: 984, y: 222, w: 78,  rot: 18,  flip: false, corner: false },
          { src: FLOAT.leaf,   x: 266, y: 466, w: 120, rot: -20, flip: false, corner: false },
          { src: FLOAT.pepBlk, x: 1196,y: 446, w: 86,  rot: -14, flip: false, corner: false },
          { src: FLOAT.pepWht, x: 976, y: 588, w: 76,  rot: 24,  flip: false, corner: false },
          { src: FLOAT.pepBlk, x: -12, y: 590, w: 205, rot: 8,   flip: false, corner: true  },
          { src: FLOAT.pepWht, x: 1276,y: 38,  w: 182, rot: -12, flip: false, corner: true  },
        ],
      },
    ];

    let curIdx = 0;
    let detailOpen = false;
    let motionPaused = false;
    let sensoryPlaySeq = 0;

    const elSlidesWrap = stage.querySelector('[data-k-slides]');
    const elTagline = stage.querySelector('[data-mana-tagline]');
    const elAnchorNum = stage.querySelector('[data-mana-anchor-num]');
    const elAnchorName = stage.querySelector('[data-mana-anchor-name]');
    const elDockTabs = stage.querySelector('[data-mana-dock-tabs]');
    const elTnoTitle = stage.querySelector('[data-mana-tno-title]');
    const elTnoBody = stage.querySelector('[data-mana-tno-body]');
    const elCertTitle = stage.querySelector('[data-mana-cert-title]');
    const elCertBody = stage.querySelector('[data-mana-cert-body]');
    const elDetailPanel = stage.querySelector('[data-mana-detail-panel]');
    const elSensoryStage = stage.querySelector('[data-sensory-stage]');
    const elSensoryImg = stage.querySelector('[data-sensory-img]');
    const elDetailImg = stage.querySelector('[data-detail-img]');
    const elDetailVisuals = stage.querySelector('[data-detail-visuals]');
    const btnEnterDetail = stage.querySelector('[data-mana-enter-detail]');
    const btnExitDetail = stage.querySelector('[data-mana-exit-detail]');
    const btnPause = stage.querySelector('[data-mana-pause]');

    // Update --k-u scaling unit from 1440x900 design frame (Blendy scaling formula)
    let frameW = 1440;
    function updateScaleUnit() {
      const vw = window.innerWidth || 1440;
      const vh = window.innerHeight || 900;
      const isMobile = vw <= 820 || vh > vw;
      const u = isMobile
        ? Math.min(vw / 640, Math.max(260, vh - 200) / 620)
        : Math.min(vw / 1440, vh / 900);
      frameW = 1440 * u;
      stage.style.setProperty('--k-u', u.toFixed(5) + 'px');
    }
    updateScaleUnit();

    function buildWordMarkup(text) {
      const words = String(text || '').trim().split(/\s+/);
      const chars = words.reduce((n, w) => n + [...w].length, 0);
      let ci = 0;
      const inner = document.createElement('span');
      inner.className = 'mana-wm-inner';
      for (const word of words) {
        const wSpan = document.createElement('span');
        wSpan.className = 'mana-wm-word';
        for (const ch of [...word]) {
          const gSpan = document.createElement('span');
          gSpan.className = 'mana-wm-glyph';
          gSpan.textContent = ch;
          const beat = chars > 1 ? (ci / (chars - 1)) * 0.55 : 0;
          gSpan.style.setProperty('--wm-beat', beat.toFixed(3));
          wSpan.appendChild(gSpan);
          ci++;
        }
        inner.appendChild(wSpan);
      }
      return inner;
    }

    // Build all 6 stacked slides with 5 depth layers: word, shadow, pack, float, corner
    const slideNodes = PRODUCTS.map((prod, sIndex) => {
      const sec = document.createElement('div');
      sec.className = 'k-prod-slide' + (sIndex === 0 ? ' is-current' : '');
      sec.dataset.slideSku = prod.id;
      if (sIndex !== 0) sec.hidden = true;

      const frame = document.createElement('div');
      frame.className = 'k-slide-frame';

      // 1. Word layer
      const lWord = document.createElement('div');
      lWord.className = 'k-slide-layer k-layer-word';
      const wm = document.createElement('div');
      wm.className = 'k-slide-word';
      wm.style.setProperty('--wm-fs', prod.wmSize);
      wm.setAttribute('aria-hidden', 'true');
      wm.appendChild(buildWordMarkup(prod.watermark));
      lWord.appendChild(wm);

      // 2. Floor Shadows layer (4 soft ellipses matching Blendy section 5.2)
      const lShadow = document.createElement('div');
      lShadow.className = 'k-slide-layer k-layer-shadow';
      lShadow.setAttribute('aria-hidden', 'true');
      lShadow.innerHTML =
        '<span class="k-floor-sh k-sh-left"></span>' +
        '<span class="k-floor-sh k-sh-pack"></span>' +
        '<span class="k-floor-sh k-sh-right"></span>' +
        '<span class="k-floor-sh k-sh-low"></span>';

      // 3. Packshot layer (clickable to zoom into bottom-left Detail Mode)
      const lPack = document.createElement('div');
      lPack.className = 'k-slide-layer k-layer-pack';
      const rig = document.createElement('div');
      rig.className = 'k-pack-rig' + (prod.imgs.length > 1 ? ' is-pair' : '');
      rig.dataset.manaRig = '';
      rig.setAttribute('role', 'button');
      rig.tabIndex = 0;
      rig.setAttribute('aria-label', 'Xem chi tiết ' + prod.name + ': Cam kết 3 Không và Chứng nhận');
      for (const item of prod.imgs) {
        const img = document.createElement('img');
        img.src = item.src;
        img.alt = item.alt;
        img.draggable = false;
        rig.appendChild(img);
      }
      rig.addEventListener('keydown', e => {
        if ((e.key === 'Enter' || e.key === ' ') && !detailOpen) {
          e.preventDefault();
          setDetailMode(true);
        }
      });
      lPack.appendChild(rig);

      // 4 & 5. Floating pieces layer + Blurred corner foreground layer
      const lFloat = document.createElement('div');
      lFloat.className = 'k-slide-layer k-layer-float';
      lFloat.setAttribute('aria-hidden', 'true');

      const lCorner = document.createElement('div');
      lCorner.className = 'k-slide-layer k-layer-corner';
      lCorner.setAttribute('aria-hidden', 'true');

      prod.pieces.forEach((pc, pIdx) => {
        const outer = document.createElement('div');
        outer.className = 'k-piece' + (pc.corner ? ' is-corner' : '') + (pc.flip ? ' is-flip' : '');
        outer.style.setProperty('--px', pc.x);
        outer.style.setProperty('--py', pc.y);
        outer.style.setProperty('--pw', pc.w);

        const inner = document.createElement('div');
        inner.className = 'k-piece-bob';
        // Deterministic organic bob timing (3.3s..4.9s, staggered negative delay)
        const dur = (3.3 + ((sIndex * 7 + pIdx * 11) % 17) * 0.1).toFixed(2) + 's';
        const del = (-(((sIndex * 5 + pIdx * 9) % 38) * 0.1)).toFixed(2) + 's';
        inner.style.setProperty('--bob-dur', dur);
        inner.style.setProperty('--bob-delay', del);
        inner.style.setProperty('--base-rot', pc.rot + 'deg');

        const im = document.createElement('img');
        im.src = pc.src;
        im.alt = '';
        im.draggable = false;
        inner.appendChild(im);
        outer.appendChild(inner);
        (pc.corner ? lCorner : lFloat).appendChild(outer);
      });

      frame.append(lWord, lShadow, lPack, lFloat, lCorner);
      sec.appendChild(frame);
      elSlidesWrap.appendChild(sec);
      return {
        root: sec,
        rig,
        layers: [
          { el: lWord,   factor: 0.40 },
          { el: lShadow, factor: 0.30 },
          { el: lPack,   factor: 0.15 },
          { el: lFloat,  factor: 0.55 },
          { el: lCorner, factor: 0.75 },
        ],
      };
    });

    // Exact 16-point measured panel wipe coverage curve from Blendy reference (Section 7)
    const WIPE_T = [0, 0.031, 0.134, 0.206, 0.278, 0.34, 0.412, 0.485, 0.546, 0.583, 0.62, 0.69, 0.79, 0.85, 0.93, 1];
    const WIPE_C = [0, 0.006, 0.012, 0.023, 0.047, 0.07, 0.105, 0.158, 0.246, 0.55,  0.825, 0.9,  0.94, 0.956, 0.975, 1];
    function sampleCoverage(t) {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      for (let i = 0; i < WIPE_T.length - 1; i++) {
        if (t <= WIPE_T[i + 1]) {
          const k = (t - WIPE_T[i]) / (WIPE_T[i + 1] - WIPE_T[i]);
          const s = k * k * (3 - 2 * k);
          return WIPE_C[i] + (WIPE_C[i + 1] - WIPE_C[i]) * s;
        }
      }
      return 1;
    }

    let wipeRaf = 0;
    let activeWipe = null;

    function resetSlideStyles(node) {
      node.root.style.clipPath = '';
      node.root.style.zIndex = '';
      for (const l of node.layers) l.el.style.transform = '';
    }

    function finishActiveWipe() {
      if (wipeRaf) {
        cancelAnimationFrame(wipeRaf);
        wipeRaf = 0;
      }
      if (!activeWipe) return;
      const { fromIdx, toIdx } = activeWipe;
      activeWipe = null;
      slideNodes.forEach((n, i) => {
        resetSlideStyles(n);
        const isCur = i === toIdx;
        n.root.classList.toggle('is-current', isCur);
        n.root.classList.remove('is-incoming', 'is-outgoing');
        n.root.hidden = !isCur;
      });
    }

    function runPanelWipe(fromIdx, toIdx, dir) {
      finishActiveWipe();
      const A = slideNodes[fromIdx];
      const B = slideNodes[toIdx];
      if (!A || !B || fromIdx === toIdx) return;

      B.root.hidden = false;
      A.root.hidden = false;
      A.root.classList.add('is-outgoing');
      B.root.classList.add('is-incoming');
      B.root.classList.add('is-current');
      A.root.classList.remove('is-current');
      A.root.style.zIndex = '2';
      B.root.style.zIndex = '1';

      const startAt = performance.now();
      const DUR_A = 970; // 970ms panel wipe
      activeWipe = { fromIdx, toIdx };

      const step = now => {
        const t = (now - startAt) / DUR_A;
        const tClamped = Math.min(1, Math.max(0, t));
        const c = sampleCoverage(tClamped);
        const q = Math.min(1, Math.max(0, (t - 0.5) / 0.42));
        const k = 1 - (1 - q) * (1 - q); // easeOutQuad

        // Outgoing Slide A clip sweep + horizontal drift
        if (dir >= 0) {
          A.root.style.clipPath = `inset(0 ${(c * 100).toFixed(2)}% 0 0)`;
        } else {
          A.root.style.clipPath = `inset(0 0 0 ${(c * 100).toFixed(2)}%)`;
        }
        const driftA = -dir * c * 0.14 * frameW;
        for (const l of A.layers) {
          l.el.style.transform = `translate3d(${driftA.toFixed(1)}px, 0, 0)`;
        }

        // Incoming Slide B multi-layer parallax settle
        for (const l of B.layers) {
          const offsetB = dir * (1 - k) * l.factor * frameW;
          l.el.style.transform = `translate3d(${offsetB.toFixed(1)}px, 0, 0)`;
        }

        if (tClamped < 1 || q < 1) {
          wipeRaf = requestAnimationFrame(step);
        } else {
          wipeRaf = 0;
          finishActiveWipe();
        }
      };
      wipeRaf = requestAnimationFrame(step);
    }

    function playSensoryFor(prod) {
      if (!elSensoryImg) return;
      const info = SENSORY_MAP[prod.sensory] || SENSORY_MAP.coffee;
      elSensoryImg.alt = info.alt;
      if (elSensoryStage) elSensoryStage.dataset.sensoryKind = prod.sensory;
      if (!detailOpen) return;
      if (reduce.matches || motionPaused) {
        elSensoryImg.src = info.still;
      } else {
        // Fresh query token restarts one-shot Animated WebP (loop=1) cleanly from frame 0 and holds final frame!
        sensoryPlaySeq += 1;
        elSensoryImg.src = info.anim + '?v=opt1&play=' + sensoryPlaySeq;
      }
    }

    function setDetailMode(open) {
      const next = !!open;
      if (next === detailOpen) return;
      finishActiveWipe();
      detailOpen = next;
      if (btnExitDetail) btnExitDetail.hidden = !detailOpen;
      stage.classList.toggle('is-detail-mode', detailOpen);
      requestAnimationFrame(() => moveDockPill(activePill, dockBtns[curIdx], true));
      if (detailOpen) {
        playSensoryFor(PRODUCTS[curIdx]);
        elDetailPanel?.focus({ preventScroll: true });
      } else {
        slideNodes[curIdx]?.rig?.focus({ preventScroll: true });
      }
      window.dispatchEvent(new CustomEvent('kcoffee:set-detail', { detail: { open: detailOpen, index: curIdx } }));
    }

    const hoverPill = document.createElement('span');
    hoverPill.className = 'mana-dock-pill mana-dock-hover-pill';
    hoverPill.setAttribute('aria-hidden', 'true');
    const activePill = document.createElement('span');
    activePill.className = 'mana-dock-pill mana-dock-active-pill';
    activePill.setAttribute('aria-hidden', 'true');
    elDockTabs.append(hoverPill, activePill);

    let hoverVisible = false;
    function moveDockPill(pill, btn, instant = false) {
      if (!pill || !btn) return;
      if (instant) pill.classList.add('is-instant');
      pill.style.width = btn.offsetWidth + 'px';
      pill.style.height = btn.offsetHeight + 'px';
      pill.style.transform = `translate3d(${btn.offsetLeft}px, ${btn.offsetTop}px, 0)`;
      if (instant) {
        void pill.offsetWidth;
        pill.classList.remove('is-instant');
      }
    }

    const dockBtns = PRODUCTS.map((prod, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mana-dock-tab' + (i === 0 ? ' is-active' : '');
      b.textContent = prod.short;
      b.addEventListener('click', () => {
        if (i === curIdx) return;
        selectProduct(i, i > curIdx ? 1 : -1);
      });
      b.addEventListener('pointerenter', () => {
        moveDockPill(hoverPill, b, !hoverVisible);
        hoverVisible = true;
        hoverPill.classList.add('is-visible');
      });
      b.addEventListener('focus', () => {
        moveDockPill(hoverPill, b, !hoverVisible);
        hoverVisible = true;
        hoverPill.classList.add('is-visible');
      });
      elDockTabs.append(b);
      return b;
    });
    elDockTabs.addEventListener('pointerleave', () => {
      hoverVisible = false;
      hoverPill.classList.remove('is-visible');
    });
    elDockTabs.addEventListener('focusout', e => {
      if (!elDockTabs.contains(e.relatedTarget)) {
        hoverVisible = false;
        hoverPill.classList.remove('is-visible');
      }
    });

    window.addEventListener('resize', () => {
      updateScaleUnit();
      moveDockPill(activePill, dockBtns[curIdx], true);
    }, { passive: true });
    document.fonts?.ready?.then(() => moveDockPill(activePill, dockBtns[curIdx], true));
    requestAnimationFrame(() => moveDockPill(activePill, dockBtns[curIdx], true));

    // WCAG 2.2.2 Pause / Play toggle for continuous floating bob & sensory animations
    btnPause?.addEventListener('click', () => {
      motionPaused = !motionPaused;
      stage.classList.toggle('is-motion-paused', motionPaused);
      btnPause.textContent = motionPaused ? '▶' : '❚❚';
      btnPause.setAttribute('aria-label', motionPaused ? 'Tiếp tục chuyển động' : 'Tạm dừng chuyển động');
      if (detailOpen) playSensoryFor(PRODUCTS[curIdx]);
    });

    function buildTnoHtml(prod) {
      if (prod.tno === 'required') {
        return `
          <div class="mana-tno-icons">
            <div class="mana-tno-icon-card" data-tno-step="0"><img src="assets/3ko/no-color.png" alt="Không màu hoá học" draggable="false"></div>
            <div class="mana-tno-icon-card" data-tno-step="1"><img src="assets/3ko/no-scent.png" alt="Không mùi gây hại" draggable="false"></div>
            <div class="mana-tno-icon-card" data-tno-step="2"><img src="assets/3ko/no-filler.png" alt="Không độn bắp, đậu nành" draggable="false"></div>
          </div>
          <div class="mana-tno-pillars">
            <div class="mana-tno-pillar" data-tno-step="3"><span>01</span><strong>KHÔNG MÀU HOÁ HỌC</strong><p>Giữ nguyên màu rang mộc tự nhiên của hạt cà phê.</p></div>
            <div class="mana-tno-pillar" data-tno-step="4"><span>02</span><strong>KHÔNG MÙI GÂY HẠI</strong><p>Hương thơm thuần khiết từ vùng trồng, không tẩm hương liệu.</p></div>
            <div class="mana-tno-pillar" data-tno-step="5"><span>03</span><strong>KHÔNG ĐỘN BẮP, ĐẬU NÀNH</strong><p>100% cà phê nguyên chất, truy xuất rõ nguồn gốc.</p></div>
          </div>
        `;
      }
      if (prod.tno === 'conditional') {
        return `
          <div class="mana-tno-icons" style="opacity:.78">
            <div class="mana-tno-icon-card" data-tno-step="0"><img src="assets/3ko/no-color.png" alt="Không màu hoá học" draggable="false"></div>
            <div class="mana-tno-icon-card" data-tno-step="1"><img src="assets/3ko/no-scent.png" alt="Không mùi gây hại" draggable="false"></div>
            <div class="mana-tno-icon-card" data-tno-step="2"><img src="assets/3ko/no-filler.png" alt="Không độn bắp, đậu nành" draggable="false"></div>
          </div>
          <div class="mana-tno-exempt" data-tno-step="3">
            <span class="mana-tno-exempt-tag">ÁP DỤNG THEO SKU BÊN TRONG</span>
            <h3>Chỉ gắn khi hộp chứa dòng Rang xay / Filter</h3>
            <p>${prod.tnoNote}</p>
          </div>
        `;
      }
      return `
        <div class="mana-tno-exempt" data-tno-step="0">
          <span class="mana-tno-exempt-tag">QUY CHUẨN PHẠM VI</span>
          <h3>Không gắn tem 3 Không cho dòng ${prod.name}</h3>
          <p>${prod.tnoNote}</p>
        </div>
      `;
    }

    function buildCertHtml(prod) {
      const items = prod.certs.map((key, idx) => {
        const c = CERT_DEFS[key];
        if (!c) return '';
        return `
          <div class="mana-cert-item" data-cert-step="${idx}">
            <div class="mana-cert-emblem"><img src="${c.img}" alt="${c.title}" draggable="false"></div>
            <strong>${c.title}</strong>
            <span>${c.desc}</span>
          </div>
        `;
      }).join('');
      return `<div class="mana-cert-grid">${items}</div>`;
    }

    function selectProduct(nextIdx, dir = 1, animateSwap = true, fromScroll = false) {
      const prevIdx = curIdx;
      curIdx = (nextIdx + PRODUCTS.length) % PRODUCTS.length;
      const prod = PRODUCTS[curIdx];
      stage.dataset.sku = prod.id;

      if (elTagline) elTagline.textContent = prod.tagline;
      if (elDetailImg && prod.detailImg) {
        elDetailImg.src = prod.detailImg;
        elDetailImg.alt = prod.name;
        if (detailOpen && !reduce.matches && typeof elDetailImg.animate === 'function') {
          elDetailImg.animate(
            [
              { opacity: 0, transform: 'translate3d(-14px, 10px, 0) scale(.97)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }
            ],
            { duration: 460, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both' }
          );
        }
      }
      if (elDetailVisuals) elDetailVisuals.dataset.detailSku = prod.id;
      if (elAnchorNum) elAnchorNum.textContent = `${prod.num} / 06 · ${prod.short}`;
      if (elAnchorName) elAnchorName.textContent = prod.sub;

      if (animateSwap && prevIdx !== curIdx && !detailOpen && !reduce.matches && !motionPaused) {
        runPanelWipe(prevIdx, curIdx, dir);
      } else {
        finishActiveWipe();
        slideNodes.forEach((n, i) => {
          const isCur = i === curIdx;
          n.root.classList.toggle('is-current', isCur);
          n.root.hidden = !isCur;
          if (isCur && detailOpen && !reduce.matches && typeof n.root.animate === 'function') {
            n.root.animate([{ opacity: .55 }, { opacity: 1 }], { duration: 480, easing: 'ease-out', fill: 'both' });
          }
        });
      }

      elTnoTitle.textContent = prod.tno === 'required' ? 'Cam kết 3 Không' : prod.tno === 'conditional' ? 'Phạm vi theo SKU' : 'Quy chuẩn phạm vi';
      elTnoBody.innerHTML = buildTnoHtml(prod);
      elCertTitle.textContent = `Chứng nhận · ${prod.short}`;
      elCertBody.innerHTML = buildCertHtml(prod);
      if (detailOpen && !reduce.matches) {
        [elTnoBody, elCertBody, elSensoryImg].forEach(node => {
          if (node && typeof node.animate === 'function') {
            node.animate(
              [
                { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
                { opacity: 1, transform: 'translate3d(0, 0, 0)' }
              ],
              { duration: 440, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both' }
            );
          }
        });
      }

      dockBtns.forEach((b, i) => {
        const active = i === curIdx;
        b.classList.toggle('is-active', active);
        if (active) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
      });
      moveDockPill(activePill, dockBtns[curIdx], !animateSwap);

      if (detailOpen) playSensoryFor(prod);

      if (!fromScroll) {
        window.dispatchEvent(new CustomEvent('kcoffee:sync-sku-scroll', { detail: { index: curIdx } }));
      }
      window.dispatchEvent(new CustomEvent('kcoffee:refresh-range'));
    }

    for (const btn of stage.querySelectorAll('[data-mana-prev]')) {
      btn.addEventListener('click', () => selectProduct(curIdx - 1, -1));
    }
    for (const btn of stage.querySelectorAll('[data-mana-next]')) {
      btn.addEventListener('click', () => selectProduct(curIdx + 1, 1));
    }
    btnEnterDetail?.addEventListener('click', () => setDetailMode(true));
    btnExitDetail?.addEventListener('click', () => setDetailMode(false));

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !document.querySelector('#commerce-tools[open]') && detailOpen) {
        setDetailMode(false);
        return;
      }
      if (stage.classList.contains('is-active') && !e.target.matches('input, textarea')) {
        if (e.key === 'ArrowRight') selectProduct(curIdx + 1, 1);
        else if (e.key === 'ArrowLeft') selectProduct(curIdx - 1, -1);
      }
    });

    window.addEventListener('kcoffee:select-sku', e => {
      const idx = Number(e.detail?.index);
      if (Number.isFinite(idx) && idx !== curIdx) {
        selectProduct(idx, Number(e.detail?.dir ?? 1), true, !!e.detail?.fromScroll);
      }
    });
    window.addEventListener('kcoffee:detail-state', e => {
      detailOpen = !!e.detail?.open;
      stage.classList.toggle('is-detail-mode', detailOpen);
      if (btnExitDetail) btnExitDetail.hidden = !detailOpen;
    });

    const PHASE_TARGETS = [0.00, 0.04, 0.80];
    for (const dot of stage.querySelectorAll('[data-mana-phase]')) {
      dot.addEventListener('click', () => {
        const idx = Number(dot.dataset.manaPhase || 0);
        if (idx === 0) setDetailMode(false);
        else {
          if (!detailOpen) setDetailMode(true);
          window.dispatchEvent(new CustomEvent('kcoffee:jump-pprog', { detail: { progress: PHASE_TARGETS[idx] ?? 0.04 } }));
        }
      });
    }

    // Swipe / drag (> 45px horizontal per Blendy spec) + click packshot to zoom into Detail Mode
    let pDown = false;
    let pStartX = 0;
    let pStartY = 0;
    let pOnRig = false;

    stage.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button, a')) return;
      pDown = true;
      pStartX = e.clientX;
      pStartY = e.clientY;
      pOnRig = !!e.target.closest('[data-mana-rig]');
      stage.classList.add('is-dragging');
    });

    window.addEventListener('pointerup', e => {
      if (!pDown) return;
      pDown = false;
      stage.classList.remove('is-dragging');
      const dx = e.clientX - pStartX;
      const dy = e.clientY - pStartY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) selectProduct(curIdx + 1, 1);
        else selectProduct(curIdx - 1, -1);
      } else if (pOnRig && Math.hypot(dx, dy) < 10 && !detailOpen) {
        setDetailMode(true);
      }
      pOnRig = false;
    });

    selectProduct(0, 1, false);

    // Pre-decode packshots, floating cutouts, 3 KO icons, certs & static sensory stills on idle
    const warmManaAssets = () => {
      const urls = new Set([
        'assets/3ko/no-color.png',
        'assets/3ko/no-scent.png',
        'assets/3ko/no-filler.png',
        ...Object.values(FLOAT),
        SENSORY_MAP.coffee.still,
        SENSORY_MAP.tea.still,
        SENSORY_MAP.pepper.still,
      ]);
      for (const c of Object.values(CERT_DEFS)) urls.add(c.img);
      for (const p of PRODUCTS) { p.imgs.forEach(i => urls.add(i.src)); if (p.detailImg) urls.add(p.detailImg); }
      for (const u of urls) {
        const im = new Image();
        im.decoding = 'async';
        im.src = u;
        im.decode?.().catch(() => {});
      }
    };
    if ('requestIdleCallback' in window) requestIdleCallback(warmManaAssets, { timeout: 1500 });
    else setTimeout(warmManaAssets, 400);
  }

  // Creative vertical tail roll-up hover links
  for (const link of document.querySelectorAll('.cr-roll')) {
    const label = document.createElement('span');
    label.textContent = label.dataset.label = link.textContent;
    label.setAttribute('aria-hidden', 'true');
    const clip = document.createElement('span');
    clip.className = 'cr-roller';
    clip.append(label);
    link.setAttribute('aria-label', link.textContent);
    link.replaceChildren(clip);
  }

  // Creative tail reveal animations (ported from Creative/motion.js: letters, fade, line)
  const crReveals = [...document.querySelectorAll('[data-cr-reveal]')];
  if (crReveals.length && !reduce.matches) {
    const crSeg = typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('vi', { granularity: 'grapheme' }) : null;
    const crSeen = new WeakSet();
    const crPlay = (el, keyframes, duration, delay = 0, easing = 'cubic-bezier(.55,.45,.16,1)') =>
      el.animate(keyframes, { duration, delay, easing, fill: 'backwards' });

    function crRevealLetters(el, delay) {
      const original = [...el.childNodes];
      const frag = document.createDocumentFragment();
      const letters = [];
      for (const word of el.textContent.split(/(\s+)/u)) {
        if (!word.trim()) { frag.append(word); continue; }
        const wrap = document.createElement('span');
        wrap.style.whiteSpace = 'nowrap';
        const glyphs = crSeg ? Array.from(crSeg.segment(word), p => p.segment) : [...word.normalize()];
        for (const g of glyphs) {
          const span = document.createElement('span');
          span.style.display = 'inline-block';
          span.textContent = g;
          wrap.append(span);
          letters.push(span);
        }
        frag.append(wrap);
      }
      if (!letters.length) return;
      el.replaceChildren(frag);
      const stagger = Math.min(46, 600 / letters.length);
      const frames = [
        { opacity: 0, transform: 'translate3d(0, 14px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' }
      ];
      const anims = letters.map((l, i) => crPlay(l, frames, 640, delay + i * stagger));
      const restore = () => el.replaceChildren(...original);
      anims.at(-1).finished.then(restore, restore);
    }

    function runCrReveal(el) {
      const delay = Number(el.dataset.crDelay) || 0;
      const kind = el.dataset.crReveal;
      if (kind === 'letters' && !el.childElementCount) {
        crRevealLetters(el, delay);
      } else if (kind === 'fade') {
        crPlay(el, [{ opacity: 0, transform: 'translate3d(0, 12px, 0)' }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }], 740, delay);
      } else {
        crPlay(el, [{ opacity: 0, transform: 'translate3d(0, 18px, 0)' }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }], 720, delay);
      }
    }

    const crObs = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || crSeen.has(target)) continue;
        crSeen.add(target);
        crObs.unobserve(target);
        if (!target.matches(':focus-within')) runCrReveal(target);
      }
    }, { threshold: 0.15 });
    for (const el of crReveals) crObs.observe(el);
  }

  const commerce = document.getElementById('commerce-tools');
  if (commerce) {
    const ecPanels = new Map(
      Array.from(commerce.querySelectorAll('[data-ec-panel]'), panel => [panel.dataset.ecPanel, panel])
    );
    let ecReturnFocus;

    function openEc(key, trigger) {
      const panel = ecPanels.get(key);
      if (!panel) return;
      if (!commerce.open) ecReturnFocus = trigger;
      for (const entry of ecPanels.values()) entry.hidden = entry !== panel;

      commerce.removeAttribute('aria-label');
      commerce.setAttribute('aria-labelledby', panel.querySelector('h3').id);
      if (!commerce.open) commerce.showModal();
      commerce.scrollTop = 0;
      panel.querySelector('[data-ec-close]').focus({preventScroll: true});
      if (key === 'shopee') requestAnimationFrame(() => syncSpPills(true));
    }

    for (const trigger of document.querySelectorAll('[data-ec-open]')) {
      trigger.addEventListener('click', event => {
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openEc(trigger.dataset.ecOpen, trigger);
      });
    }
    for (const button of commerce.querySelectorAll('[data-ec-close]')) {
      button.addEventListener('click', () => commerce.close());
    }
    commerce.addEventListener('close', () => {
      ecReturnFocus?.focus({preventScroll: true});
      ecReturnFocus = null;
    });

    // Shopee 2024 -> 2025 -> 2026 Modular 4-Chapter Studio (Cropped Core Visuals + Concise Meaning Card + Sliding Pills)
    const SENSITIVE_GROUPS = [
      ["01", "Tâm sinh lý", "Bộ phận nhạy cảm, trầm cảm, tự kỷ, tuyệt vọng"],
      ["02", "Chính trị & Tiền ảo", "Biểu tình, chiến tranh, vũ khí, tiền kỹ thuật số"],
      ["03", "Mê tín dị đoan", "Bùa ngải, duyên âm, vong linh, bói toán, lên đồng"],
      ["04", "Từ ghép thô tục", "Tiểu tam (trà xanh), từ lóng phản cảm theo trend"],
      ["05", "Đạo đức & Bạo lực", "Phá thai, bạo lực học đường, bạo lực gia đình"],
      ["06", "Tệ nạn xã hội", "Ma túy, chất cấm, cá độ, cờ bạc"],
      ["07", "Chết chóc & Bệnh tật", "Tự sát, bia mộ, nghĩa trang"],
      ["08", "Kỳ thị & Xúc phạm", "Chủng tộc, vùng miền, hình thể, tôn giáo, giới tính"],
      ["09", "Hàng cấm & F&B", "Hàng giả/Rep, thuốc lá, kem trộn · Cấm từ “trị” bệnh"],
      ["10", "Claim “Hàng đầu”", "Cấm tuyên bố “Shopee là sàn TMĐT HÀNG ĐẦU”"],
      ["11", "Thiên tai & Gây quỹ", "Hạn hán, lũ lụt, động đất, kêu gọi quyên góp"]
    ];

    const SP_CHAPTERS = {
      foundation: [
        {
          id: "font", name: "Font chữ chuẩn", tag: "2024–26",
          views: [{
            label: "Font chuẩn", img: "assets/shopee/visuals/font-spec.jpg", badge: "SHOPEE 2024 → 2026",
            title: "Hệ thống Font chữ",
            lead: "Tách rõ vai trò Tagline nổi bật và Body text dễ đọc.",
            kpis: ["Shopee Display", "Roboto", "UPPERCASE"],
            kvs: [
              ["Main Tagline", "Shopee Display Black · 71–77pt"],
              ["Sub Tagline", "Shopee Display Regular · 51–55pt"],
              ["Body / T&C", "Roboto Regular"],
              ["Logo & Icon", "Shopee Display"]
            ],
            rule: "Tuyệt đối không warp (bẻ cong) hoặc in nghiêng (italic) mọi tagline.", warn: true
          }]
        },
        {
          id: "currency", name: "Đơn vị tiền tệ (VND)", tag: "2024–26",
          views: [{
            label: "Tỉ lệ X & X/2", img: "assets/shopee/visuals/currency-vnd.jpg", badge: "TYPO TIỀN TỆ VND",
            title: "Đơn vị tiền tệ (VND)",
            lead: "Dùng thống nhất 1 chuẩn hiển thị GD Confirm trong toàn bộ visual.",
            kpis: ["Tỉ lệ X : X/2", "GD Confirm"],
            kvs: [
              ["1 đồng / 1 nghìn", "1Đ · 1.000Đ hoặc 1.000 Đồng"],
              ["Hàng triệu", "2 Triệu Đồng · 2,4 Triệu Đồng"],
              ["Hàng tỷ", "8,8 Tỷ Đồng"],
              ["Tỉ lệ chữ", "Số chính cao X · Đơn vị / 2 dòng cao X/2"]
            ],
            rule: "Cấm viết tắt kiểu 1K, 2.000K, 2 TR, 2,4 TR, 2,4 Triệu, 8,8 Tỷ.", warn: true
          }]
        },
        {
          id: "sensitive", name: "Nội dung nhạy cảm", tag: "MỚI 25–26", update: true,
          views: [{
            label: "11 nhóm cấm", board: "sensitive", badge: "MỚI TỪ 2025 → 2026",
            title: "11 nhóm nội dung cấm",
            lead: "Áp dụng cho mọi banner, hình sản phẩm, tagline và quảng cáo onsite.",
            kpis: ["11 Nhóm cấm", "Check trước duyệt"],
            kvs: [
              ["Lưu ý F&B", "Không dùng từ “trị” chữa bệnh"],
              ["Claim sàn", "Cấm “Shopee là sàn TMĐT HÀNG ĐẦU”"],
              ["Từ lóng trend", "Nội dung thô tục vẫn bị reject"],
              ["Áp dụng", "Banner · Shop Card · Tagline · Ads"]
            ],
            rule: "Vi phạm 1 trong 11 nhóm sẽ bị hệ thống Shopee từ chối duyệt ngay.", warn: true
          }]
        }
      ],
      homepage: [
        {
          id: "homeBanner", name: "Banner Card (Mall/FBS)", tag: "UPDATE 26", update: true,
          views: [
            {
              label: "2026 · Mall", img: "assets/shopee/visuals/banner-card-mall.jpg?v=2", badge: "UPDATE 2026 · MALL",
              title: "Banner Card · Shopee Mall",
              lead: "Chuẩn mới thay thế Home Banner 2024 — gồm 8 vùng cố định.",
              kpis: ["APP 531×792", "PC 1200×360", "<200KB"],
              kvs: [
                ["Vùng cấm trên", "No-design zone 531×92px"],
                ["Main / Sub", "Main ≤6 từ (35–60px) · Sub ≤8 từ"],
                ["Vùng KSP", "≤3 KSP (3–5 từ) · Cách đáy 72px"],
                ["Tag Mall (7)", "Cố định · Trắng chỉ dùng nền Đỏ"],
                ["Freeship & T&C", "Hệ thống tự chèn (không tự gắn)"]
              ],
              rule: "Cấm nền trắng, đen, rối & màu đối thủ (#0027CC, #2F0E7D, #1E71FF, #5F24AD).", warn: true
            },
            {
              label: "2026 · FBS", img: "assets/shopee/visuals/banner-card-fbs.jpg?v=2", badge: "UPDATE 2026 · FBS",
              title: "Banner Card · Fulfilled",
              lead: "Dành cho brand có gửi kho xử lý bởi Shopee (FBS).",
              kpis: ["APP 531×792", "PC 1200×360", "<200KB"],
              kvs: [
                ["Tag FBS (7)", "Mall | Xử lý bởi Shopee · Không dời"],
                ["Bản Tag Trắng", "Chỉ dùng khi nền banner màu Đỏ"],
                ["Main / Sub", "Main ≤6 từ · Sub ≤8 từ (highlight 60px)"],
                ["Vùng KSP", "531×100–130px · Cách đáy 72px"]
              ],
              rule: "Chọn đúng tag Mall (tự giao) hay FBS (kho Shopee) trước khi xuất file.", warn: false
            },
            {
              label: "Do & Don’t", img: "assets/shopee/visuals/banner-do-dont.jpg", badge: "SHOPEE DO & DON’T",
              title: "Chuẩn vị trí & Cỡ chữ",
              lead: "Giữ đúng tỉ lệ hình sản phẩm, tagline và 3 ô KSP theo template.",
              kpis: ["Đúng vị trí", "Đúng cỡ chữ"],
              kvs: [
                ["Cụm SKU / BA", "Không phóng to vượt vùng quy định"],
                ["Text & KSP", "Không thu nhỏ chữ để nhét thêm ý"],
                ["Trật tự khối", "Không đảo vị trí Text – KSP – SKU"]
              ],
              rule: "Nên: Bám sát lưới template gốc để tăng tỉ lệ duyệt ngay lần đầu.", warn: false
            },
            {
              label: "Lỗi cấm", img: "assets/shopee/visuals/banner-dont.jpg", badge: "5 LỖI BỊ REJECT",
              title: "5 lỗi phổ biến bị từ chối",
              lead: "Kiểm tra nhanh nền, vị trí tag và mật độ chữ/sản phẩm.",
              kpis: ["Nền sạch", "Không nhồi SKU"],
              kvs: [
                ["Màu nền", "Tránh quá sáng (trắng), quá tối (đen), rối"],
                ["Tag Mall / FBS", "Cấm tự thay đổi vị trí hoặc kích thước"],
                ["Mật độ", "Không nhồi quá nhiều chữ hoặc quá nhiều SKU"]
              ],
              rule: "Mỗi banner ưu tiên 1 thông điệp chính + cụm SKU gọn gàng.", warn: true
            },
            {
              label: "2024 gốc", img: "assets/shopee/visuals/home-banner-2024.jpg", badge: "SHOPEE 2024 GỐC",
              title: "Home Banner (Chuẩn 2024)",
              lead: "Layout bản 2024 trước khi chuyển sang Banner Card dọc 531×792.",
              kpis: ["APP 1200×640", "PC 1200×360", "<250KB"],
              kvs: [
                ["Tagline", "Shopee font · <8 từ · Cấm warp/italic"],
                ["Sản phẩm", "Tối đa 5 SP · CTA không bắt buộc"],
                ["Co-Brand >2 logo", "Không dùng voucher trong combo này"]
              ],
              rule: "Từ 2025–2026 đã nâng cấp sang Banner Card (<200KB) — chỉ dùng 2024 nếu booking cũ.", warn: false
            }
          ]
        },
        {
          id: "homePopup", name: "Home Popup", tag: "2024",
          views: [{
            label: "Home Popup", img: "assets/shopee/visuals/home-popup.jpg", badge: "SHOPEE 2024 · POPUP",
            title: "Homepage Popup",
            lead: "Popup nổi giữa màn hình khi mở App/PC — bắt buộc có CTA rõ.",
            kpis: ["580×720px", "PNG trong suốt", "<250KB"],
            kvs: [
              ["Nền ảnh", ".PNG nền trong suốt (bo góc gọn)"],
              ["Sản phẩm", "Tối đa 5 sản phẩm nổi lên cạnh trên"],
              ["Tagline", "Shopee font · Không warp/italic"],
              ["Nút CTA", "Bắt buộc (VD: MUA NGAY)"]
            ],
            rule: "Luôn để CTA nổi bật ở đáy khung popup để tối ưu tỉ lệ click.", warn: false
          }]
        },
        {
          id: "homeSkinny", name: "Home Skinny", tag: "2024",
          views: [{
            label: "Home Skinny", img: "assets/shopee/visuals/home-skinny.jpg", badge: "SHOPEE 2024 · SKINNY",
            title: "Home Skinny (3 mảnh)",
            lead: "Dùng cho D.Digit, Mid-Month & Payday — xuất rời 3 mảnh cố định.",
            kpis: ["3 mảnh rời", "<400KB", "Cấm Voucher"],
            kvs: [
              ["APP (3 mảnh)", "358×360 + 484×360 + 358×360px"],
              ["PC (3 mảnh)", "400×110 + 400×110 + 400×110px"],
              ["CTA", "Giữ đúng vị trí · Font Roboto"],
              ["Xuất file", "Nền trắng, cố định đúng kích thước"]
            ],
            rule: "Không đặt mã voucher trong Skinny; giữ nguyên màu CTA trên App.", warn: true
          }]
        },
        {
          id: "floatingIcon", name: "Floating Icon", tag: "2024",
          views: [{
            label: "Floating Icon", img: "assets/shopee/visuals/floating-icon.jpg", badge: "SHOPEE 2024 · FLOATING",
            title: "Floating Icon góc màn hình",
            lead: "Biểu tượng nổi nhỏ gọn — bắt buộc chừa vùng nút đóng X 96×96px.",
            kpis: ["360×360px", "PNG trong suốt", "<250KB"],
            kvs: [
              ["Vùng Tagline/CTA", "Khuyến nghị 312×64px (Shopee font)"],
              ["Nút đóng “X”", "96×96px cố định góc phải trên"],
              ["Màu nút “X”", "Tông dịu nhẹ, tránh chọi visual"]
            ],
            rule: "Không để chi tiết quan trọng lấn vào ô 96×96px góc phải trên.", warn: true
          }]
        },
        {
          id: "shopCard", name: "Shop / DD Mall Card", tag: "UPDATE 26", update: true,
          views: [
            {
              label: "2026 · Cấu trúc", img: "assets/shopee/visuals/dd-mall-card.jpg", badge: "UPDATE 2026 · SHOP CARD",
              title: "DD Shopee Mall Card",
              lead: "Thẻ nhận diện gian hàng chỉ gồm 1 sản phẩm chủ lực + 1 logo gọn.",
              kpis: ["APP 80×80", "PNG nền trắng", "<150KB"],
              kvs: [
                ["Vùng sản phẩm", "Nền trắng (#FFFFFF) / trong suốt"],
                ["Nội dung ảnh", "Chỉ 1 SKU chủ lực · Không text/promo"],
                ["Ảnh người mẫu", "Không được cắt mặt người mẫu"],
                ["Vùng Logo", "Nằm gọn hoàn toàn trong khung logo"]
              ],
              rule: "Bản 2026 đi kèm Tagline (Ads Text) tối đa 30 ký tự, không từ nhạy cảm.", warn: false
            },
            {
              label: "Do & Don’t", img: "assets/shopee/visuals/shop-card-dodont.jpg", badge: "SHOP CARD DO & DON’T",
              title: "Đúng / Sai trên Shop Card",
              lead: "So sánh trực quan cách đặt sản phẩm, người mẫu và logo brand.",
              kpis: ["Nền sạch #FFF", "Không khung promo"],
              kvs: [
                ["Ảnh sản phẩm", "Nên: 1 SKU sạch · Cấm: khung deal/chữ"],
                ["Người mẫu", "Nên: đủ mặt · Cấm: cắt ngang mặt"],
                ["Logo Brand", "Nên: gọn trong pill · Cấm: tràn viền"]
              ],
              rule: "Tuyệt đối không gắn khung khuyến mãi hay text lên vùng ảnh SKU.", warn: true
            },
            {
              label: "2026 · Tagline", img: "assets/shopee/visuals/dd-tagline.jpg", badge: "MỚI 2026 · 30 KÝ TỰ",
              title: "DD Mall Card Tagline",
              lead: "Dòng chữ mô tả ngắn hiển thị cùng thẻ Mall Card trên Shopee.",
              kpis: ["Tối đa 30 ký tự", "Không từ cấm"],
              kvs: [
                ["Độ dài", "Tối đa 30 ký tự (tính cả khoảng trắng)"],
                ["Kiểm duyệt", "Tuân thủ 11 nhóm Sensitive Content"]
              ],
              rule: "Viết cô đọng 1 lợi ích chính hoặc tên dòng sản phẩm chủ lực.", warn: false
            }
          ]
        },
        {
          id: "homeBotd", name: "Home BOTD", tag: "2024",
          views: [{
            label: "Home BOTD", img: "assets/shopee/visuals/home-botd.jpg", badge: "SHOPEE 2024 · BOTD",
            title: "Brand of the Day (Home)",
            lead: "Tôn vinh thương hiệu trong ngày trên cả khung dọc PC và ngang APP.",
            kpis: ["APP 1200×360", "PC 380×452", "<250KB"],
            kvs: [
              ["Campaign Icon", "Hệ thống tự gắn · Tránh thiết kế dính vào"],
              ["Tagline", "Shopee font · <8 từ · Không warp/italic"],
              ["Tag Mall / FBS", "Cố định · Trắng chỉ dùng nền Đỏ"],
              ["Sản phẩm & CTA", "Tối đa 5 SP · CTA không bắt buộc"]
            ],
            rule: "Logo brand đặt linh hoạt cạnh tag hoặc trên/dưới tagline.", warn: false
          }]
        }
      ],
      mall: [
        {
          id: "mallBanner", name: "Category / Mall Banner", tag: "UPDATE 26", update: true,
          views: [
            {
              label: "2026 · Mall Tag", img: "assets/shopee/visuals/mall-banner-mall.jpg", badge: "UPDATE 2026 · 1200×360",
              title: "Category / Mall Banner",
              lead: "Dùng chung APP & PC — hỗ trợ bản 1 Logo hoặc 3 Logos đồng bộ 2026.",
              kpis: ["1200×360px", "<200KB", "Không cần CTA"],
              kvs: [
                ["Main / Sub", "Main ≤6 từ (35–60px) · Sub ≤8 từ"],
                ["Vùng KSP", "≤3 KSP (3–5 từ) · Cách đáy 72px"],
                ["Tag Mall", "Cố định vị trí · Trắng chỉ trên nền Đỏ"],
                ["Màu nền", "Cấm trắng, đen & màu đối thủ"]
              ],
              rule: "Bản 2026 siết dung lượng xuống <200KB (thay vì 250KB ở bản 2024).", warn: false
            },
            {
              label: "2026 · FBS Tag", img: "assets/shopee/visuals/mall-banner-fbs.jpg", badge: "UPDATE 2026 · FBS",
              title: "Mall Banner · Fulfilled",
              lead: "Biến thể gắn tag Mall | Xử lý bởi Shopee cho hàng lưu kho Shopee.",
              kpis: ["1200×360px", "<200KB", "1 & 3 Logos"],
              kvs: [
                ["Tag FBS", "Giữ nguyên vị trí & kích thước"],
                ["Vùng KSP", "Tối đa 3 ô KSP · Cách mép dưới 72px"],
                ["CTA", "Không yêu cầu (Not required)"]
              ],
              rule: "Không tự co giãn tag FBS; chỉ chuyển sang tag trắng khi nền đỏ.", warn: false
            },
            {
              label: "2024 gốc", img: "assets/shopee/visuals/mall-banner-2024.jpg", badge: "SHOPEE 2024 GỐC",
              title: "Mall Banner (Chuẩn 2024)",
              lead: "Layout 2024 dùng voucher trực tiếp dưới tagline thay vì 3 ô KSP.",
              kpis: ["1200×360px", "<250KB", "Max 5 SP"],
              kvs: [
                ["Tagline", "Shopee font · <8 từ"],
                ["Co-Brand >2 logo", "Không dùng voucher trong combo này"]
              ],
              rule: "Ưu tiên dùng chuẩn 2026 có 3 ô KSP cách đáy 72px cho mọi campaign mới.", warn: false
            }
          ]
        },
        {
          id: "mallPopupSkinny", name: "Mall Popup & Skinny", tag: "2024",
          views: [
            {
              label: "Mall Skinny", img: "assets/shopee/visuals/mall-skinny.jpg", badge: "SHOPEE 2024 · SKINNY",
              title: "Shopee Mall Skinny",
              lead: "Dải banner mỏng nhấn mạnh khuyến mãi trong trang Shopee Mall.",
              kpis: ["APP 1200×360", "PC 1200×110", "<400KB"],
              kvs: [
                ["Logo & SP", "Logo tùy chọn · Tối đa 5 sản phẩm"],
                ["Tagline", "Shopee font, tập trung khuyến mãi"],
                ["CTA", "Giữ cố định đúng vị trí nút mũi tên"]
              ],
              rule: "Không chèn voucher vào Mall Skinny; giữ tagline gọn dễ đọc trên PC 110px.", warn: true
            },
            {
              label: "Mall Popup", img: "assets/shopee/visuals/mall-popup.jpg", badge: "SHOPEE 2024 · POPUP",
              title: "Shopee Mall Popup",
              lead: "Popup nổi trong khu vực Mall — cùng chuẩn kích thước Home Popup.",
              kpis: ["580×720px", "PNG trong suốt", "<250KB"],
              kvs: [
                ["Sản phẩm", "Tối đa 5 sản phẩm"],
                ["Tagline", "Shopee font · Cấm warp/italic"],
                ["CTA", "Bắt buộc có nút hành động (MUA NGAY)"]
              ],
              rule: "Xuất .PNG nền trong suốt để sản phẩm tràn nhẹ cạnh trên đẹp mắt.", warn: false
            }
          ]
        },
        {
          id: "mallBotw", name: "BOTW · BOTD · Arrival", tag: "2024",
          views: [
            {
              label: "BOTW 428×512", img: "assets/shopee/visuals/mall-botw.jpg", badge: "BRAND OF THE WEEK",
              title: "Brand of the Week (APP)",
              lead: "Thẻ dọc tôn vinh thương hiệu nổi bật trong tuần trên Shopee Mall.",
              kpis: ["APP 428×512", "<80KB", "Max 5 SP"],
              kvs: [
                ["Logo Brand", "Chiều cao tối đa 125px"],
                ["Tagline", "Shopee font · Không warp/italic"],
                ["Voucher", "Không dùng voucher trong combo này"]
              ],
              rule: "Dung lượng rất nhẹ (<80KB) — tối ưu nén ảnh gọn trước khi gửi.", warn: false
            },
            {
              label: "Mall BOTD", img: "assets/shopee/visuals/mall-botd.jpg", badge: "MALL BOTD · 1200×280",
              title: "Mall Brand of the Day",
              lead: "Banner ngang Mall có vùng nền trắng trên cho phép kéo cao sản phẩm.",
              kpis: ["1200×280px", "JPG <250KB", "3–5 SP"],
              kvs: [
                ["Tagline", "Shopee Xtra Bold size 55 · 5–8 từ"],
                ["Hiệu ứng SP", "Được kéo cao SP vượt lên nền trắng trên"],
                ["Voucher", "Không dùng voucher"]
              ],
              rule: "Logo đặt linh hoạt trên/dưới tagline; sản phẩm nổi khối tạo điểm nhấn.", warn: false
            },
            {
              label: "New Arrival", img: "assets/shopee/visuals/mall-arrival.jpg", badge: "NEW ARRIVAL",
              title: "Mall New Brand / Arrival",
              lead: "Banner giới thiệu thương hiệu hoặc sản phẩm mới ra mắt trên Mall.",
              kpis: ["APP 1200×290", "PC 1200×230", "JPG <250KB"],
              kvs: [
                ["Tagline", "Shopee Xtra Bold size 55 · 5–8 từ"],
                ["Sản phẩm", "3–5 SP · Được kéo cao lên nền trắng trên"],
                ["Voucher", "Không dùng voucher"]
              ],
              rule: "Tách riêng 2 kích thước APP (290px) và PC (230px) để không bị bóp chữ.", warn: false
            }
          ]
        }
      ],
      channels: [
        {
          id: "mktChannel", name: "MKT Channel", tag: "2024",
          views: [
            {
              label: "AR · EDM · Game", img: "assets/shopee/visuals/mkt-channel.jpg", badge: "SHOPEE 2024 · MKT",
              title: "AR Icon · EDM · In-Game",
              lead: "3 định dạng tiếp thị đa điểm chạm ngoài trang chủ Shopee.",
              kpis: ["AR 200×200", "EDM 600×180", "Game 700×210"],
              kvs: [
                ["AR Icon", "200×200px (phải nhìn rõ ở 50×50px)"],
                ["EDM Banner", "600×180px (300px ảnh + 300px text/CTA)"],
                ["Banner In-Game", "700×210px (resize từ PC Home/Mall)"]
              ],
              rule: "AR Icon chỉ giữ chữ cực to & ngắn vì hiển thị thực tế chỉ 50×50px.", warn: false
            },
            {
              label: "PN Banner", img: "assets/shopee/visuals/mkt-pn.jpg", badge: "PUSH NOTIFICATION",
              title: "Push Notification Banner",
              lead: "Ảnh đính kèm thông báo đẩy — nội dung chính phải nằm gọn vùng giữa.",
              kpis: ["800×400px", "Safe 400×400"],
              kvs: [
                ["Khung tổng", "800×400px (tỉ lệ 2:1)"],
                ["Content Zone", "Khung vuông 400×400px chính giữa"],
                ["2 mép ngoài", "Chỉ để nền/họa tiết trang trí"]
              ],
              rule: "Mọi chữ & ưu đãi chính đặt trọn trong vùng 400×400px để không bị crop.", warn: true
            }
          ]
        },
        {
          id: "landingPage", name: "Landing Page", tag: "2024",
          views: [
            {
              label: "Tổng thể", img: "assets/shopee/visuals/lp-overview.jpg", badge: "MICROSITE CAMPAIGN",
              title: "Cấu trúc Landing Page",
              lead: "Bố cục dọc chuẩn cho trang chiến dịch gồm Header, Icon, BST, Voucher.",
              kpis: ["Font Roboto", "PNG", "Module dọc"],
              kvs: [
                ["Font chuẩn", "Roboto Regular & Roboto Black"],
                ["Định dạng", "Xuất file .PNG sắc nét"],
                ["Thứ tự khối", "Header → Icons → Dedicated → Collection → Voucher"]
              ],
              rule: "Giữ màu chủ đạo xuyên suốt toàn trang microsite để đồng nhất nhận diện.", warn: false
            },
            {
              label: "Header & Icons", img: "assets/shopee/visuals/lp-header.jpg", badge: "LP · HEADER",
              title: "Top Banner & Icons",
              lead: "Phần mở đầu trang chiến dịch và cụm icon điều hướng nhanh.",
              kpis: ["Max height 680px", "Campaign trái trên"],
              kvs: [
                ["Top Banner", "Theo Home Banner · Cao tối đa 680px"],
                ["Campaign Icon", "Đặt góc trái trên theo template Shopee"],
                ["Icons", "Chữ cô đọng, nằm gọn trong khung chữ nhật"]
              ],
              rule: "Không làm Header cao quá 680px để người mua thấy ngay nội dung bên dưới.", warn: false
            },
            {
              label: "Collection", img: "assets/shopee/visuals/lp-collection.jpg", badge: "LP · COLLECTION",
              title: "Dedicated & Collection",
              lead: "Banner giới thiệu sản phẩm đinh và chia nhóm bộ sưu tập.",
              kpis: ["Max 2 SP / BST", "Nền trơn gọn"],
              kvs: [
                ["Dedicated Banner", "Khối đơn giản, ưu tiên nền trơn"],
                ["Collection Banner", "Trái tên BST · Phải sản phẩm (≤2 SP)"],
                ["Voucher", "Dùng đúng mẫu từ Home Banner"]
              ],
              rule: "Mỗi Collection Banner tối đa 2 sản phẩm để giữ không gian thoáng.", warn: false
            },
            {
              label: "Title & Voucher", img: "assets/shopee/visuals/lp-voucher.jpg", badge: "LP · SPACING",
              title: "Title · Voucher · CTA",
              lead: "Quy chuẩn khoảng thở và phân cấp giữa tiêu đề, mã giảm giá và nút bấm.",
              kpis: ["Trên ≥80px", "Dưới ≥60px"],
              kvs: [
                ["Main Title", "Khối đơn giản, màu trơn, dễ đổi màu theme"],
                ["Khoảng cách", "Cách trên tối thiểu 80px · Cách dưới 60px"],
                ["Voucher & CTA", "Hình khối rõ ràng, chữ dễ đọc trên mobile"]
              ],
              rule: "Đảm bảo khoảng thở 80px/60px giữa các section để trang không bị bí.", warn: false
            }
          ]
        },
        {
          id: "shopLogo", name: "Brand / Shop Logo", tag: "2024–26",
          views: [
            {
              label: "Safe Margin", img: "assets/shopee/visuals/shop-logo.jpg", badge: "SHOPEE 2024 → 2026",
              title: "Brand / Shop Logo",
              lead: "Logo gian hàng hiển thị trên trang chủ Mall — bắt buộc chừa lề đều 4 cạnh.",
              kpis: ["APP 480×360", "PC 640×360", "PNG <80KB"],
              kvs: [
                ["Safe Margin APP", "Chừa đều 40px cả 4 cạnh"],
                ["Safe Margin PC", "Chừa đều 50px cả 4 cạnh"],
                ["Nền chuẩn", "Nền trắng (chỉ đổi màu nếu logo trắng)"]
              ],
              rule: "Đặt logo cân giữa vùng nét đứt, không kéo sát mép khung.", warn: false
            },
            {
              label: "Lỗi cấm", img: "assets/shopee/visuals/shop-logo-dont.jpg", badge: "LOGO DON’TS",
              title: "3 lỗi Logo bị từ chối",
              lead: "Đảm bảo logo sắc nét, đúng tỉ lệ và đủ lớn trong khung an toàn.",
              kpis: ["Không nhỏ quá", "Không méo", "Không mờ"],
              kvs: [
                ["Too small", "Logo quá bé, khoảng trắng thừa quá nhiều"],
                ["Distorted", "Bị bóp dẹt / kéo giãn sai tỉ lệ gốc"],
                ["Blurred", "Độ phân giải thấp, vỡ pixel khi hiển thị"]
              ],
              rule: "Luôn xuất logo trực tiếp từ file vector gốc ở định dạng PNG sắc nét.", warn: true
            }
          ]
        },
        {
          id: "productPhoto", name: "Product 1st Photo", tag: "2024",
          views: [
            {
              label: "Safe Zone", img: "assets/shopee/visuals/product-photo.jpg?v=2", badge: "PRODUCT 1ST PHOTO",
              title: "Ảnh đại diện sản phẩm (1st)",
              lead: "Áp dụng cho ảnh bìa đầu tiên của sản phẩm trên kết quả tìm kiếm.",
              kpis: ["500×500 / 1200²", "PNG <150KB"],
              kvs: [
                ["Nền ảnh", "Trong suốt hoặc màu trơn (trừ Home Living)"],
                ["Shop Logo", "Cố định góc trái trên (Shopee Mall)"],
                ["Campaign Icon", "Góc trái dưới · Cỡ chữ tối thiểu 6pt"],
                ["Sản phẩm", "Nằm gọn trong khung nét đứt giữa"]
              ],
              rule: "Chừa sẵn góc phải trên cho tag % giảm giá của hệ thống Shopee.", warn: false
            },
            {
              label: "Khung cấm", img: "assets/shopee/visuals/product-photo-rules.jpg", badge: "ALLOWED VS NO",
              title: "Khung duyệt & Khung cấm",
              lead: "Chỉ dùng khung campaign chính thức, cấm đóng khung tự chế rối mắt.",
              kpis: ["Approved Frame", "Cấm Unofficial"],
              kvs: [
                ["Được phép", "Mô tả gọn bên cạnh · Approved Frame Shopee"],
                ["Cấm đáy ảnh", "Không chèn dải graphic ở mép dưới"],
                ["Cấm khung tự chế", "Không dùng Unofficial Frame lòe loẹt"]
              ],
              rule: "Ảnh bìa càng sạch và rõ sản phẩm, tỉ lệ click (CTR) càng cao.", warn: true
            }
          ]
        },
        {
          id: "shopInShop", name: "Shop In Shop", tag: "2024",
          views: [
            {
              label: "Combo 1 · Danh mục", img: "assets/shopee/visuals/shop-in-shop-1.jpg", badge: "SHOP DECORATION · 1",
              title: "Trang trí gian hàng (Combo 1)",
              lead: "Gồm Top Banner + lưới Danh mục + Banner sản phẩm tiêu biểu.",
              kpis: ["Logo 120×80", "APP 1200×600", "PC 1200×360"],
              kvs: [
                ["1. Shop Logo", "120×80px (Bắt buộc)"],
                ["2. Top Banner", "APP 1200×600px · PC 1200×360px"],
                ["3. Icon Danh mục", "100×100px (Bắt buộc)"],
                ["4. SP tiêu biểu", "550×350px (Tùy chọn, ≥1 banner)"]
              ],
              rule: "Phù hợp gian hàng có nhiều dòng sản phẩm cần phân nhóm danh mục rõ.", warn: false
            },
            {
              label: "Combo 2 · SP Đinh", img: "assets/shopee/visuals/shop-in-shop-2.jpg", badge: "SHOP DECORATION · 2",
              title: "Trang trí gian hàng (Combo 2)",
              lead: "Tập trung đẩy trực diện Top Banner và banner sản phẩm chủ lực.",
              kpis: ["Top 1200×600/360", "SP 1200×230"],
              kvs: [
                ["1. Shop Logo", "120×80px (Bắt buộc)"],
                ["2. Top Banner", "APP 1200×600px · PC 1200×360px"],
                ["3. Mục SP tiêu biểu", "1200×230px (Bắt buộc, ≥1 banner)"],
                ["4. Ảnh tiêu biểu", "Chiều ngang 1200px (Tùy chọn)"]
              ],
              rule: "Phù hợp chiến dịch đẩy sản phẩm Hero / bộ sưu tập mới của K COFFEE.", warn: false
            }
          ]
        },
        {
          id: "bannerAds", name: "Banner Ads", tag: "2024",
          views: [{
            label: "APP & PC", img: "assets/shopee/visuals/banner-ads.jpg", badge: "SHOPEE SEARCH ADS",
            title: "Banner Ads (Quảng cáo)",
            lead: "Banner hiển thị đầu trang tìm kiếm — gọn chữ, đủ thông tin tin cậy.",
            kpis: ["APP 1200×400", "PC 1200×200", "<200KB"],
            kvs: [
              ["Font chữ", "Shopee Display"],
              ["1. Logo + Name", "Bắt buộc đặt rõ tên Official Store"],
              ["2–3. Tagline & SP", "Bắt buộc có Tagline + Tên sản phẩm"],
              ["4. Rating & Phản hồi", "Tùy chọn hiển thị trên PC (Option 2)"]
            ],
            rule: "Giữ câu tagline ngắn 1 dòng để dễ đọc trên thanh ngang PC 200px.", warn: false
          }]
        }
      ]
    };

    const spChapNav = commerce.querySelector("[data-sp-chapters]");
    const spChapBtns = [...commerce.querySelectorAll("[data-sp-chapter]")];
    const spChapHover = spChapNav?.querySelector(".ec-sp-ch-hover");
    const spChapActive = spChapNav?.querySelector(".ec-sp-ch-active");

    const spItemNav = commerce.querySelector("[data-sp-nav]");
    const spItemList = commerce.querySelector("[data-sp-nav-items]");
    const spItemHover = spItemNav?.querySelector(".ec-sp-nav-hover");
    const spItemActive = spItemNav?.querySelector(".ec-sp-nav-active");

    const spSubtabsEl = commerce.querySelector("#ec-sp-subtabs");
    const spVisualCard = commerce.querySelector("[data-sp-visual-card]");
    const spCustomBoard = commerce.querySelector("[data-sp-custom-board]");
    const spPreviewImgs = [...commerce.querySelectorAll("[data-sp-preview-img]")];
    const spSpecCol = commerce.querySelector("[data-sp-spec-col]");
    const spBadgeEl = commerce.querySelector("#ec-sp-badge");
    const spTitleEl = commerce.querySelector("#ec-sp-title");
    const spLeadEl = commerce.querySelector("#ec-sp-lead");
    const spKpisEl = commerce.querySelector("#ec-sp-kpis");
    const spKvsEl = commerce.querySelector("#ec-sp-kvs");
    const spRuleEl = commerce.querySelector("#ec-sp-rule");

    let curSpChapter = "foundation";
    let curSpItemId = "font";
    let spSwapToken = 0;
    let spChapHoverVis = false;
    let spNavHoverVis = false;

    function glidePill(pill, target, instant = false) {
      if (!pill || !target || !target.offsetWidth) return;
      if (instant) pill.classList.add("is-instant");
      pill.style.width = target.offsetWidth + "px";
      pill.style.height = target.offsetHeight + "px";
      pill.style.transform = "translate3d(" + target.offsetLeft + "px, " + target.offsetTop + "px, 0)";
      if (instant) {
        void pill.offsetWidth;
        pill.classList.remove("is-instant");
      }
    }

    function syncSpPills(instant = true) {
      const activeCh = spChapBtns.find(b => b.classList.contains("is-active"));
      if (activeCh) glidePill(spChapActive, activeCh, instant);
      const activeIt = spItemList?.querySelector(".ec-sp-item-btn.is-active");
      if (activeIt) glidePill(spItemActive, activeIt, instant);
    }

    function renderSensitiveBoard() {
      if (!spCustomBoard || spCustomBoard.childElementCount) return;
      spCustomBoard.innerHTML = SENSITIVE_GROUPS.map(([num, title, desc]) =>
        '<div class="ec-sens-card"><b>' + num + '</b><strong>' + title + '</strong><span>' + desc + '</span></div>'
      ).join("");
    }

    function renderShopeeView(view) {
      if (!view) return;
      if (spSpecCol && !reduce.matches) {
        spSpecCol.classList.remove("is-switching");
        void spSpecCol.offsetWidth;
        spSpecCol.classList.add("is-switching");
      }
      if (spBadgeEl) spBadgeEl.textContent = view.badge;
      if (spTitleEl) spTitleEl.textContent = view.title;
      if (spLeadEl) spLeadEl.textContent = view.lead;
      if (spKpisEl) {
        spKpisEl.innerHTML = (view.kpis || []).map(k => '<span class="ec-sp-kpi">' + k + '</span>').join("");
      }
      if (spKvsEl) {
        spKvsEl.innerHTML = (view.kvs || []).map(([k, v]) =>
          '<div class="ec-sp-kv-row"><dt>' + k + '</dt><dd>' + v + '</dd></div>'
        ).join("");
      }
      if (spRuleEl) {
        spRuleEl.textContent = view.rule || "";
        spRuleEl.classList.toggle("is-warn", !!view.warn);
      }

      if (view.board === "sensitive") {
        renderSensitiveBoard();
        if (spVisualCard) spVisualCard.classList.add("is-board-mode");
        if (spCustomBoard) spCustomBoard.hidden = false;
        return;
      }
      if (spVisualCard) spVisualCard.classList.remove("is-board-mode");
      if (spCustomBoard) spCustomBoard.hidden = true;
      if (!spPreviewImgs.length || !view.img) return;
      const cur = spPreviewImgs.find(img => img.classList.contains("is-active")) || spPreviewImgs[0];
      const next = spPreviewImgs.find(img => img !== cur) || cur;
      if (cur.getAttribute("src") === view.img) return;
      const token = ++spSwapToken;
      next.src = view.img;
      next.alt = view.title + " — Shopee Official Visual";
      const commit = () => {
        if (token !== spSwapToken) return;
        requestAnimationFrame(() => {
          next.classList.add("is-active");
          if (cur !== next) cur.classList.remove("is-active");
        });
      };
      if (typeof next.decode === "function") next.decode().then(commit, commit);
      else if (next.complete) commit();
      else { next.onload = commit; next.onerror = commit; }
    }

    function selectShopeeItem(itemId, instantPill = false) {
      const items = SP_CHAPTERS[curSpChapter] || [];
      const item = items.find(x => x.id === itemId) || items[0];
      if (!item) return;
      curSpItemId = item.id;
      const btns = [...(spItemList?.querySelectorAll(".ec-sp-item-btn") || [])];
      let activeBtn = null;
      for (const b of btns) {
        const on = b.dataset.spItem === item.id;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
        if (on) activeBtn = b;
      }
      if (activeBtn) glidePill(spItemActive, activeBtn, instantPill);

      if (spSubtabsEl) {
        if (item.views.length > 1) {
          spSubtabsEl.hidden = false;
          spSubtabsEl.replaceChildren(...item.views.map((v, idx) => {
            const tab = document.createElement("button");
            tab.type = "button";
            tab.className = "ec-sp-subtab" + (idx === 0 ? " is-active" : "");
            tab.textContent = v.label;
            tab.addEventListener("click", () => {
              spSubtabsEl.querySelectorAll(".ec-sp-subtab").forEach((t, ti) => t.classList.toggle("is-active", ti === idx));
              renderShopeeView(v);
            });
            return tab;
          }));
        } else {
          spSubtabsEl.hidden = true;
          spSubtabsEl.replaceChildren();
        }
      }
      renderShopeeView(item.views[0]);
    }

    function selectShopeeChapter(chKey, instantPill = false) {
      const items = SP_CHAPTERS[chKey];
      if (!items || !spItemList) return;
      curSpChapter = chKey;
      spNavHoverVis = false;
      spItemHover?.classList.remove("is-visible");

      let activeChBtn = null;
      for (const b of spChapBtns) {
        const on = b.dataset.spChapter === chKey;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
        if (on) activeChBtn = b;
      }
      if (activeChBtn) glidePill(spChapActive, activeChBtn, instantPill);

      spItemList.replaceChildren(...items.map((item, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "ec-sp-item-btn" + (idx === 0 ? " is-active" : "");
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", idx === 0 ? "true" : "false");
        b.dataset.spItem = item.id;
        b.innerHTML = '<strong>' + item.name + '</strong><span class="ec-yr-tag' + (item.update ? ' is-update' : '') + '">' + item.tag + '</span>';
        b.addEventListener("click", () => selectShopeeItem(item.id, false));
        b.addEventListener("pointerenter", () => {
          glidePill(spItemHover, b, !spNavHoverVis);
          spNavHoverVis = true;
          spItemHover?.classList.add("is-visible");
        });
        b.addEventListener("focus", () => {
          glidePill(spItemHover, b, !spNavHoverVis);
          spNavHoverVis = true;
          spItemHover?.classList.add("is-visible");
        });
        return b;
      }));

      requestAnimationFrame(() => selectShopeeItem(items[0].id, true));
    }

    for (const btn of spChapBtns) {
      btn.addEventListener("click", () => selectShopeeChapter(btn.dataset.spChapter, false));
      btn.addEventListener("pointerenter", () => {
        glidePill(spChapHover, btn, !spChapHoverVis);
        spChapHoverVis = true;
        spChapHover?.classList.add("is-visible");
      });
      btn.addEventListener("focus", () => {
        glidePill(spChapHover, btn, !spChapHoverVis);
        spChapHoverVis = true;
        spChapHover?.classList.add("is-visible");
      });
    }
    spChapNav?.addEventListener("pointerleave", () => {
      spChapHoverVis = false;
      spChapHover?.classList.remove("is-visible");
    });
    spItemNav?.addEventListener("pointerleave", () => {
      spNavHoverVis = false;
      spItemHover?.classList.remove("is-visible");
    });
    window.addEventListener("resize", () => syncSpPills(true), { passive: true });
    selectShopeeChapter("foundation", true);

    // TikTok Shop 9:16 dynamic caption simulator
    const EC_TT = [
      { bot: 24, r: 16, anc: false, img: 'assets/pptx/image71.png', cap: 'K COFFEE nguyên chất 3 Không — chuẩn xuất khẩu 120 nước.', note: 'Vùng xanh rộng nhất (~65%). Giữ caption bán hàng ngắn, đưa bằng chứng vào thẳng video.' },
      { bot: 29, r: 16, anc: false, img: 'assets/pptx/image73.png', cap: 'K COFFEE nguyên chất 3 Không — chuẩn xuất khẩu 120 nước.\nRang mộc từ vùng trồng Sơn La, Đắk Lắk, Lâm Đồng.', note: 'Vùng đáy che ~29%. Đẩy nhẹ Product & USP lên vùng giữa trên.' },
      { bot: 34, r: 17, anc: false, img: 'assets/pptx/image74.png', cap: 'K COFFEE nguyên chất 3 Không — chuẩn xuất khẩu 120 nước.\nRang mộc từ Sơn La, Đắk Lắk, Lâm Đồng.\nƯu đãi Freeship hôm nay tại gian hàng chính hãng.', note: 'Vùng đáy che ~34%. Cấm đặt giá deal/CTA ở nửa dưới khung.' },
      { bot: 43, r: 18, anc: true,  img: 'assets/pptx/image78.png', cap: 'K COFFEE nguyên chất 3 Không — chuẩn xuất khẩu 120 nước.\n3 vùng trồng & 8 nhà máy hiện đại Phúc Sinh.\nĐặt ngay K COFFEE Filter chính hãng.\n#KCOFFEE #PhucSinh', note: 'Vùng đáy bị thu hẹp mạnh (~43% bị che bởi Product Anchor + 4 dòng caption). Bắt buộc bố cục lại toàn bộ khung.' },
    ];
    let ecTtRef = false;
    const ecTtRefBtn = commerce.querySelector('#ec-tt-ref-btn');
    const ecTtPptx = commerce.querySelector('#ec-tt-pptx');
    const ecTtPhone = commerce.querySelector('#ec-tt-phone');
    ecTtRefBtn?.addEventListener('click', () => {
      ecTtRef = !ecTtRef;
      if (ecTtPptx) ecTtPptx.hidden = !ecTtRef;
      if (ecTtPhone) ecTtPhone.hidden = ecTtRef;
      ecTtRefBtn.textContent = ecTtRef ? 'Về mô phỏng tương tác' : 'Xem Overlay PPTX gốc';
      ecTtRefBtn.classList.toggle('is-active', ecTtRef);
    });
    const ttBtns = [...commerce.querySelectorAll('#ec-tt-btns [data-ec-tt]')];
    for (const btn of ttBtns) {
      btn.addEventListener('click', () => {
        const m = EC_TT[Number(btn.dataset.ecTt)];
        if (!m) return;
        for (const b of ttBtns) b.classList.toggle('is-active', b === btn);
        const safe = 100 - 11 - m.bot;
        commerce.querySelector('#ec-tt-pct').textContent = `~${safe}% CHIỀU CAO`;
        commerce.querySelector('#ec-tt-note').textContent = m.note;
        const g = commerce.querySelector('#ec-tt-green');
        g.style.bottom = m.bot + '%'; g.style.right = m.r + '%';
        commerce.querySelector('#ec-tt-gtag').textContent = `GREEN ZONE (~${safe}%)`;
        const rt = commerce.querySelector('#ec-tt-right');
        rt.style.bottom = m.bot + '%'; rt.style.width = m.r + '%';
        commerce.querySelector('#ec-tt-bot').style.height = m.bot + '%';
        commerce.querySelector('#ec-tt-anc').hidden = !m.anc;
        commerce.querySelector('#ec-tt-cap').textContent = m.cap;
        commerce.querySelector('#ec-tt-blk').textContent = `VÙNG CHE ${m.bot}%${m.anc ? ' (+ PRODUCT ANCHOR)' : ''} — KHÔNG HARD-CODE GIÁ/CTA`;
        if (ecTtPptx) ecTtPptx.src = m.img;
      });
    }
  }

  // ── Adapted Creative Origin Film (#farm.cr-origin, viewport-gated 60fps video) ──
  const originSec = document.querySelector('#farm.cr-origin');
  if (originSec) {
    const film = originSec.querySelector('.cr-origin-film');
    const reducedOrigin = matchMedia('(prefers-reduced-motion: reduce), print');
    let visible = false;
    function syncOriginFilm() {
      if (!film) return;
      if (visible && !document.hidden && !reducedOrigin.matches) {
        film.play().catch(() => {});
      } else {
        film.pause();
      }
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncOriginFilm();
    }, {threshold: 0.02}).observe(originSec);
    reducedOrigin.addEventListener('change', syncOriginFilm);
    document.addEventListener('visibilitychange', syncOriginFilm);

    const stepIcons = [...originSec.querySelectorAll('[data-origin-step]')];
    const stepLabels = [...originSec.querySelectorAll('[data-origin-label]')];
    for (let i = 0; i < stepIcons.length; i++) {
      const icon = stepIcons[i];
      const label = stepLabels[i];
      const setHover = on => {
        icon.classList.toggle('is-hover', on);
        if (label) label.classList.toggle('is-hover', on);
      };
      icon.addEventListener('pointerenter', () => setHover(true));
      icon.addEventListener('pointerleave', () => setHover(false));
      icon.addEventListener('focus', () => setHover(true));
      icon.addEventListener('blur', () => setHover(false));
    }
  }

  // ── Cinemagraph Background Loop for #manifesto (viewport-gated, 0% scroll impact) ──
  const conceptRunway = document.querySelector('[data-concept-runway]');
  const conceptVideo = conceptRunway?.querySelector('[data-concept-video]');
  if (conceptRunway && conceptVideo) {
    const reducedConcept = matchMedia('(prefers-reduced-motion: reduce), print');
    let conceptVisible = false;
    function syncConceptVideo() {
      if (conceptVisible && !document.hidden && !reducedConcept.matches) {
        conceptVideo.play().catch(() => {});
      } else {
        conceptVideo.pause();
      }
    }
    new IntersectionObserver(([entry]) => {
      conceptVisible = entry.isIntersecting;
      syncConceptVideo();
    }, {rootMargin: '250px 0px', threshold: 0.01}).observe(conceptRunway);
    reducedConcept.addEventListener('change', syncConceptVideo);
    document.addEventListener('visibilitychange', syncConceptVideo);
  }
})();

/* Design-rule links -> jump to matching section & open its UI */
(() => {
  const nav = document.querySelector(".cr-display");
  if (!nav) return;
  nav.addEventListener("click", (e) => {
    const link = e.target.closest("a[href^=\"#\"]");
    if (!link) return;
    const idPanel = link.getAttribute("data-rule-id");
    const ecTab = link.getAttribute("data-rule-ec");
    const rangeDetail = link.getAttribute("data-rule-range");
    if (idPanel) {
      setTimeout(() => {
        document.querySelector(`#identity [data-id-open="${idPanel}"]`)?.click();
      }, 260);
    } else if (ecTab) {
      setTimeout(() => {
        document.querySelector(`#people [data-ec-open="${ecTab}"]`)?.click();
      }, 260);
    } else if (rangeDetail) {
      setTimeout(() => {
        document.querySelector("#range .mana-detail-btn")?.click();
      }, 260);
    }
  });
})();
