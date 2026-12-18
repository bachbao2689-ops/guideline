(() => {
  'use strict';

  const root = document.documentElement;
  const journey = document.querySelector('[data-journey]');
  const viewport = journey.querySelector('[data-viewport]');
  const track = viewport.querySelector('[data-track]');
  const reader = document.querySelector('#reader');
  const footer = document.querySelector('footer');
  const scenes = [...track.children];
  const byHash = new Map(scenes.map(scene => ['#' + scene.id, scene]));
  const desktop = matchMedia('(min-width: 820px) and (min-height: 620px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce), print');
  const segmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('vi', {granularity: 'grapheme'}) : null;
  const clamp = value => Math.max(0, Math.min(1, value));
  const smoothstep = value => value * value * (3 - 2 * value);
  const setProgress = (node, name, value) => {
    const next = value.toFixed(3);
    if (node.style.getPropertyValue(name) !== next) node.style.setProperty(name, next);
  };

  // Keep the text intact for assistive technology. The spans are only visual.
  function splitGlyphs(node, sideways = false) {
    const wrapper = document.createElement('span');
    wrapper.className = sideways ? 'motion-glyphs sideways' : 'motion-glyphs';
    wrapper.setAttribute('aria-hidden', 'true');
    const readable = document.createElement('span');
    readable.className = 'motion-label';
    readable.textContent = node.textContent;
    const glyphs = [];
    for (const word of readable.textContent.split(/(\s+)/u)) {
      if (!word.trim()) {
        wrapper.append(word);
        continue;
      }
      const mask = document.createElement('span');
      mask.className = 'motion-word';
      const letters = segmenter ? [...segmenter.segment(word)].map(entry => entry.segment) : [...word.normalize()];
      for (const letter of letters) {
        const glyph = document.createElement('span');
        glyph.className = 'motion-glyph';
        glyph.textContent = letter;
        if (sideways) {
          const cell = document.createElement('span');
          cell.className = 'motion-cell';
          cell.append(glyph);
          mask.append(cell);
        } else mask.append(glyph);
        glyphs.push(glyph);
      }
      wrapper.append(mask);
    }
    glyphs.forEach((glyph, index) => glyph.style.setProperty('--beat', .55 * index / Math.max(1, glyphs.length - 1)));
    node.replaceChildren(readable, wrapper);
    return glyphs;
  }

  function wrapLine(node) {
    node.classList.add('motion-mask');
    const line = document.createElement(node.tagName === 'DIV' ? 'div' : 'span');
    line.className = 'motion-line';
    line.append(...node.childNodes);
    node.append(line);
    return line;
  }

  const reveals = [...document.querySelectorAll('[data-reveal]')].map((node, index) => {
    const kind = node.dataset.reveal;
    let lineNode = null;
    if (kind === 'title') {
      splitGlyphs(node);
      if (index % 2) node.style.setProperty('--direction', -1);
    }
    if (kind === 'line') lineNode = wrapLine(node);
    return {node, lineNode, kind, distance: 0, axis: 'y', delay: Number(node.dataset.beat || 0), lastVal: -1};
  });
  const farmImg = document.querySelector('#farm:not(.cr-origin) .land img');
  const farmIndex = scenes.findIndex(s => s.id === 'farm');
  const coverScene = scenes[0] || null;
  let lastCoverPin = '';
  let lastRangePin = '';
  const originDashReveal = document.querySelector('#farm.cr-origin .cr-origin-dash-reveal');
  const originLinePath = document.querySelector('#farm.cr-origin .cr-origin-line');
  const originIcons = [...document.querySelectorAll('#farm.cr-origin [data-origin-step]')];
  const originLabels = [...document.querySelectorAll('#farm.cr-origin [data-origin-label]')];
  let lastOriginP = -1;
  let lastFarmTx = '';
  let lastShowingFooter = null;
  let lastPastIntro = null;
  let lastScrollingH = null;
  const conceptRunway = document.querySelector('[data-concept-runway]');
  const conceptSpacer = conceptRunway ? conceptRunway.querySelector('[data-concept-spacer]') : null;
  const conceptSticky = conceptRunway?.querySelector('.cr-manifesto-sticky') || null;
  const conceptBg = conceptRunway?.querySelector('[data-concept-bg]') || null;
  const conceptCards = conceptRunway ? [...conceptRunway.querySelectorAll('[data-concept-card]')] : [];
  let conceptStart = 0;
  let conceptSpan = 0;
  let smoothConcept = 0;
  let lastConceptApplied = -1;
  let lastConceptBgLive = null;
  let conceptCardHeights = [];
  const glassFooter = document.querySelector('[data-glass-footer]');
  const glassPanel = glassFooter?.querySelector('[data-glass-panel]') || null;
  let smoothFooterP = 0;
  let lastFooterApplied = -1;
  const products = scenes.map(scene => scene.classList.contains('product'));
  let horizontal = false;
  let width = 0;
  let height = 0;
  let start = 0;
  let footerTop = 0;
  let footerMotionStart = 0;
  let footerMotionSpan = 1;
  let travel = 0;
  let baseTravel = 0;
  let distance = 0;
  let position = 0;
  let lockX = 0;
  let lockScrollStart = 0;
  let lockSpan = 0;
  let smoothLock = 0;
  let storyIndex = scenes.findIndex(s => s.id === 'story');
  let peopleIndex = scenes.findIndex(s => s.id === 'people');
  const portraitInner = document.querySelector('#people [data-vertical-inner]');
  for (const anchor of portraitInner?.querySelectorAll('#creative-story, #commerce') ?? []) {
    byHash.set('#' + anchor.id, anchor);
  }
  let vLockX = 0;
  let vLockScrollStart = 0;
  let vLockSpan = 0;
  let vMaxScroll = 0;
  let portraitTravel = null;
  let lastPortraitTransform = '';
  let lastPortraitParallax = '';
  const portraitLandscape = portraitInner?.querySelector('.landscape');
  let rangeIndex = scenes.findIndex(s => s.id === 'range');
  const rangeScene = rangeIndex >= 0 ? scenes[rangeIndex] : null;
  const rangeRailDots = rangeScene ? [...rangeScene.querySelectorAll('[data-mana-phase]')] : [];
  const mEls = rangeScene ? {
    aura: rangeScene.querySelector('.mana-aura'),
    watermark: rangeScene.querySelector('.mana-watermark'),
    flankL: rangeScene.querySelector('.mana-flank-left'),
    flankR: rangeScene.querySelector('.mana-flank-right'),
    pack: rangeScene.querySelector('.mana-pack-stage'),
    packRig: rangeScene.querySelector('.mana-pack-rig'),
    anchor: rangeScene.querySelector('.mana-pack-anchor-label'),
    nav: rangeScene.querySelector('.mana-nav'),
    dock: rangeScene.querySelector('.mana-dock'),
    tno: rangeScene.querySelector('.mana-tno-layer'),
    cert: rangeScene.querySelector('.mana-cert-layer'),
  } : null;
  let lastPApplied = -1;
  let lastWmShow = -1;
  let lastProdShow = -1;
  let lastPhase = -1;
  let lastPart = -1;
  let lastDock = -1;
  let lastTnoVis = -1;
  let lastCertVis = -1;
  let lastPosApplied = -1;
  let lastLockApplied = -1;
  let isDetailMode = false;
  let lastShowcaseIdx = 0;
  let tnoSteps = [];
  let certSteps = [];
  function refreshRangeSteps() {
    if (!rangeScene) return;
    tnoSteps = [...rangeScene.querySelectorAll('[data-tno-step]')].map(el => ({ el, step: Number(el.dataset.tnoStep) }));
    certSteps = [...rangeScene.querySelectorAll('[data-cert-step]')].map(el => ({ el, step: Number(el.dataset.certStep) }));
    lastPApplied = -1; lastTnoVis = -1; lastCertVis = -1;
    requestDraw();
  }
  let pLockX = 0;
  let pLockScrollStart = 0;
  let pLockSpan = 0;
  let smoothP = 0;
  let bounds = [];
  let snapPoints = [];
  let frame = 0;
  let lastTime = 0;
  let activeIndex = null;

  // Interactive Origin Map Overlay (Ba vùng trồng & Tám nhà máy -> unified VN Map + Right Detail + Blurred Backdrop)
  const galleryPanel = document.getElementById('origin-gallery-panel');
  const galleryTitle = galleryPanel?.querySelector('[data-gallery-title]');
  const storyTriggers = [...document.querySelectorAll('[data-origin-panel]')];
  const regionPanel = document.querySelector('[data-region-panel]');
  const regionHeading = regionPanel?.querySelector('[data-region-close-title]');
  const regionIntroKicker = regionPanel?.querySelector('[data-region-intro-kicker]');
  const regionIntroPrompt = regionPanel?.querySelector('[data-region-intro-prompt]');
  const regionCardKicker = regionPanel?.querySelector('[data-region-card-kicker]');
  const regionBackdrop = document.querySelector('[data-region-backdrop]');
  const regionBackdropImgs = regionBackdrop ? [...regionBackdrop.querySelectorAll('[data-region-backdrop-img]')] : [];
  const regionIntro = regionPanel?.querySelector('[data-region-intro]');
  const regionCard = regionPanel?.querySelector('[data-region-card]');
  const regionImgs = regionPanel ? [...regionPanel.querySelectorAll('[data-region-img]')] : [];
  let backdropSwapToken = 0;
  let photoSwapToken = 0;

  function crossfadePair(imgs, src, alt, tokenRef, isBackdrop) {
    if (!imgs.length || !src) return;
    const current = imgs.find(img => img.classList.contains('is-active')) || imgs[0];
    const standby = imgs.find(img => img !== current) || current;
    if (current.dataset.loadedSrc === src && current.getAttribute('src')) {
      if (alt !== undefined) current.alt = alt;
      return;
    }
    const token = isBackdrop ? ++backdropSwapToken : ++photoSwapToken;
    // First-ever load when nothing is shown yet: load directly into current so it fades in cleanly
    if (!current.dataset.loadedSrc && (!current.getAttribute('src') || !regionPanel?.classList.contains('has-selection'))) {
      current.dataset.loadedSrc = src;
      current.src = src;
      if (alt !== undefined) current.alt = alt;
      current.classList.add('is-active');
      if (standby !== current) standby.classList.remove('is-active');
      return;
    }
    standby.dataset.loadedSrc = src;
    standby.src = src;
    if (alt !== undefined) standby.alt = alt;
    const commit = () => {
      if (token !== (isBackdrop ? backdropSwapToken : photoSwapToken)) return;
      requestAnimationFrame(() => {
        standby.classList.add('is-active');
        if (current !== standby) current.classList.remove('is-active');
      });
    };
    if (typeof standby.decode === 'function') {
      standby.decode().then(commit, commit);
    } else if (standby.complete) {
      commit();
    } else {
      standby.onload = commit;
      standby.onerror = commit;
    }
  }
  const regionName = regionPanel?.querySelector('[data-region-name]');
  const regionUnit = regionPanel?.querySelector('[data-region-unit]');
  const regionAddr = regionPanel?.querySelector('[data-region-addr]');
  const pillsGroups = regionPanel ? [...regionPanel.querySelectorAll('[data-pills-mode]')] : [];
  const regionPills = regionPanel ? [...regionPanel.querySelectorAll('[data-region-pick]')] : [];
  const factoryPills = regionPanel ? [...regionPanel.querySelectorAll('[data-factory-pick]')] : [];
  const vnLayers = galleryPanel ? [...galleryPanel.querySelectorAll('[data-vn-layer]')] : [];
  const vnGroups = galleryPanel ? [...galleryPanel.querySelectorAll('[data-vn-region]')] : [];
  const vnFactoryGroups = galleryPanel ? [...galleryPanel.querySelectorAll('[data-vn-factory]')] : [];
  const vnPreview = galleryPanel?.querySelector('[data-vn-preview]');
  const vnPreviewImg = galleryPanel?.querySelector('[data-vn-preview-img]');
  const vnPreviewName = galleryPanel?.querySelector('[data-vn-preview-name]');
  let activeOriginMode = null;
  let selectedOriginKey = null;

  const ORIGIN_COPY = {
    regions: {
      heading: 'Ba vùng trồng.',
      kicker: 'PHÚC SINH FARM · RAINFOREST ALLIANCE',
      cardKicker: 'PHUC SINH FARM · RAINFOREST ALLIANCE',
      prompt: 'Di chuột hoặc chọn một vùng trồng trên bản đồ Việt Nam để xem hình ảnh và địa chỉ nông trại.'
    },
    factories: {
      heading: 'Tám nhà máy.',
      kicker: 'PHÚC SINH GROUP · HỆ THỐNG SẢN XUẤT',
      cardKicker: 'PHUC SINH GROUP · HỆ THỐNG NHÀ MÁY',
      prompt: 'Di chuột hoặc chọn một nhà máy trên bản đồ Việt Nam để xem hình ảnh và địa chỉ đơn vị sản xuất.'
    }
  };

  const VN_REGIONS = {
    sonla: {
      name: 'Sơn La',
      unit: 'Công ty CP Phúc Sinh Sơn La',
      addr: 'Bản Mạt, Chiềng Mung, Tỉnh Sơn La',
      img: 'assets/origin/region-sonla.jpg?v=2',
      bg: 'assets/origin/region-sonla-bg.jpg?v=2',
      previewLeft: '32%',
      previewTop: '24%'
    },
    daklak: {
      name: 'Đắk Lắk',
      unit: 'Công ty CP Phúc Sinh Đắk Lắk',
      addr: 'Thôn 9, Phường Cư Bao, Tỉnh Đắk Lắk',
      img: 'assets/origin/region-daklak.jpg?v=2',
      bg: 'assets/origin/region-daklak-bg.jpg?v=2',
      previewLeft: '58%',
      previewTop: '66%'
    },
    lamdong: {
      name: 'Lâm Đồng (Đắk Nông cũ)',
      unit: 'Công ty CP Phúc Sinh Đắk Nông',
      addr: 'Xã Trường Xuân, Tỉnh Lâm Đồng (Đắk Nông cũ)',
      img: 'assets/origin/region-lamdong.jpg?v=2',
      bg: 'assets/origin/region-lamdong-bg.jpg?v=2',
      previewLeft: '54%',
      previewTop: '78%'
    }
  };

  const VN_FACTORIES = {
    f1: {
      name: 'Nhà máy Sơn La',
      unit: 'Công ty CP Phúc Sinh Sơn La',
      addr: 'Bản Mạt, Chiềng Mung, Tỉnh Sơn La',
      img: 'assets/origin/factory-sonla.jpg',
      bg: 'assets/origin/factory-sonla-bg.jpg',
      previewLeft: '28%',
      previewTop: '20%'
    },
    f2: {
      name: 'Nhà máy Đắk Lắk',
      unit: 'Công ty CP Phúc Sinh Đắk Lắk',
      addr: 'Thôn 9, Phường Cư Bao, Tỉnh Đắk Lắk',
      img: 'assets/origin/factory-daklak.jpg',
      bg: 'assets/origin/factory-daklak-bg.jpg',
      previewLeft: '54%',
      previewTop: '64%'
    },
    f3: {
      name: 'Nhà máy Lâm Đồng',
      unit: 'Công ty CP Phúc Sinh Đắk Nông',
      addr: 'Xã Trường Xuân, Tỉnh Lâm Đồng (Đắk Nông cũ)',
      img: 'assets/origin/factory-lamdong.jpg',
      bg: 'assets/origin/factory-lamdong-bg.jpg',
      previewLeft: '56%',
      previewTop: '74%'
    },
    f4: {
      name: 'Nhà máy Bình Dương · Cà phê',
      unit: 'Công ty CP Cà phê Phúc Sinh',
      addr: 'Số 116, Quốc lộ 13, Long Hưng, Bến Cát, TP. HCM (Bình Dương cũ)',
      img: 'assets/origin/factory-binhduong.jpg',
      bg: 'assets/origin/factory-binhduong-bg.jpg',
      previewLeft: '44%',
      previewTop: '76%'
    },
    f5: {
      name: 'Nhà máy Bình Dương · Gia vị',
      unit: 'Công ty CP Gia vị Việt Nam (Vietspices)',
      addr: 'Số 116A, Quốc lộ 13, Long Hưng, Bến Cát, TP. HCM (Bình Dương cũ)',
      img: 'assets/clean/overview-1.jpg',
      bg: 'assets/origin/factory-overview-bg.jpg',
      previewLeft: '42%',
      previewTop: '78%'
    },
    f6: {
      name: 'Nhà máy Tinh chất VSIP II-A',
      unit: 'Công ty CP Cà phê Tinh chất Phúc Sinh',
      addr: 'Số 7, Đường số 28, KCN VSIP II-A, Vĩnh Tân, TP. HCM (Bình Dương cũ)',
      img: 'assets/origin/factory-binhduong.jpg',
      bg: 'assets/origin/factory-binhduong-bg.jpg',
      previewLeft: '50%',
      previewTop: '77%'
    },
    f7: {
      name: 'Phúc Sinh Consumers · TP. HCM',
      unit: 'Công ty CP Hàng tiêu dùng Phúc Sinh',
      addr: '246–248 Võ Văn Kiệt, P. Cầu Ông Lãnh, TP. HCM',
      img: 'assets/clean/overview-1.jpg',
      bg: 'assets/origin/factory-overview-bg.jpg',
      previewLeft: '47%',
      previewTop: '82%'
    },
    f8: {
      name: 'Tập đoàn Phúc Sinh & Sài Gòn',
      unit: 'Công ty CP Phúc Sinh · Tình Yêu Sài Gòn',
      addr: '238–240 Võ Văn Kiệt, P. Cầu Ông Lãnh, TP. HCM',
      img: 'assets/origin/factory-binhduong.jpg',
      bg: 'assets/origin/factory-binhduong-bg.jpg',
      previewLeft: '50%',
      previewTop: '82%'
    }
  };

  function getOriginDict(mode) {
    return mode === 'factories' ? VN_FACTORIES : VN_REGIONS;
  }

  function clearMapHover() {
    for (const g of vnGroups) g.classList.remove('is-hovered');
    for (const g of vnFactoryGroups) g.classList.remove('is-hovered');
  }

  function hideVnPreview() {
    clearMapHover();
    if (vnPreview) vnPreview.hidden = true;
  }

  function showVnPreview(mode, key) {
    const info = getOriginDict(mode)[key];
    if (!info || !vnPreview) return;
    clearMapHover();
    if (mode === 'factories') {
      for (const g of vnFactoryGroups) g.classList.toggle('is-hovered', g.dataset.vnFactory === key);
    } else {
      for (const g of vnGroups) g.classList.toggle('is-hovered', g.dataset.vnRegion === key);
    }
    if (vnPreviewImg) vnPreviewImg.src = info.img;
    if (vnPreviewName) vnPreviewName.textContent = info.name;
    vnPreview.style.left = info.previewLeft;
    vnPreview.style.top = info.previewTop;
    vnPreview.hidden = false;
  }

  function selectOriginItem(mode, key) {
    const info = getOriginDict(mode)[key];
    if (!info) return;
    selectedOriginKey = key;
    if (mode === 'factories') {
      for (const g of vnFactoryGroups) g.classList.toggle('is-selected', g.dataset.vnFactory === key);
      for (const p of factoryPills) p.classList.toggle('is-active', p.dataset.factoryPick === key);
    } else {
      for (const g of vnGroups) g.classList.toggle('is-selected', g.dataset.vnRegion === key);
      for (const p of regionPills) p.classList.toggle('is-active', p.dataset.regionPick === key);
    }
    crossfadePair(regionImgs, info.img, `${info.name} — ${info.unit}`, photoSwapToken, false);
    if (regionBackdrop && info.bg) {
      crossfadePair(regionBackdropImgs, info.bg, '', backdropSwapToken, true);
      regionBackdrop.classList.add('is-visible');
    }
    if (regionName) regionName.textContent = info.name;
    if (regionUnit) regionUnit.textContent = info.unit;
    if (regionAddr) regionAddr.textContent = info.addr;
    if (regionIntro) regionIntro.hidden = true;
    if (regionCard) regionCard.hidden = false;
    if (regionPanel) regionPanel.classList.add('has-selection');
    root.classList.add('is-origin-selected');
  }

  function resetRegionPanel() {
    selectedOriginKey = null;
    hideVnPreview();
    if (regionBackdrop) {
      regionBackdrop.classList.remove('is-visible');
      regionBackdrop.style.removeProperty('opacity');
    }
    for (const g of vnGroups) g.classList.remove('is-selected');
    for (const g of vnFactoryGroups) g.classList.remove('is-selected');
    for (const p of regionPills) p.classList.remove('is-active');
    for (const p of factoryPills) p.classList.remove('is-active');
    if (regionIntro) regionIntro.hidden = false;
    if (regionCard) regionCard.hidden = true;
    if (regionPanel) regionPanel.classList.remove('has-selection');
    root.classList.remove('is-origin-selected');
  }

  function closeOriginGallery() {
    activeOriginMode = null;
    root.classList.remove('origin-gallery-open', 'origin-regions-open');
    if (galleryPanel) {
      galleryPanel.hidden = true;
      galleryPanel.style.removeProperty('animation');
      galleryPanel.style.removeProperty('transform');
      galleryPanel.style.removeProperty('opacity');
      galleryPanel.style.removeProperty('filter');
      delete galleryPanel.dataset.mode;
    }
    if (regionPanel) {
      regionPanel.hidden = true;
      regionPanel.style.removeProperty('animation');
      regionPanel.style.removeProperty('transform');
      regionPanel.style.removeProperty('opacity');
      regionPanel.style.removeProperty('filter');
    }
    resetRegionPanel();
    for (const btn of storyTriggers) {
      btn.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
    }
  }

  function openOriginGallery(mode) {
    if (!galleryPanel) return;
    if (activeOriginMode === mode) {
      closeOriginGallery();
      return;
    }
    activeOriginMode = mode;
    const isRegions = mode === 'regions';
    const copy = ORIGIN_COPY[mode] || ORIGIN_COPY.regions;
    root.classList.add('origin-gallery-open', 'origin-regions-open');
    galleryPanel.dataset.mode = mode;
    galleryPanel.hidden = false;
    if (regionPanel) regionPanel.hidden = false;
    if (regionHeading) regionHeading.textContent = copy.heading;
    if (regionIntroKicker) regionIntroKicker.textContent = copy.kicker;
    if (regionIntroPrompt) regionIntroPrompt.textContent = copy.prompt;
    if (regionCardKicker) regionCardKicker.textContent = copy.cardKicker;
    if (galleryTitle) {
      galleryTitle.textContent = isRegions ? 'BA VÙNG TRỒNG (03)' : 'TÁM NHÀ MÁY (08)';
    }
    for (const layer of vnLayers) {
      const active = layer.dataset.vnLayer === mode;
      layer.classList.toggle('is-active', active);
      if (active) layer.removeAttribute('hidden');
      else layer.setAttribute('hidden', '');
    }
    for (const group of pillsGroups) {
      group.hidden = group.dataset.pillsMode !== mode;
    }
    resetRegionPanel();
    for (const btn of storyTriggers) {
      const active = btn.dataset.originPanel === mode;
      btn.classList.toggle('is-open', active);
      btn.setAttribute('aria-expanded', String(active));
    }
    galleryPanel.style.removeProperty('transform');
    galleryPanel.style.removeProperty('opacity');
    if (horizontal && lockSpan > 0) {
      const storyLockEnd = start + lockScrollStart + lockSpan;
      if (scrollY < storyLockEnd) {
        smoothLock = 1;
        scrollTo({ top: storyLockEnd, behavior: 'instant' });
      }
    }
  }

  for (const g of vnGroups) {
    const key = g.dataset.vnRegion;
    g.addEventListener('pointerenter', () => showVnPreview('regions', key));
    g.addEventListener('pointerleave', hideVnPreview);
    g.addEventListener('click', () => {
      hideVnPreview();
      selectOriginItem('regions', key);
    });
    g.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        hideVnPreview();
        selectOriginItem('regions', key);
      }
    });
  }
  for (const g of vnFactoryGroups) {
    const key = g.dataset.vnFactory;
    g.addEventListener('pointerenter', () => showVnPreview('factories', key));
    g.addEventListener('pointerleave', hideVnPreview);
    g.addEventListener('click', () => {
      hideVnPreview();
      selectOriginItem('factories', key);
    });
    g.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        hideVnPreview();
        selectOriginItem('factories', key);
      }
    });
  }
  for (const pill of regionPills) {
    const key = pill.dataset.regionPick;
    pill.addEventListener('pointerenter', () => showVnPreview('regions', key));
    pill.addEventListener('pointerleave', hideVnPreview);
    pill.addEventListener('click', () => {
      hideVnPreview();
      selectOriginItem('regions', key);
    });
  }
  for (const pill of factoryPills) {
    const key = pill.dataset.factoryPick;
    pill.addEventListener('pointerenter', () => showVnPreview('factories', key));
    pill.addEventListener('pointerleave', hideVnPreview);
    pill.addEventListener('click', () => {
      hideVnPreview();
      selectOriginItem('factories', key);
    });
  }
  regionPanel?.querySelector('[data-region-close]')?.addEventListener('click', closeOriginGallery);
  regionPanel?.querySelector('[data-region-close-title]')?.addEventListener('click', closeOriginGallery);

  // The moving track and its effects use the same scroll position.
  // Layout is measured on resize, never during the scroll loop.
  function measure() {
    horizontal = desktop.matches && !reduced.matches;
    root.classList.toggle('has-journey', horizontal);
    root.classList.toggle('has-motion', !reduced.matches);
    if (!horizontal) {
      journey.style.removeProperty('height');
      track.style.removeProperty('transform');
    }
    if (coverScene) {
      coverScene.style.removeProperty('transform');
      lastCoverPin = '';
      lastRangePin = '';
    }
    const trackBox = track.getBoundingClientRect();
    start = journey.getBoundingClientRect().top + scrollY;
    width = viewport.clientWidth;
    height = viewport.clientHeight && horizontal ? viewport.clientHeight : innerHeight;
    bounds = scenes.map(scene => {
      const rect = scene.getBoundingClientRect();
      return horizontal
        ? {offset: rect.left - trackBox.left, length: rect.width}
        : {offset: rect.top - trackBox.top, length: rect.height};
    });
    const last = bounds.at(-1);
    const total = last.offset + last.length;
    distance = Math.max(0, total - width);
    baseTravel = horizontal ? (total / width) * height * 1.45 : 0;
    if (horizontal && storyIndex >= 0 && distance > 0) {
      lockX = Math.max(0, Math.min(distance, bounds[storyIndex].offset - width * 0.46));
      lockScrollStart = baseTravel * (lockX / distance);
      lockSpan = height * 4.8;
      if (rangeIndex >= 0) {
        pLockX = Math.max(lockX, Math.min(distance, bounds[rangeIndex].offset));
        pLockScrollStart = baseTravel * (pLockX / distance) + lockSpan;
        pLockSpan = height * 4.6;
      } else {
        pLockX = 0; pLockScrollStart = 0; pLockSpan = 0;
      }
      if (peopleIndex >= 0 && portraitInner) {
        vLockX = Math.max(pLockX, lockX, Math.min(distance, bounds[peopleIndex].offset));
        vLockScrollStart = baseTravel * (vLockX / distance) + lockSpan + pLockSpan;
        vMaxScroll = Math.max(0, portraitInner.offsetHeight - height);
        vLockSpan = vMaxScroll;
      } else {
        vLockX = 0; vLockScrollStart = 0; vLockSpan = 0; vMaxScroll = 0;
      }
      travel = baseTravel + lockSpan + vLockSpan + pLockSpan;
    } else {
      lockX = 0; lockScrollStart = 0; lockSpan = 0;
      vLockX = 0; vLockScrollStart = 0; vLockSpan = 0; vMaxScroll = 0;
      pLockX = 0; pLockScrollStart = 0; pLockSpan = 0;
      portraitTravel = null;
      lastPortraitTransform = '';
      lastPortraitParallax = '';
      portraitInner?.style.removeProperty('transform');
      portraitLandscape?.style.removeProperty('translate');
      travel = baseTravel;
    }
    if (horizontal) journey.style.height = travel + height + 'px';
    if (conceptRunway) {
      conceptStart = conceptRunway.getBoundingClientRect().top + scrollY;
      conceptSpan = Math.max(1, conceptSpacer ? conceptSpacer.offsetHeight : (conceptRunway.offsetHeight - innerHeight));
      conceptCardHeights = conceptCards.map(el => el.offsetHeight || innerHeight * 0.42);
      lastConceptApplied = -1;
    }
    footerTop = footer ? footer.getBoundingClientRect().top + scrollY : Infinity;
    if (glassFooter && glassPanel && footerTop < Infinity) {
      const vh = innerHeight || height;
      const maxScrollY = Math.max(1, root.scrollHeight - vh);
      footerMotionStart = Math.max(0, Math.min(footerTop - vh * .92,
        maxScrollY - Math.min(vh * .48, glassFooter.offsetHeight * .85)));
      footerMotionSpan = Math.max(1, maxScrollY - footerMotionStart);
    }
    lastFooterApplied = -1;
    for (const entry of reveals) {
      const rect = entry.node.getBoundingClientRect();
      entry.axis = horizontal && track.contains(entry.node) ? 'x' : 'y';
      entry.distance = entry.axis === 'x' ? rect.left - trackBox.left : rect.top + scrollY;
    }
    snapPoints = [];
    if (horizontal && distance > 0) {
      scenes.forEach((scene, idx) => {
        if (scene.id === 'farm') return;
        if (idx === storyIndex && lockSpan > 0) {
          snapPoints.push({id: scene.id, x: lockX, y: start + lockScrollStart});
          return;
        }
        if (idx === peopleIndex && vLockSpan > 0) {
          snapPoints.push({id: scene.id, x: vLockX, y: start + vLockScrollStart});
          return;
        }
        if (idx === rangeIndex && pLockSpan > 0) {
          snapPoints.push({id: scene.id, x: pLockX, y: start + pLockScrollStart});
          return;
        }
        const x = Math.max(0, Math.min(distance, bounds[idx].offset));
        snapPoints.push({id: scene.id, x, y: scrollYForX(x)});
      });
    }
    draw(performance.now(), true);
  }

  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function draw(time, immediate = false) {
    if (immediate) cancelAnimationFrame(frame);
    frame = 0;
    const nativeScroll = scrollY - start;
    let target = nativeScroll;
    let lockProgress = 0;
    let vProgress = 0;
    let pProgress = 0;
    if (horizontal) {
      if (lockSpan > 0 && nativeScroll < lockScrollStart) {
        target = distance * clamp(nativeScroll / (baseTravel || 1));
      } else if (lockSpan > 0 && nativeScroll <= lockScrollStart + lockSpan) {
        target = lockX;
        lockProgress = clamp((nativeScroll - lockScrollStart) / lockSpan);
      } else if (pLockSpan > 0 && nativeScroll < pLockScrollStart) {
        target = distance * clamp((nativeScroll - lockSpan) / (baseTravel || 1));
        lockProgress = 1;
      } else if (pLockSpan > 0 && nativeScroll <= pLockScrollStart + pLockSpan) {
        target = pLockX;
        lockProgress = 1;
        pProgress = clamp((nativeScroll - pLockScrollStart) / pLockSpan);
      } else if (vLockSpan > 0 && nativeScroll < vLockScrollStart) {
        target = distance * clamp((nativeScroll - lockSpan - pLockSpan) / (baseTravel || 1));
        lockProgress = 1;
        pProgress = 1;
      } else if (vLockSpan > 0 && nativeScroll <= vLockScrollStart + vLockSpan) {
        target = vLockX;
        lockProgress = 1;
        pProgress = 1;
        vProgress = clamp((nativeScroll - vLockScrollStart) / vLockSpan);
      } else {
        target = distance * clamp((nativeScroll - lockSpan - pLockSpan - vLockSpan) / (baseTravel || 1));
        lockProgress = 1;
        pProgress = 1;
        vProgress = 1;
      }
    }
    const dt = lastTime ? Math.min(45, Math.max(1, time - lastTime)) : 16;
    let portraitOffset = 0;
    let portraitSettling = false;
    let trackSettling = false;
    if (horizontal && vLockSpan > 0 && (target > pLockX + .5 || portraitTravel !== null)) {
      // A single eased distance runs left to right into the banner, then down.
      const inputPerPixel = baseTravel / distance;
      const goal = (target - vLockX) * inputPerPixel + vProgress * vMaxScroll;
      if (portraitTravel === null) portraitTravel = (position - vLockX) * inputPerPixel;
      const gap = goal - portraitTravel;
      const damping = 58 - 18 * clamp(Math.abs(gap) / height);
      portraitTravel = immediate || Math.abs(gap) < .25
        ? goal : portraitTravel + gap * (1 - Math.exp(-dt / damping));

      // Bring the displayed position back in sync before native scroll takes over.
      const handoff = smoothstep(clamp(1 - (vMaxScroll - goal) / Math.min(height * .55, 420)));
      if (handoff === 1) portraitTravel = goal;
      const displayed = portraitTravel + (goal - portraitTravel) * handoff;
      const corner = Math.min(height * .09, 82);
      const blend = clamp(Math.abs(displayed) / corner);
      const offset = displayed * blend * (2 - blend);
      position = vLockX + Math.min(0, offset) / inputPerPixel;
      portraitOffset = Math.min(vMaxScroll, Math.max(0, offset));
      portraitSettling = portraitTravel !== goal;
      if (!portraitSettling && target <= pLockX + .5) portraitTravel = null;
    } else {
      const gap = Math.abs(target - position);
      const damping = 64 - 22 * clamp(gap / width);
      position = !horizontal || immediate || gap < .35
        ? target : position + (target - position) * (1 - Math.exp(-dt / damping));
      trackSettling = position !== target;
    }
    const lockGap = Math.abs(lockProgress - smoothLock);
    smoothLock = !horizontal || immediate || lockGap < 0.0008 ? lockProgress : smoothLock + (lockProgress - smoothLock) * (1 - Math.exp(-dt / 115));
    const pGap = Math.abs(pProgress - smoothP);
    smoothP = !horizontal || immediate || pGap < 0.0008 ? pProgress : smoothP + (pProgress - smoothP) * (1 - Math.exp(-dt / 92));
    const conceptTarget = conceptRunway && conceptSpan > 0 ? clamp((scrollY - conceptStart) / conceptSpan) : 0;
    const cGap = Math.abs(conceptTarget - smoothConcept);
    smoothConcept = immediate || reduced.matches || cGap < 0.0005 ? conceptTarget : smoothConcept + (conceptTarget - smoothConcept) * (1 - Math.exp(-dt / 85));
    const footerTarget = glassFooter && glassPanel && footerTop < Infinity
      ? clamp((scrollY - footerMotionStart) / footerMotionSpan) : 0;
    const fGap = Math.abs(footerTarget - smoothFooterP);
    smoothFooterP = immediate || reduced.matches || fGap < 0.0005 ? footerTarget : smoothFooterP + (footerTarget - smoothFooterP) * (1 - Math.exp(-dt / 75));
    if (portraitSettling || trackSettling || smoothLock !== lockProgress || smoothP !== pProgress ||
        smoothConcept !== conceptTarget || smoothFooterP !== footerTarget) requestDraw();
    if (horizontal && portraitInner) {
      const transform = portraitOffset > .01 ? 'translate3d(0,' + (-portraitOffset).toFixed(2) + 'px,0)' : '';
      if (transform !== lastPortraitTransform) {
        lastPortraitTransform = transform;
        portraitInner.style.transform = transform;
      }
      if (portraitLandscape) {
        const parallax = portraitOffset > .01 ? '0 ' + (portraitOffset * .12).toFixed(2) + 'px' : '';
        if (parallax !== lastPortraitParallax) {
          lastPortraitParallax = parallax;
          portraitLandscape.style.translate = parallax;
        }
      }
    }
    if (horizontal && rangeScene && mEls) {
      // Auto-exit Detail Mode if user scrolls back before #range (towards #identity)
      if (isDetailMode && position < pLockX - width * 0.35) {
        isDetailMode = false;
        rangeScene.classList.remove('is-detail-mode', 'is-tno-live', 'is-cert-live');
        window.dispatchEvent(new CustomEvent('kcoffee:detail-state', {detail: {open: false}}));
        lastPApplied = -1; lastPhase = -1;
      }
      // Sequential entry: Watermark word rises letter-by-letter first, then Packshot & floating beans glide in
      if (!reduced.matches && pLockX > 0) {
        const approachP = position >= pLockX ? 1 : clamp((position - (pLockX - width * 0.86)) / (width * 0.86));
        const wmShow = isDetailMode || position > pLockX + 4 ? 1 : smoothstep(clamp((approachP - 0.08) / 0.64));
        const prodShow = isDetailMode || position >= pLockX - 2
          ? 1
          : smoothstep(clamp((approachP - 0.56) / 0.42));
        if (Math.abs(wmShow - lastWmShow) > 0.002) {
          lastWmShow = wmShow;
          rangeScene.style.setProperty('--wm-show', wmShow.toFixed(3));
        }
        if (Math.abs(prodShow - lastProdShow) > 0.002) {
          lastProdShow = prodShow;
          rangeScene.style.setProperty('--prod-show', prodShow.toFixed(3));
        }
      }
      if (immediate || Math.abs(smoothP - lastPApplied) > 0.0004) {
        lastPApplied = smoothP;
        if (!isDetailMode) {
          // Mode 1: Showcase 6 products centered on screen; scrolling cycles 01 -> 06
          if (mEls.pack && mEls.pack.style.transform) mEls.pack.style.removeProperty('transform');
          if (immediate || lastTnoVis !== 0) {
            lastTnoVis = 0;
            if (mEls.tno) {
              mEls.tno.style.opacity = '0';
              mEls.tno.style.transform = `translate3d(0,${(height * 0.18 + 24).toFixed(1)}px,0)`;
            }
          }
          if (immediate || lastCertVis !== 0) {
            lastCertVis = 0;
            if (mEls.cert) {
              mEls.cert.style.opacity = '0';
              mEls.cert.style.transform = 'translate3d(0,26px,0)';
            }
          }
          if (lastPhase !== 0) {
            lastPhase = 0;
            rangeScene.classList.remove('is-tno-live', 'is-cert-live');
            rangeRailDots.forEach((dot, i) => dot.classList.toggle('is-active', i === 0));
          }
          if (!immediate && pLockSpan > 0 && Math.abs(position - pLockX) < width * 0.35) {
            const idx = Math.min(5, Math.floor(clamp((smoothP - 0.08) / 0.92) * 6));
            if (idx !== lastShowcaseIdx) {
              const dir = idx >= lastShowcaseIdx ? 1 : -1;
              lastShowcaseIdx = idx;
              window.dispatchEvent(new CustomEvent('kcoffee:select-sku', {detail: {index: idx, dir, fromScroll: true}}));
            }
          }
        } else {
          // Mode 2: Detail Mode — 3 Không shown 100% immediately; scroll lifts 3 Không & reveals Chứng nhận
          if (mEls.pack && mEls.pack.style.transform) mEls.pack.style.removeProperty('transform');
          const tnoLift = smoothstep(clamp((smoothP - 0.12) / 0.30));
          lastTnoVis = 1;
          if (mEls.tno) {
            const yTno = (1 - tnoLift) * Math.min(36, height * 0.045);
            mEls.tno.style.opacity = '1';
            mEls.tno.style.transform = `translate3d(0,${yTno.toFixed(1)}px,0)`;
          }
          for (const {el} of tnoSteps) {
            el.style.opacity = '1';
            el.style.transform = 'translate3d(0,0,0)';
          }
          const certHeadIn = smoothstep(clamp((smoothP - 0.22) / 0.18));
          if (immediate || certHeadIn > 0 || lastCertVis !== 0) {
            lastCertVis = certHeadIn;
            if (mEls.cert) {
              mEls.cert.style.opacity = certHeadIn.toFixed(3);
              mEls.cert.style.transform = `translate3d(0,${((1 - certHeadIn) * 26).toFixed(1)}px,0)`;
            }
            for (const {el, step} of certSteps) {
              const s0 = 0.26 + step * 0.055;
              const v = smoothstep(clamp((smoothP - s0) / 0.12));
              el.style.opacity = v.toFixed(3);
              el.style.transform = `translate3d(0,${((1 - v) * 16).toFixed(1)}px,0)`;
            }
          }
          const phase = certHeadIn > 0.05 ? 2 : 1;
          if (phase !== lastPhase) {
            lastPhase = phase;
            rangeScene.classList.add('is-tno-live');
            rangeScene.classList.toggle('is-cert-live', phase === 2);
            rangeRailDots.forEach((dot, i) => dot.classList.toggle('is-active', i === phase));
          }
        }
      }
    }
    if (conceptRunway && conceptCards.length && !reduced.matches && (immediate || Math.abs(smoothConcept - lastConceptApplied) > 0.0004)) {
      lastConceptApplied = smoothConcept;
      // Act 1 (0.00 -> 0.24): Reveal forest valley background + shift UI to crisp white on dark scrim
      const bgP = smoothstep(clamp(smoothConcept / 0.24));
      if (conceptBg) {
        conceptBg.style.opacity = bgP.toFixed(3);
        conceptBg.style.transform = `scale(${(1.07 - bgP * 0.07).toFixed(4)})`;
      }
      const bgLive = bgP >= 0.35;
      if (conceptSticky && bgLive !== lastConceptBgLive) {
        lastConceptBgLive = bgLive;
        conceptSticky.classList.toggle('is-bg-live', bgLive);
      }
      // Act 2 (0.24 -> 1.00): 6 concept cards rise smoothly from bottom only after Act 1 finishes
      const cardsP = clamp((smoothConcept - 0.24) / 0.76);
      const vh = innerHeight || height;
      const count = conceptCards.length;
      const cardDur = 0.425;
      const stride = count > 1 ? (1 - cardDur) / (count - 1) : 0;
      for (let i = 0; i < count; i++) {
        const localP = clamp((cardsP - i * stride) / cardDur);
        const ch = conceptCardHeights[i] || vh * 0.42;
        const startY = vh * 1.12;
        const endY = -(ch + vh * 0.16);
        const y = startY + (endY - startY) * localP;
        const op = localP <= 0 || localP >= 1 ? 0 : Math.min(1, localP / 0.10, (1 - localP) / 0.10);
        const card = conceptCards[i];
        card.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`;
        card.style.opacity = op.toFixed(3);
      }
    }
    if (glassPanel && !reduced.matches && (immediate || Math.abs(smoothFooterP - lastFooterApplied) > 0.0004)) {
      lastFooterApplied = smoothFooterP;
      const eased = smoothstep(smoothFooterP);
      const fy = (1 - eased) * 24;
      const fop = 0.2 + 0.8 * smoothstep(clamp(smoothFooterP / 0.72));
      glassPanel.style.transform = `translate3d(0,${fy.toFixed(1)}px,0)`;
      glassPanel.style.opacity = fop.toFixed(3);
    }
    lastTime = time;

    const showingFooter = scrollY + height >= footerTop;
    if (showingFooter !== lastShowingFooter) {
      lastShowingFooter = showingFooter;
      root.classList.toggle('showing-footer', showingFooter);
    }
    const pastIntro = position >= bounds[0].length * (horizontal ? .8 : 1);
    if (pastIntro !== lastPastIntro) {
      lastPastIntro = pastIntro;
      root.classList.toggle('past-intro', pastIntro);
    }
    const scrollingH = horizontal && position > 8;
    if (scrollingH !== lastScrollingH) {
      lastScrollingH = scrollingH;
      root.classList.toggle('is-scrolling-h', scrollingH);
    }
    if (horizontal && activeOriginMode && galleryPanel) {
      const dx = position - lockX;
      const adx = Math.abs(dx);
      if (adx > width * 1.15) {
        closeOriginGallery();
      } else if (adx > 1) {
        const exitP = smoothstep(clamp(adx / (width * 0.62)));
        const fadeOut = (1 - exitP).toFixed(3);
        const blurPx = (exitP * 10).toFixed(1);
        const mapScale = (1 - exitP * 0.035).toFixed(4);
        const panelScale = (1 - exitP * 0.025).toFixed(4);
        galleryPanel.style.animation = 'none';
        galleryPanel.style.transform = `translate3d(${(-dx).toFixed(2)}px,0,0) scale(${mapScale})`;
        galleryPanel.style.opacity = fadeOut;
        galleryPanel.style.filter = `blur(${blurPx}px)`;
        if (regionPanel) {
          regionPanel.style.animation = 'none';
          regionPanel.style.transform = `scale(${panelScale})`;
          regionPanel.style.opacity = fadeOut;
          regionPanel.style.filter = `blur(${blurPx}px)`;
        }
        if (regionBackdrop) {
          regionBackdrop.style.opacity = fadeOut;
          if (adx > width * 0.25) regionBackdrop.classList.remove('is-visible');
          else if (selectedOriginKey) regionBackdrop.classList.add('is-visible');
        }
      } else {
        galleryPanel.style.removeProperty('transform');
        galleryPanel.style.removeProperty('opacity');
        galleryPanel.style.removeProperty('filter');
        if (regionPanel) {
          regionPanel.style.removeProperty('transform');
          regionPanel.style.removeProperty('opacity');
          regionPanel.style.removeProperty('filter');
        }
        if (regionBackdrop) {
          regionBackdrop.style.removeProperty('opacity');
          if (selectedOriginKey) regionBackdrop.classList.add('is-visible');
        }
      }
    }
    if (!immediate && position === lastPosApplied && smoothLock === lastLockApplied) return;
    lastPosApplied = position;
    lastLockApplied = smoothLock;
    if (horizontal) track.style.transform = 'translate3d(' + -position.toFixed(2) + 'px,0,0)';
    if (coverScene && horizontal && !reduced.matches && farmIndex >= 0 && bounds[farmIndex]) {
      const farmOff = bounds[farmIndex].offset;
      const pinX = Math.max(0, Math.min(position, farmOff));
      const nextPin = pinX.toFixed(2);
      if (nextPin !== lastCoverPin) {
        lastCoverPin = nextPin;
        coverScene.style.transform = pinX > 0 ? `translate3d(${nextPin}px,0,0)` : '';
      }
    } else if (coverScene && lastCoverPin) {
      lastCoverPin = '';
      coverScene.style.removeProperty('transform');
    }
    if (rangeScene && horizontal && !reduced.matches && peopleIndex >= 0 && bounds[peopleIndex]) {
      const peopleOff = bounds[peopleIndex].offset;
      const pinX = Math.max(0, Math.min(position - pLockX, Math.max(0, peopleOff - pLockX)));
      const nextPin = pinX.toFixed(2);
      if (nextPin !== lastRangePin) {
        lastRangePin = nextPin;
        if (pinX > 0) {
          const span = Math.max(1, peopleOff - pLockX);
          const t = Math.min(1, pinX / span);
          const blurPx = (t * 8).toFixed(2);
          const bright = (1 - t * 0.55).toFixed(3);
          rangeScene.style.transform = `translate3d(${nextPin}px,0,0)`;
          rangeScene.style.filter = `blur(${blurPx}px) brightness(${bright})`;
        } else {
          rangeScene.style.transform = '';
          rangeScene.style.removeProperty('filter');
        }
      }
    } else if (rangeScene && lastRangePin) {
      lastRangePin = '';
      rangeScene.style.removeProperty('transform');
      rangeScene.style.removeProperty('filter');
    }
    let nextActive = 0;
    const extent = horizontal ? width : height;
    for (let index = 0; index < bounds.length; index++) {
      const {offset, length} = bounds[index];
      const leading = offset - position;
      if (leading <= extent * .4) nextActive = index;
      // Only apply parallax directly to #farm image while on screen (zero section-wide CSS var cascade!).
      if (horizontal && !reduced.matches && index === farmIndex && farmImg && leading > -length && leading < width) {
        const off = Math.max(-1, Math.min(1, leading / extent));
        const tx = Math.max(-9, Math.min(9, off * -12 + 4)).toFixed(2);
        if (tx !== lastFarmTx) {
          lastFarmTx = tx;
          farmImg.style.transform = `translate3d(${tx}%,0,0) scale(1.2)`;
        }
      }
    }
    if (originLinePath && farmIndex >= 0 && bounds[farmIndex]) {
      let originP = 1;
      if (!reduced.matches) {
        if (horizontal) {
          const farmOff = bounds[farmIndex].offset;
          const startPos = Math.max(4, width * 0.03);
          const spanPos = Math.max(1, farmOff * 0.70 - startPos);
          originP = clamp((position - startPos) / spanPos);
        } else {
          const farmRect = scenes[farmIndex].getBoundingClientRect();
          originP = clamp((height * 0.85 - farmRect.top) / Math.max(1, farmRect.height * 0.72));
        }
      }
      if (immediate || Math.abs(originP - lastOriginP) > 0.001) {
        lastOriginP = originP;
        const dashP = smoothstep(clamp(originP / 0.15));
        const lineP = clamp((originP - 0.11) / 0.87);
        if (originDashReveal) originDashReveal.style.strokeDashoffset = (1 - dashP).toFixed(4);
        originLinePath.style.strokeDashoffset = (1 - lineP).toFixed(4);
        const STEP_STARTS = [0.16, 0.38, 0.60, 0.78];
        for (let s = 0; s < originIcons.length; s++) {
          const sv = smoothstep(clamp((originP - STEP_STARTS[s]) / 0.14));
          originIcons[s].style.opacity = sv.toFixed(3);
          if (originLabels[s]) originLabels[s].style.opacity = sv.toFixed(3);
        }
      }
    }
    if (activeIndex !== nextActive) {
      scenes[activeIndex]?.classList.remove('is-active');
      scenes[nextActive].classList.add('is-active');
      activeIndex = nextActive;
    }

    if (reduced.matches) return;
    const LOCK_STEPS = {
      'm1': [0.02, 0.22],
      'm2': [0.18, 0.38],
      '1': [0.34, 0.56],
      '2': [0.52, 0.74],
      '3': [0.68, 0.86],
      '3b': [0.74, 0.92],
      '4': [0.86, 0.99],
    };
    for (let i = 0; i < reveals.length; i++) {
      const entry = reveals[i];
      const {node, lineNode, axis, kind, distance: offset, delay} = entry;
      const lockStep = node.dataset.lockStep;
      let v;
      if (horizontal && lockStep && LOCK_STEPS[lockStep]) {
        const [s0, s1] = LOCK_STEPS[lockStep];
        v = smoothstep(clamp((smoothLock - s0) / (s1 - s0)));
      } else {
        const lead = offset - (axis === 'x' ? position : scrollY);
        const screen = axis === 'x' ? width : height;
        const range = kind === 'photo' || kind === 'inset' ? .76 : .42;
        const from = kind === 'photo' || kind === 'inset' ? 1.02 : 1.05;
        v = smoothstep(clamp((from - lead / screen - delay) / range));
      }
      const q = v < 0.004 ? 0 : v > 0.996 ? 1 : Math.round(v * 200) / 200;
      if (q === entry.lastVal && !immediate) continue;
      entry.lastVal = q;
      if (kind === 'line' && lineNode) {
        lineNode.style.opacity = q;
        lineNode.style.transform = q === 1 ? 'none' : `translate3d(0,${((1 - q) * 90).toFixed(1)}%,0)`;
      } else if (kind === 'tone') {
        node.style.opacity = (0.28 + 0.72 * q).toFixed(3);
      } else {
        node.style.setProperty('--show', q.toFixed(3));
      }
    }
  }

  function scrollYForX(x) {
    if (!distance || !baseTravel) return start;
    const raw = baseTravel * clamp(x / distance);
    let extra = 0;
    if (lockSpan > 0 && x > lockX + 1) extra += lockSpan;
    if (vLockSpan > 0 && x > vLockX + 1) extra += vLockSpan;
    if (pLockSpan > 0 && x > pLockX + 1) extra += pLockSpan;
    return start + raw + extra;
  }

  function goToScene(scene, instant = false) {
    if (!horizontal || !distance) return;
    const idx = scenes.indexOf(scene);
    let targetTop;
    if (idx === storyIndex && lockSpan > 0) {
      targetTop = start + lockScrollStart + lockSpan * 0.96;
    } else if (vLockSpan > 0 && (idx === peopleIndex || portraitInner.contains(scene))) {
      const offset = idx === peopleIndex ? 0 :
        scene.getBoundingClientRect().top - portraitInner.getBoundingClientRect().top - 80;
      targetTop = start + vLockScrollStart + Math.max(0, Math.min(vMaxScroll, offset));
    } else {
      targetTop = scrollYForX(bounds[idx].offset);
    }
    scrollTo({top: targetTop, behavior: 'instant'});
    if (instant) draw(performance.now(), true);
    else requestDraw();
  }
  // Leave the detail reader's hashes and native vertical anchors to the page.
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    const scene = byHash.get(link?.hash);
    if (!scene) return;
    if (reader.open) reader.close();
    if (!horizontal) return;
    if (link.classList.contains('skip')) scene.focus({preventScroll:true});
    event.preventDefault();
    const oldURL = location.href;
    if (location.hash !== link.hash) {
      history.pushState(null, '', link.hash);
      window.dispatchEvent(new HashChangeEvent('hashchange', {oldURL, newURL: location.href}));
    }
    goToScene(scene);
  });

  window.addEventListener('hashchange', event => {
    if (!event.isTrusted) return;
    const scene = byHash.get(location.hash);
    const previous = new URL(event.oldURL).hash;
    if (!scene || document.getElementById(previous.slice(1))?.closest('#reader')) return;
    requestAnimationFrame(() => goToScene(scene, true));
  });

  track.addEventListener('focusin', event => {
    if (!horizontal || !event.target.matches(':focus-visible')) return;
    const scene = event.target.closest('[data-scene]');
    const rect = event.target.getBoundingClientRect();
    if (portraitInner?.contains(event.target) &&
        (rect.left < 0 || rect.right > width || rect.top < 0 || rect.bottom > height)) {
      goToScene(event.target, true);
    } else if (scene && (rect.left < 0 || rect.right > width)) {
      goToScene(scene, true);
    }
  });

  window.addEventListener('keydown', event => {
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!direction || !horizontal || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return;
    if (document.querySelector('dialog[open]') || event.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if (scrollY < start || scrollY > start + travel + 1) return;
    const stops = scenes.map((scene, index) =>
      snapPoints.find(point => point.id === scene.id)?.y ?? scrollYForX(bounds[index].offset)
    );
    const index = direction > 0
      ? stops.findIndex(y => y > scrollY + 2)
      : stops.findLastIndex(y => y < scrollY - 2);
    if (index >= 0) {
      event.preventDefault();
      goToScene(scenes[index], true);
    }
  });

  const resize = new ResizeObserver(measure);
  resize.observe(track);
  if (portraitInner) resize.observe(portraitInner);
  if (conceptRunway) resize.observe(conceptRunway);
  const resourcesEl = document.querySelector('#resources') || glassFooter;
  if (resourcesEl) resize.observe(resourcesEl);
  window.addEventListener('scroll', requestDraw, {passive: true});
  window.addEventListener('kcoffee:align', event => {
    if (!horizontal || !distance) return;
    const id = event.detail?.id;
    const pt = snapPoints.find(p => p.id === id);
    if (pt) window.scrollTo({top: pt.y, behavior: 'smooth'});
  });
  window.addEventListener('kcoffee:refresh-range', refreshRangeSteps);
  window.addEventListener('kcoffee:set-detail', event => {
    if (!rangeScene) return;
    const open = !!event.detail?.open;
    const idx = Math.max(0, Math.min(5, Number(event.detail?.index ?? lastShowcaseIdx)));
    isDetailMode = open;
    lastShowcaseIdx = idx;
    rangeScene.classList.toggle('is-detail-mode', open);
    if (horizontal && pLockSpan > 0) {
      const targetP = open ? 0.04 : (idx + 0.5) / 6;
      scrollTo({top: start + pLockScrollStart + pLockSpan * targetP, behavior: 'instant'});
      position = pLockX;
      smoothP = targetP;
    }
    lastPApplied = -1;
    lastPhase = -1;
    draw(performance.now(), true);
  });
  window.addEventListener('kcoffee:sync-sku-scroll', event => {
    const idx = Math.max(0, Math.min(5, Number(event.detail?.index ?? 0)));
    lastShowcaseIdx = idx;
    if (!isDetailMode && horizontal && pLockSpan > 0 && Math.abs(position - pLockX) < width * 0.35) {
      const targetP = (idx + 0.5) / 6;
      scrollTo({top: start + pLockScrollStart + pLockSpan * targetP, behavior: 'instant'});
      smoothP = targetP;
      lastPApplied = -1;
    }
  });
  window.addEventListener('kcoffee:jump-pprog', event => {
    if (!horizontal || !pLockSpan) return;
    const prog = clamp(Number(event.detail?.progress ?? 0));
    window.scrollTo({top: start + pLockScrollStart + pLockSpan * prog, behavior: 'smooth'});
  });
  window.addEventListener('resize', measure);
  window.addEventListener('pageshow', event => {
    if (event.persisted) measure();
  });
  reduced.addEventListener('change', measure);
  document.fonts.ready.then(measure);
  for (const btn of storyTriggers) {
    btn.addEventListener('click', () => openOriginGallery(btn.dataset.originPanel));
  }
  galleryPanel?.querySelector('[data-gallery-close]')?.addEventListener('click', closeOriginGallery);
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && activeOriginMode) closeOriginGallery();
  });

  measure();

  async function playIntro() {
    const isAtCover = () => (!location.hash || location.hash === '#p01') && scrollY < 2;
    const scene = byHash.get(location.hash);
    if (reduced.matches || !isAtCover() || typeof Element.prototype.animate !== 'function') {
      if (scene && scene.id !== 'p01') requestAnimationFrame(() => goToScene(scene, true));
      return;
    }

    const prelude = document.querySelector('.prelude');
    const counter = prelude.querySelector('.percent');
    const cover = document.querySelector('.cover');
    const hero = document.querySelector('#farm .land');
    const visited = cover.querySelectorAll('[data-intro]');
    const stamp = [...prelude.querySelector('.stamp').children];
    const marks = [...cover.querySelectorAll('.home-link .brand-mark, .sign')];
    const animations = [];
    const listen = new AbortController();
    const ease = 'cubic-bezier(.22,1,.36,1)';
    let introFrame = 0;
    let restoreParagraph = () => {};
    let finished = false;

    function animate(node, keyframes, duration, delay = 0, easing = ease) {
      const animation = node.animate(keyframes, {duration, delay, easing, fill:'both'});
      animations.push(animation);
      return animation;
    }

    function finish() {
      if (finished) return;
      finished = true;
      listen.abort();
      cancelAnimationFrame(introFrame);
      for (const animation of animations) animation.cancel();
      prelude.hidden = true;
      restoreParagraph();
      root.classList.remove('intro-playing', 'intro-opening');
      for (const node of visited) node.style.removeProperty('visibility');
      measure();
    }

    for (const type of ['wheel', 'pointerdown', 'keydown', 'hashchange', 'resize']) {
      window.addEventListener(type, finish, {once:true, passive:true, signal:listen.signal});
    }
    window.addEventListener('scroll', () => {
      if (scrollY >= 2) finish();
    }, {passive:true, signal:listen.signal});
    reduced.addEventListener('change', finish, {once:true, signal:listen.signal});
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) finish();
    }, {signal:listen.signal});

    prelude.hidden = false;
    root.classList.add('intro-playing');
    for (const node of visited) node.style.visibility = 'hidden';
    const brandMark = stamp[0];
    animate(brandMark, {clipPath: ['inset(0 100% 0 0)', 'inset(0 0 0 0)']}, 680);
    let glyphIndex = 0;
    for (const line of prelude.querySelectorAll('.stamp-sign > *')) {
      for (const glyph of splitGlyphs(line, true)) {
        animate(glyph, {translate:['115% 0','0 0']}, 530, 230 + glyphIndex++ * 40);
      }
    }

    const begin = performance.now();
    const heroImg = hero?.querySelector('img');
    const loaded = Promise.allSettled([heroImg?.decode?.(), document.fonts.ready]);
    let ready = false;
    loaded.then(() => { ready = true; });
    await new Promise(resolve => {
      listen.signal.addEventListener('abort', resolve, {once:true});
      function count(time) {
        const elapsed = Math.max(0, time - begin);
        const done = elapsed >= 1150 && (ready || elapsed >= 2150);
        const progress = done ? 100 : Math.min(96, Math.floor(100 * elapsed / 1150));
        counter.textContent = progress + '%';
        prelude.style.setProperty('--loaded', progress / 100);
        if (done) resolve();
        else introFrame = requestAnimationFrame(count);
      }
      introFrame = requestAnimationFrame(count);
    });
    if (finished) return;

    // Hand off the center signature to its final positions over the cover.
    root.classList.add('intro-opening');
    const destinations = marks.map(mark => mark.getBoundingClientRect());
    stamp.forEach((line, index) => {
      const origin = line.getBoundingClientRect();
      const end = destinations[index];
      animate(line, {
        translate: ['0 0', (end.left - origin.left) + 'px ' + (end.top - origin.top) + 'px'],
        scale: [1, end.width / origin.width]
      }, 1060, 0, 'cubic-bezier(.7,0,.17,1)');
    });
    animate(counter, {opacity:[1,0], translate:['0 0','0 30%']}, 280, 90);
    animate(prelude.querySelector('.prelude-surface'), {opacity:[1,0]}, 360, 360);
    if (horizontal && hero) {
      animate(hero, {clipPath:['inset(0 0 0 20vw)','inset(0 0 0 0)']}, 1180, 935);
      const heroImgAnim = hero.querySelector(':scope > img');
      if (heroImgAnim) animate(heroImgAnim, {translate:['9% 0','0 0'], scale:[1.045,1]}, 1250, 690);
    }
    const titles = [...cover.querySelectorAll('[data-intro="title"]')];
    titles.forEach((line, index) => {
      line.style.removeProperty('visibility');
      const origin = index % 2 ? '-117%' : '117%';
      for (const [letter, glyph] of splitGlyphs(line).entries()) {
        animate(glyph, {translate:['0 ' + origin,'0 0']}, 640, 785 + index * 60 + letter * 28);
      }
    });
    const paragraph = cover.querySelector('.cover-copy p');
    const original = paragraph.firstChild;
    const range = document.createRange();
    const lines = [];
    let lineTop = null;
    for (const word of original.textContent.matchAll(/\S+\s*/gu)) {
      range.setStart(original, word.index);
      range.setEnd(original, word.index + word[0].trimEnd().length);
      const top = range.getBoundingClientRect().top;
      if (top !== lineTop) {
        lines.push('');
        lineTop = top;
      }
      lines[lines.length - 1] += word[0];
    }
    if (lines.length) {
      paragraph.replaceChildren();
      paragraph.style.removeProperty('visibility');
      lines.forEach((text, index) => {
        const mask = document.createElement('span');
        mask.className = 'intro-line-mask';
        const line = document.createElement('span');
        line.textContent = text.trimEnd() + (index === lines.length - 1 ? '' : ' ');
        mask.append(line);
        paragraph.append(mask);
        animate(line, {translate:['0 116%','0 0']}, 520, 1200 + index * 78);
      });
      restoreParagraph = () => paragraph.replaceChildren(original);
    }
    const supporting = [...cover.querySelectorAll('[data-intro="line"]:not(p), [data-intro="menu"]')];
    supporting.forEach((node, index) => {
      node.style.removeProperty('visibility');
      animate(node, {opacity:[0,1], translate:['0 80%','0 0']}, 580, 1100 + index * 58);
    });

    await Promise.allSettled(animations.map(animation => animation.finished));
    finish();
  }

  playIntro();
})();
