/* FRIEND RIDE first-run splash + four-step onboarding. No auth or service workflow changes. */
(function(){
  'use strict';
  const KEY='fr_onboarding_completed_v1';
  const LOGO='./friendride-logo.svg';
  const slides=[
    {kicker:'RIDE WITH CONFIDENCE',title:'Your journey starts here',desc:'Book Bike, Auto or Car rides. Discover shared rides and convenient local travel in one place.',art:'🚕',chips:['Bike','Auto','Car','Shared Ride']},
    {kicker:'DELIVERY MADE SIMPLE',title:'Send and receive with ease',desc:'Food, cycle delivery, parcels and goods delivery — request local delivery from one app.',art:'🛵',chips:['Cycle Delivery','Food','Parcel','Goods']},
    {kicker:'SHOP YOUR NEIGHBOURHOOD',title:'Local stores, one app',desc:'Explore nearby stores, everyday shopping, store offers and coupons from local businesses.',art:'🛍️',chips:['Friend Mart','Local Stores','Coupons','Offers']},
    {kicker:'HELP FOR EVERYDAY NEEDS',title:'Services beyond travel',desc:'Find home services, beauty and makeover, catering, DJ, sound and lights for your needs.',art:'🧰',chips:['Home Services','Beauty','Catering','DJ & Events']}
  ];
  function make(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
  function render(){
    if(document.getElementById('frWelcomeFlow'))return;
    let index=-1;
    const root=make('div');root.id='frWelcomeFlow';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','FRIEND RIDE welcome');
    const screen=make('div','frw-screen');
    const top=make('div','frw-top');const progress=make('div','frw-progress');top.appendChild(progress);
    const content=make('div','frw-content');
    const footer=make('footer','frw-footer','FRIENDRIDE TECHNOLOGIES PVT LTD');
    const actions=make('div','frw-actions');
    const skip=make('button','frw-skip','Skip');skip.type='button';
    const next=make('button','frw-next','Continue →');next.type='button';
    actions.append(skip,next);screen.append(top,content,footer,actions);root.appendChild(screen);document.body.appendChild(root);
    document.body.dataset.frWelcomeOpen='1';
    function finish(){
      try{localStorage.setItem(KEY,'1');}catch(_e){}
      root.remove();delete document.body.dataset.frWelcomeOpen;
      const launcher=document.getElementById('roleLauncher');
      if(launcher){launcher.classList.remove('hide');launcher.classList.add('show');}
    }
    function showSplash(){
      index=-1;screen.className='frw-screen frw-splash';top.hidden=true;actions.hidden=true;footer.textContent='FRIENDRIDE TECHNOLOGIES PVT LTD';
      content.innerHTML='';
      const wrap=make('div','frw-logo-wrap');const logo=make('img','frw-logo');logo.src=LOGO;logo.alt='FRIEND RIDE logo';wrap.appendChild(logo);
      const kicker=make('div','frw-kicker','WELCOME TO');kicker.style.color='#f4a06b';
      const title=make('h1','frw-title','FRIEND RIDE');title.style.color='#fff';
      const tagline=make('p','frw-description','Rides • Delivery • Local Stores • Home Services');tagline.className='frw-tagline';
      const loading=make('div','frw-loading');
      content.append(wrap,kicker,title,tagline,loading);
      setTimeout(()=>showSlide(0),1450);
    }
    function showSlide(n){
      index=Math.max(0,Math.min(slides.length-1,n));
      const item=slides[index];
      screen.className='frw-screen frw-enter';screen.classList.remove('frw-splash');top.hidden=false;actions.hidden=false;
      progress.style.width=((index+1)/slides.length*100)+'%';
      content.innerHTML='';
      const kicker=make('div','frw-kicker',item.kicker);
      const art=make('div','frw-art');const artIcon=make('span','',item.art);const accent=make('i','frw-accent');art.append(artIcon,accent);
      const title=make('h1','frw-title',item.title);
      const desc=make('p','frw-description',item.desc);
      const chips=make('div','frw-service-row');item.chips.forEach(label=>chips.appendChild(make('span','frw-service-chip',label)));
      const dots=make('div','frw-dots');slides.forEach((_,i)=>{const dot=make('i',i===index?'active':'');dots.appendChild(dot);});
      content.append(kicker,art,title,desc,chips);
      actions.replaceChildren();
      const skipBtn=make('button','frw-skip','Skip');skipBtn.type='button';skipBtn.addEventListener('click',finish);
      const nextBtn=make('button','frw-next',index===slides.length-1?'Get Started →':'Next →');nextBtn.type='button';
      nextBtn.addEventListener('click',()=>index===slides.length-1?finish():showSlide(index+1));
      actions.append(skipBtn,nextBtn);
      footer.before(dots);
    }
    showSplash();
  }
  function start(){
    let done=false;try{done=localStorage.getItem(KEY)==='1';}catch(_e){}
    if(done)return;
    const launcher=document.getElementById('roleLauncher');
    if(launcher){launcher.classList.remove('show');launcher.classList.add('hide');}
    render();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();