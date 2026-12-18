(() => {
 const banner=document.querySelector('#creative-banner');
 if(!banner)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 banner.querySelectorAll('[data-banner-intro]').forEach((el,i)=>el.style.setProperty('--i',i));
 const observer=new IntersectionObserver(([entry])=>{
  if(entry.isIntersecting){if(!reduced.matches)banner.classList.add('is-entered');observer.disconnect()}
 },{threshold:.15});
 observer.observe(banner);
})();
