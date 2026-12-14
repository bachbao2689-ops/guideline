'use strict';
const reader = document.querySelector('#reader');
const directory = document.querySelector('#directory');
const chapters = [...reader.querySelectorAll('.panel')];
const search = directory.querySelector('input');
const normalize = s => s.toLowerCase().normalize('NFD').replace(/\p{Mark}/gu,'').replaceAll('đ','d');
const entries = chapters.map(panel => {
  const link = document.createElement('a');
  link.href = '#' + panel.id;
  link.textContent = panel.dataset.title;
  directory.querySelector('nav').append(link);
  return {link, text:normalize(link.textContent+' '+panel.textContent)};
});
function filterEntries() {
  const phrase = normalize(search.value.trim());
  for (const {link,text} of entries) link.hidden = !text.includes(phrase);
  directory.querySelector('p').hidden = entries.some(entry => !entry.link.hidden);
}
search.addEventListener('input',filterEntries);
search.addEventListener('keydown',event => {
  if(event.key === 'Enter') entries.find(entry => !entry.link.hidden)?.link.click();
});

// Keep the scroll position of the story while the reader owns the current hash.
let returnHash = '';
let returnFocus;
function route() {
  const current = [directory,...chapters].find(el => '#'+el.id === location.hash);
  if (!current) {
    if (reader.open) {
      reader.close();
      returnFocus?.focus({preventScroll:true});
    }
    returnHash = location.hash;
    return;
  }
  if (!reader.open) returnFocus = document.activeElement;
  document.body.classList.remove('pointer');
  for (const panel of [directory,...chapters]) panel.hidden = panel !== current;
  reader.querySelector('h2').textContent = current.dataset.title || 'K COFFEE / 2026';
  if (!reader.open) reader.showModal();
  reader.scrollTop = 0;
  reader.querySelector('#copy-toast').hidden = true;
  if (current === directory) {
    search.value = '';
    filterEntries();
    search.focus({preventScroll:true});
  } else document.querySelector('#dismiss').focus({preventScroll:true});
}
function dismiss() {
  history.replaceState(null,'',location.pathname+location.search+returnHash);
  route();
}
reader.addEventListener('cancel',e => { e.preventDefault(); dismiss(); });
reader.addEventListener('click',e => {
  if(e.target !== reader) return;
  const b=reader.getBoundingClientRect();
  if(e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom) dismiss();
});
document.querySelector('#dismiss').addEventListener('click',dismiss);
addEventListener('hashchange',route);
route();

for (const link of document.querySelectorAll('.roll')) {
  const label = document.createElement('span');
  label.textContent = label.dataset.label = link.textContent;
  label.setAttribute('aria-hidden','true');
  const clip = document.createElement('span');
  clip.className = 'roller';
  clip.append(label);
  link.setAttribute('aria-label',link.textContent);
  link.replaceChildren(clip);
}
// The programme is still usable with native links, keyboard and browser history.
const navLinks = [...document.querySelectorAll('.mast nav a')];
const chaptersInView = new IntersectionObserver(entries => {
  const entry = entries.find(e => e.isIntersecting);
  if (!entry) return;
  for(const a of navLinks) {
    if(a.hash === '#'+entry.target.id) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
},{rootMargin:'-32% 0px -65% 0px'});
for (const section of document.querySelectorAll('main > section,footer')) chaptersInView.observe(section);

const dot = document.querySelector('#dot');
addEventListener('pointermove',e => {
  document.body.classList.toggle('pointer', e.pointerType==='mouse' && !reader.open);
  dot.style.translate=e.clientX+'px '+e.clientY+'px';
},{passive:true});
document.documentElement.addEventListener('pointerleave',()=>document.body.classList.remove('pointer'));

const VOLS = [
  { p: 85, t: 15, tag: 'NẤC 01 · BRAND BOOK / PROFILE', h: 'NGUYÊN CHẤT TỪ SƠN LA.', sub: '3 vùng trồng bền vững · 8 nhà máy hiện đại · 120+ quốc gia.', rule: 'Tĩnh (Brand Book / Profile): 85% ảnh thực tế · 15% chữ Barlow nhỏ · tối đa khoảng thở.', scrim: 'linear-gradient(180deg, rgba(10,19,36,0.18) 0%, rgba(10,19,36,0.72) 100%)' },
  { p: 70, t: 30, tag: 'NẤC 02 · SOCIAL / STORYTELLING', h: 'CÀ PHÊ NGUYÊN CHẤT 3 KHÔNG.', sub: 'Không màu hoá học · Không mùi gây hại · Không độn bắp, đậu nành.', rule: 'Ấm (Social / Storytelling): 70% ảnh đời sống & pha chế · 30% Headline Barlow nổi bật.', scrim: 'linear-gradient(90deg, rgba(26,54,104,0.82) 0%, rgba(26,54,104,0.2) 70%)' },
  { p: 55, t: 45, tag: 'NẤC 03 · SHOPEE / TIKTOK SHOP', h: 'CHUẨN XUẤT KHẨU 120 NƯỚC', sub: '3 KSP: 100% Nguyên Chất · 3 Không · Giao Nhanh Shopee Mall', rule: 'Mạnh (Shopee / TikTok Shop): Nền ảnh sạch · đẩy tương phản Barlow cho Main Tagline & 3 KSP trong Safe Zone.', scrim: 'linear-gradient(90deg, rgba(26,54,104,0.92) 0%, rgba(26,54,104,0.38) 78%)' },
];
document.querySelectorAll('#vol-btns [data-vol]').forEach(btn => {
  btn.addEventListener('click', () => {
    const v = VOLS[Number(btn.dataset.vol)];
    document.querySelectorAll('#vol-btns [data-vol]').forEach(b => b.classList.toggle('is-active', b === btn));
    document.getElementById('vol-bar').style.gridTemplateColumns = `${v.p}% ${v.t}%`;
    document.getElementById('vol-tag').textContent = v.tag;
    document.getElementById('vol-h').textContent = v.h;
    document.getElementById('vol-sub').textContent = v.sub;
    document.getElementById('vol-rule').textContent = v.rule;
    document.getElementById('vol-scrim').style.background = v.scrim;
  });
});
const lhBtn = document.getElementById('logo-hide-btn');
const dLogo = document.getElementById('dial-logo');
if (lhBtn && dLogo) {
  let visible = true;
  lhBtn.addEventListener('click', () => { visible = !visible; dLogo.hidden = !visible; lhBtn.textContent = visible ? 'Ẩn Logo' : 'Hiện Logo'; });
}

document.querySelectorAll('#logo-sandbox .bg-navy').forEach(c => c.dataset.original='navy');
document.querySelectorAll('#logo-bg-switch [data-bg]').forEach(btn => {
  btn.addEventListener('click', () => {
    const bg = btn.dataset.bg;
    document.querySelectorAll('#logo-bg-switch [data-bg]').forEach(b => b.classList.toggle('is-active', b === btn));
    document.querySelectorAll('#logo-sandbox .logo-canvas').forEach(c => {
      c.classList.remove('bg-navy', 'bg-photo');
      if (bg === 'navy' || (bg === 'default' && c.dataset.original === 'navy')) c.classList.add('bg-navy');
      if (bg === 'photo') c.classList.add('bg-photo');
    });
  });
});

const toast = document.getElementById('copy-toast');
let toastT;
document.querySelectorAll('[data-copy]').forEach(btn => {
  btn.addEventListener('click',async () => {
    const hex = btn.dataset.copy;
    try {
      await navigator.clipboard.writeText(hex);
      toast.textContent = 'Đã sao chép '+hex;
    } catch {
      toast.textContent = 'Hãy sao chép thủ công '+hex;
    }
    toast.hidden=false;
    clearTimeout(toastT);
    toastT=setTimeout(()=>{toast.hidden=true;},2300);
  });
});
const ttIn = document.getElementById('tt-input');
const setTT = val => { const t = val || 'NGUYÊN CHẤT TỪ VÙNG TRỒNG'; document.getElementById('tt-48').textContent = t; document.getElementById('tt-25').textContent = t; document.getElementById('tt-12').textContent = t; };
ttIn?.addEventListener('input', e => setTT(e.target.value));
document.getElementById('tt-reset')?.addEventListener('click', () => { ttIn.value = 'NGUYÊN CHẤT TỪ VÙNG TRỒNG — 100% CÀ PHÊ THẬT'; setTT(ttIn.value); });

const TNO_MAP = { primary: 'assets/pptx/image43.png', english: 'assets/pptx/image38.png', bilingual: 'assets/pptx/image42.png', custom: 'assets/pptx/image52.png' };
document.querySelectorAll('#tno-btns [data-tno]').forEach(btn => {
  btn.addEventListener('click', () => { document.querySelectorAll('#tno-btns [data-tno]').forEach(b => b.classList.toggle('is-active', b === btn)); document.getElementById('tno-img').src = TNO_MAP[btn.dataset.tno]; });
});
const CERT_MAP = {
  roast: { img: 'assets/pptx/image45.png', list: ['ESG', 'Rainforest Alliance', 'BRCGS', '4C', 'FDA', 'HACCP', 'ISO 14064', 'ISO 50001', 'Sedex'] },
  filter: { img: 'assets/pptx/image46.png', list: ['ESG', 'Rainforest Alliance', 'BRCGS', '4C', 'FDA', 'HACCP', 'ISO 14064', 'Sedex'] },
  instant: { img: 'assets/pptx/image49.png', list: ['Halal (HCA)', 'BRCGS', 'FDA', 'HACCP', 'ISO 14064', 'ISO 50001'] },
  cascara: { img: 'assets/pptx/image51.png', list: ['ESG', 'Rainforest Alliance', 'BRCGS', 'FDA', 'HACCP'] },
  giftset: { img: 'assets/pptx/image61.png', list: ['ESG', 'Rainforest Alliance', 'BRCGS', '4C', 'FDA', 'HACCP', 'Sedex'] },
  pepper: { img: 'assets/pptx/image63.png', list: ['ESG', 'Halal (HCA)', 'BRCGS', 'FDA', 'HACCP', 'ISO 14064', 'Sedex'] },
};
const renderCert = k => { const c = CERT_MAP[k]; document.getElementById('cert-img').src = c.img; document.getElementById('cert-pills').innerHTML = c.list.map(x => `<span class="cert-pill">✓ ${x}</span>`).join(''); };
renderCert('roast');
document.querySelectorAll('#cert-btns [data-cline]').forEach(btn => {
  btn.addEventListener('click', () => { document.querySelectorAll('#cert-btns [data-cline]').forEach(b => b.classList.toggle('is-active', b === btn)); renderCert(btn.dataset.cline); });
});

const SP_FMTS = {
  vertical: { cls: 'shopee-v', bg: 'assets/clean/cherries-clean.jpg', bot: '9.1%', note: 'Homepage Dọc 531×792px (1 Brand) · Main ≤6 từ (35–60pt) · ≤3 KSP cách đáy 72px · <250KB.' },
  horizontal: { cls: 'shopee-w', bg: 'assets/clean/overview-1.jpg', bot: '20%', note: 'Homepage Ngang 1200×360px (1 Brand & Co-Brand) · Đủ 8 vùng cố định · <250KB.' },
  category: { cls: 'shopee-w', bg: 'assets/clean/overview-1.jpg', bot: '20%', note: 'Category Banner 1200×360px (Shopee Mall App & PC) · ≤3 KSP cách đáy 72px · CTA không bắt buộc.' },
};
let spSz = true;
document.getElementById('sp-sz-btn')?.addEventListener('click', e => { spSz = !spSz; document.getElementById('sp-sz-layer').hidden = !spSz; e.currentTarget.textContent = spSz ? 'Safe Zone: BẬT' : 'Safe Zone: TẮT'; e.currentTarget.classList.toggle('is-active', spSz); });
document.querySelectorAll('#sp-fmt-btns [data-sfmt]').forEach(btn => {
  btn.addEventListener('click', () => {
    const f = SP_FMTS[btn.dataset.sfmt];
    document.querySelectorAll('#sp-fmt-btns [data-sfmt]').forEach(b => b.classList.toggle('is-active', b === btn));
    document.getElementById('sp-canvas').className = f.cls;
    document.getElementById('sp-bg').src = f.bg;
    document.getElementById('sp-ksp').style.bottom = f.bot;
    document.getElementById('sp-bot').style.height = f.bot;
    document.getElementById('sp-note').textContent = f.note;
  });
});

const TT_MODES = [
  { bot: 24, r: 16, anc: false, img: 'assets/pptx/image71.png', cap: 'K COFFEE nguyên chất 3 Không — chuẩn xuất khẩu 120 nước.', note: 'Vùng xanh rộng nhất (~65%). Giữ caption bán hàng ngắn, đưa bằng chứng vào thẳng video.' },
  { bot: 29, r: 16, anc: false, img: 'assets/pptx/image73.png', cap: 'K COFFEE nguyên chất 3 Không — chuẩn xuất khẩu 120 nước.\nRang mộc từ vùng trồng Sơn La, Đắk Lắk, Lâm Đồng.', note: 'Vùng đáy che ~29%. Đẩy nhẹ Product & USP lên vùng giữa trên.' },
  { bot: 34, r: 17, anc: false, img: 'assets/pptx/image74.png', cap: 'K COFFEE nguyên chất 3 Không — chuẩn xuất khẩu 120 nước.\nRang mộc từ Sơn La, Đắk Lắk, Lâm Đồng.\nƯu đãi Freeship hôm nay tại gian hàng chính hãng.', note: 'Vùng đáy che ~34%. Cấm đặt giá deal/CTA ở nửa dưới khung.' },
  { bot: 43, r: 18, anc: true, img: 'assets/pptx/image78.png', cap: 'K COFFEE nguyên chất 3 Không — chuẩn xuất khẩu 120 nước.\n3 vùng trồng & 8 nhà máy hiện đại Phúc Sinh.\nĐặt ngay K COFFEE Filter chính hãng.\n#KCOFFEE #PhucSinh', note: 'Vùng đáy bị thu hẹp mạnh (~43% bị che bởi Product Anchor + 4 dòng caption). Bắt buộc bố cục lại toàn bộ khung.' },
];
let ttRef = false;
document.getElementById('tt-ref-btn')?.addEventListener('click', e => { ttRef = !ttRef; document.getElementById('tt-pptx-img').hidden = !ttRef; document.getElementById('tt-phone').hidden = ttRef; e.currentTarget.textContent = ttRef ? 'Về mô phỏng tương tác' : 'Xem Overlay PPTX gốc'; e.currentTarget.classList.toggle('is-active', ttRef); });
document.querySelectorAll('#tt-btns [data-tt]').forEach(btn => {
  btn.addEventListener('click', () => {
    const m = TT_MODES[Number(btn.dataset.tt)];
    const gPct = 100 - 11 - m.bot;
    document.querySelectorAll('#tt-btns [data-tt]').forEach(b => b.classList.toggle('is-active', b === btn));
    document.getElementById('tt-pct').textContent = `~${gPct}% CHIỀU CAO`;
    document.getElementById('tt-note').textContent = m.note;
    document.getElementById('tt-pptx-img').src = m.img;
    const g = document.getElementById('tt-green'); g.style.bottom = `${m.bot}%`; g.style.right = `${m.r}%`;
    document.getElementById('tt-gtag').textContent = `GREEN ZONE (~${gPct}%)`;
    const r = document.getElementById('tt-right'); r.style.bottom = `${m.bot}%`; r.style.width = `${m.r}%`;
    document.getElementById('tt-bot').style.height = `${m.bot}%`;
    document.getElementById('tt-anc').hidden = !m.anc;
    document.getElementById('tt-cap').textContent = m.cap;
    document.getElementById('tt-blk').textContent = `VÙNG CHE ${m.bot}% — KHÔNG HARD-CODE GIÁ/CTA`;
  });
});

// Expose the same state to keyboard and screen-reader users as the visual switches.
for (const row of reader.querySelectorAll('.pill-row')) {
  const sync = () => row.querySelectorAll('button').forEach(btn => {
    btn.setAttribute('aria-pressed',String(btn.classList.contains('is-active')));
  });
  row.addEventListener('click',sync);
  sync();
}
