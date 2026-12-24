// A read-only tour uses the game's own views, story text and rendered sets.
// Only read the script commands. Do not execute actions or follow a goto.
import { STORY } from './story.js';
function findCommand(item,test) {
  if(!item || typeof item!=='object')return;
  if(test(item))return item;
  for(const value of Object.values(item)) {
    const found=findCommand(value,test);
    if(found)return found;
  }
}
export function tourSlides() {
  const slides=[];
  const add=(id,label,room,extra={})=>slides.push({id,label,room,...extra});
  add('title','타이틀');
  add('help','게임 방법');
  add('settings','설정');
  add('chapter','장 시작','ch1_gym');
  add('face','순용 · 얼굴','ch1_gym');
  add('body','순용 · 전신','ch1_gym');
  let chapter;
  for(const [id,sc] of Object.entries(STORY.scenes)) {
    if(sc.chapter)chapter=sc.chapter;
    add(id,chapter.split(' ')[0]+'　'+sc.name,id,{field:!!sc.hotspots,chapter});
    if(id==='ch1_gym') {
      add('places','조사할 곳 목록',id);
      add('intro','나레이션',id);
      add('talk','인물 대화',id);
      add('notebook','수사 수첩',id);
      add('deduction','추리 · 답 고르기',id,{script:findCommand(sc,c=>c.deduce?.options)});
      add('evidence','추리 · 단서 제시',id,{script:findCommand(sc,c=>c.deduce?.answer)});
      add('watch','자동 감상',id);
    }
    if(id==='ch1_store')add('choice','질문 선택',id,{script:findCommand(sc,c=>c.choice)});
    if(id==='ch4_hq')add('letter','편지',id,{script:findCommand(sc,c=>c.cls==='letter')});
    if(id==='ch14_rain')add('end','엔딩',id,{script:findCommand(sc,c=>c.end)});
  }
  return slides;
}
export function openGallery(render,fit) {
  const slides=tourSlides(),params=new URLSearchParams(location.search);
  let index=Math.max(0,slides.findIndex(s=>s.id===params.get('gallery')));
  let auto=!params.get('gallery') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let photo=false,timer;
  const nav=document.createElement('nav');
  nav.id='gallery-nav';
  nav.setAttribute('aria-label','마지막 봉투 화면 모아보기');
  nav.innerHTML=`
    <div class="gallery-progress"></div>
    <div class="gallery-group">
      <button class="all" aria-label="모든 장면을 한눈에 보기">전체</button>
      <output aria-live="polite"></output>
      <select aria-label="화면 선택"></select>
    </div>
    <div class="gallery-group">
      <button aria-label="이전 화면" class="prev">‹</button>
      <button class="auto"></button>
      <button aria-label="다음 화면" class="next">›</button>
    </div>
    <div class="gallery-group">
      <button class="mode">감상 배경</button>
      <a href="?solo">게임하기</a>
    </div>`;
  const get=s=>nav.querySelector(s);
  const select=get('select');
  slides.forEach((s,i)=>select.add(new Option(s.label,String(i))));
  const grid=document.createElement('section');
  grid.id='gallery-grid';grid.hidden=true;
  grid.setAttribute('aria-label','전체 화면 목록');
  grid.innerHTML=`<header><div><small>THE LAST ENVELOPE</small><h1>마지막 봉투</h1></div>
    <button class="start">▶　모두 보기</button></header>
    <p>14개 장 · 29개 장면 · 저장 기록에 영향 없이 둘러볼 수 있습니다. 후반부 장소와 엔딩이 포함됩니다.</p>
    <div class="gallery-scenes"></div><h2>메뉴와 이야기</h2><div class="gallery-more"></div>`;
  const scenes=grid.querySelector('.gallery-scenes');
  const extras=grid.querySelector('.gallery-more');
  slides.forEach((s,i)=>{
    const button=document.createElement('button');
    if(s.room===s.id) {
      const img=document.createElement('img');
      img.alt='';img.src='assets/tour/'+s.id+'.webp';img.loading='lazy';
      const number=document.createElement('small');
      number.textContent=s.label.split('　')[0];
      const caption=document.createElement('span');
      caption.textContent=s.label.split('　')[1];
      button.append(img,number,caption);
      scenes.append(button);
    } else {
      button.textContent=s.label;
      extras.append(button);
    }
    button.onclick=()=>jump(i);
  });
  document.body.append(nav,grid);fit();
  function play() {
    clearTimeout(timer);
    document.body.classList.toggle('tour-running',auto);
    get('.auto').textContent=auto?'Ⅱ  멈춤':'▶  자동';
    get('.auto').setAttribute('aria-pressed',String(auto));
    if(auto&&!document.hidden)timer=setTimeout(()=>{
      if(index===slides.length-1){auto=false;play();return;}
      show(index+1);
    },5200);
  }
  function overview() {
    auto=false;
    play();
    grid.hidden=false;nav.hidden=true;
    grid.scrollTop=0;
    render(slides[0],false);
    grid.querySelector('.start').focus({preventScroll:true});
  }
  function show(n,background=false) {
    grid.hidden=true;nav.hidden=false;
    index=(n+slides.length)%slides.length;
    const slide=slides[index];
    photo=slide.field&&background;
    select.value=String(index);
    get('output').textContent=String(index+1).padStart(2,'0')+' / '+slides.length;
    get('.gallery-progress').style.width=100*(index+1)/slides.length+'%';
    get('.mode').disabled=!slide.field;
    get('.mode').textContent=photo?'3D 현장':'감상 배경';
    render(slide,photo);
    play();
  }
  const jump=(i,photo=false)=>{auto=false;show(i,photo);};
  grid.querySelector('.start').onclick=()=>{auto=true;show(0);};
  get('.all').onclick=overview;
  get('.prev').onclick=()=>jump(index-1);
  get('.next').onclick=()=>jump(index+1);
  get('.auto').onclick=()=>{auto=!auto;play();};
  get('.mode').onclick=()=>jump(index,!photo);
  select.onchange=()=>jump(Number(select.value));
  select.onpointerdown=()=>{auto=false;play();};
  addEventListener('keydown',e=>{
    if(!grid.hidden)return;
    if(e.code==='Escape'){overview();return;}
    if(e.target===select)return;
    if(e.code==='ArrowLeft'||e.code==='ArrowRight') {
      e.stopImmediatePropagation();e.preventDefault();jump(index+(e.code==='ArrowLeft'?-1:1));
    } else if(e.code==='Space'&&e.target===document.body) {
      e.stopImmediatePropagation();e.preventDefault();auto=!auto;play();
    }
  },true);
  document.addEventListener('visibilitychange',play);
  if(params.get('gallery')==='all')overview();else show(index);
}
