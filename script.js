(() => {
  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const menuButton = document.querySelector('.menu-toggle');
  const navigation = document.querySelector('#primary-nav');
  const closeMenu = () => {
    menuButton?.setAttribute('aria-expanded', 'false');
    navigation?.classList.remove('is-open');
  };

  menuButton?.addEventListener('click', () => {
    const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
    menuButton.setAttribute('aria-expanded', String(!isOpen));
    navigation.classList.toggle('is-open', !isOpen);
  });
  navigation?.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenu();
  });
  document.addEventListener('click', (event) => {
    if (navigation?.classList.contains('is-open') && !navigation.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
  });

  const moduleButtons = [...document.querySelectorAll('.module-option')];
  const roomNodes = [...document.querySelectorAll('[data-room]')];
  const moduleCount = document.querySelector('#module-count');
  const summary = document.querySelector('#plan-summary');
  const names = { sleep: 'Sleep', work: 'Work', court: 'Garden court', porch: 'Deep porch' };

  function updateModules() {
    const selected = moduleButtons
      .filter((button) => button.getAttribute('aria-pressed') === 'true')
      .map((button) => button.dataset.module);
    roomNodes.forEach((room) => {
      const show = room.dataset.room === 'living' || selected.includes(room.dataset.room);
      room.classList.toggle('is-hidden', !show);
      room.setAttribute('aria-hidden', String(!show));
    });
    renderPlan();
    const count = selected.length + 1;
    moduleCount.textContent = `${count} ${count === 1 ? 'space' : 'spaces'}`;
    summary.textContent = ['Living', ...selected.map((name) => names[name])].join(' · ');
  }

  moduleButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const isPressed = button.getAttribute('aria-pressed') === 'true';
      button.setAttribute('aria-pressed', String(!isPressed));
      updateModules();
    });
  });

  const layoutButtons = [...document.querySelectorAll('.layout-option')];
  const svgRooms = [...document.querySelectorAll('#plan-rooms [data-room]')];

  const board = document.querySelector('.floorplan');
  const tip = document.querySelector('.move-tip');
  const hint = tip.textContent;
  const presets = {
    courtyard: {living:4,sleep:3,work:5,court:1,porch:7},
    'quiet-wing': {living:4,sleep:5,work:3,court:1,porch:7},
    'garden-edge': {living:4,sleep:3,work:5,court:0,porch:1}
  };
  let positions = {...presets.courtyard};
  let selected = null, drag = null;
  const xy = i => [80 + i%3*200, 44 + Math.floor(i/3)*128];
  const occupant = i => Object.keys(positions).find(key=>positions[key]===i);
  const label = key => key==='living'?'Living room':names[key];
  const cells = Array.from({length:9},(_,i)=>{
    const rect = document.createElementNS(board.namespaceURI,'rect');
    const [x,y] = xy(i);
    Object.entries({x,y,width:200,height:128,role:'button',tabindex:0,class:'plan-cell'}).forEach(([k,v])=>rect.setAttribute(k,v));
    board.append(rect);
    rect.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(i)}
    });
    rect.addEventListener('click',e=>{if(e.detail===0) activate(i)});
    return rect;
  });
  for(const room of svgRooms){
    const box=room.querySelector('rect');
    const cx=+box.getAttribute('x') + +box.getAttribute('width')/2;
    room.querySelectorAll('rect').forEach(r=>{
      for(const [k,v] of Object.entries({x:0,y:0,width:200,height:128})) r.setAttribute(k,v);
    });
    const art=room.querySelector('.furniture');
    if(art) art.setAttribute('transform','translate('+(100-cx)+' -200)');
    room.querySelector('.window-line')?.setAttribute('d','M48 0H152');
    room.querySelectorAll('circle').forEach((c,i)=>{
      c.setAttribute('cx',i?121:79); c.setAttribute('cy',35);
    });
    room.querySelectorAll('text').forEach((t,i)=>{
      t.setAttribute('x',100);t.setAttribute('y',i?112:92);
    });
    room.setAttribute('aria-hidden','true');
  }
  function visible(key){
    return svgRooms.find(r=>r.dataset.room===key && !r.classList.contains('is-hidden'));
  }
  function renderPlan(){

    cells.forEach((cell,i)=>{
      const key=occupant(i), room=visible(key);
      const [x,y]=xy(i);
      if(room){
        room.setAttribute('transform','translate('+x+' '+y+')');

      }
      cell.classList.toggle('empty',!room);
      cell.classList.toggle('picked',selected===i);
      cell.setAttribute('aria-pressed',String(selected===i));
      cell.setAttribute('aria-label',(room?label(key):'Empty')+', row '+(1+Math.floor(i/3))+', column '+(1+i%3));
    });
    updateSun();
  }
  function updateLayout(layout){
    positions={...presets[layout]};
    const index=layoutButtons.findIndex(b=>b.dataset.layout===layout);
    document.querySelector('#plan-name').textContent='0'+(index+1)+' / '+layoutButtons[index].querySelector('strong').textContent;
    layoutButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layout===layout)));
    resetMove();
  }
  function resetMove(){
    drag=null;selected=null;tip.textContent=hint;
    board.classList.remove('dragging');
    cells.forEach(c=>c.classList.remove('target'));
    svgRooms.forEach(r=>{r.style.translate='';r.style.opacity=''});
    renderPlan();
  }
  function activate(i){
    const key=occupant(i);
    if(selected===null){
      if(!visible(key)) return;
      selected=i;
      tip.textContent=label(key)+' selected. Choose another square to move or swap.';
      renderPlan();
      return;
    }
    if(selected!==i){
      const from=occupant(selected);
      positions[from]=i;
      if(key) positions[key]=selected;
      layoutButtons.forEach(b=>b.setAttribute('aria-pressed','false'));
      document.querySelector('#plan-name').textContent='Custom plan';
    }
    resetMove();
  }
  const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse());
  function hit({x,y}){
    return x<80||x>=680||y<44||y>=428?-1:Math.floor((x-80)/200)+3*Math.floor((y-44)/128);
  }
  board.addEventListener('pointerdown',e=>{
    if(drag||e.button!==0||!e.isPrimary)return;
    const start=point(e), i=hit(start);
    if(i<0)return;
    const room=visible(occupant(i));
    if(!room && selected===null)return;
    board.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,start,i,room,x:e.clientX,y:e.clientY};
  });
  board.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId||!drag.room)return;
    if(!drag.moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
    const p=point(e);
    drag.moved=true;
    selected=drag.i;
    board.classList.add('dragging');
    drag.room.parentNode.append(drag.room);
    drag.room.style.translate=(p.x-drag.start.x)+'px '+(p.y-drag.start.y)+'px';
    drag.room.style.opacity='.78';
    cells.forEach((cell,i)=>cell.classList.toggle('target',hit(p)===i));
  });
  board.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const i=hit(point(e));
    drag=null;
    if(i<0) resetMove(); else activate(i);
  });
  board.addEventListener('lostpointercapture',()=>{if(drag) resetMove()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')resetMove()});
  moduleButtons.forEach(b=>b.addEventListener('click',resetMove));
  layoutButtons.forEach(b=>b.addEventListener('click',()=>updateLayout(b.dataset.layout)));

  const timeSlider = document.querySelector('#daylight-time');
  const timeOutput = document.querySelector('#time-output');

  const ray = document.querySelector('#sun-ray');
  const shadowPath = document.querySelector('#plan-shadow path');

  // Project each north wall around its window and the sun-facing side wall.
  const indoor = svgRooms.filter(room=>room.querySelector('.window-line'));
  for(const room of indoor){
    const shade=document.createElementNS(board.namespaceURI,'path');
    shade.setAttribute('class','wall-shade');
    room.firstElementChild.after(shade);
  }
  let displayedHour = Number(timeSlider.value);
  let sunFrame;
  function updateSun() {
    const hour = Number(timeSlider.value);
    const t = (displayedHour-7)/11;
    const formatted = `${String(hour).padStart(2, '0')}:00`;
    timeOutput.value = formatted;
    timeOutput.textContent = formatted;


    const angle = (t-.5)*Math.PI;
    const low = Math.abs(Math.sin(angle));
    const reach = 26+49*low*low;
    const dx = Math.sin(angle)*reach;
    const dy = Math.cos(angle)*reach;
    ray.style.transform = 'translate('+(-270-332*Math.sin(angle))+'px,'+(-17+12*low)+'px)';
    const projections=[];
    for(const room of indoor){
      if(room.classList.contains('is-hidden')) continue;
      const [x,y]=xy(positions[room.dataset.room]);
      // Clockwise silhouettes merge in one fill, including adjoining wings.
      projections.push(dx>=0
        ? 'M'+x+' '+y+'h200l'+dx+' '+dy+'v128h-200l'+(-dx)+' '+(-dy)+'Z'
        : 'M'+x+' '+y+'h200v128l'+dx+' '+dy+'h-200v-128Z');
      const a = Math.abs(dx)*.62, b = dy*1.32;
      const shade=room.querySelector('.wall-shade');
      shade.setAttribute('transform',dx<0?'translate(200 0) scale(-1 1)':'translate(0 0)');
      shade.setAttribute('d','M0 0H48l'+a+' '+b+'H'+a+'V128H0Z M152 0H200V'+b+'H'+(152+a)+'Z');
      shade.setAttribute('opacity',.15+.13*low);
    }
    shadowPath.setAttribute('d',projections.join(' '));
    shadowPath.setAttribute('opacity',.23+.12*low);
    root.style.setProperty('--light-position', `${((hour - 7) / 11) * 100}%`);
  }
  timeSlider.addEventListener('input', () => {
    cancelAnimationFrame(sunFrame);
    const start = displayedHour;
    const end = Number(timeSlider.value);
    const since = performance.now();
    function move(now){
      const progress = reducedMotion ? 1 : Math.min(1, Math.max(0, now-since)/210);
      displayedHour = end + (start-end)*(1-progress)**3;
      updateSun();
      if(progress<1) sunFrame = requestAnimationFrame(move);
    }
    move(since);
  });
  updateModules();
  updateLayout('courtyard');
  updateSun();

  const contactForm = document.querySelector('#contact-form');
  const formMessage = document.querySelector('#form-message');
  contactForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;
    formMessage.textContent = 'Demo complete. This page does not send or store your details.';
    contactForm.reset();
  });

  if (!reducedMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          currentObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.01, rootMargin: '0px 0px -32px 0px' });
    document.querySelectorAll('.reveal').forEach((element) => observer.observe(element));
    root.classList.add('js-ready');
  }


  const scenes = [...document.querySelectorAll('.frames img')];
  const next = document.querySelector('.next-view');
  const tabs = [...document.querySelectorAll('.folio button')];
  const captions = [
    'Small homes shaped by the sun. Arrange yours, room by room.',
    'High windows carry daylight from the stairs into the living space.',
    'A sheltered terrace makes the garden part of the house.'
  ];
  let current = 0;
  function showView(index) {
    const previous = current;
    current = index;
    const upcoming = (index+1)%scenes.length;
    scenes.forEach((img,i)=>{
      img.classList.toggle('active',i===index);
      img.classList.toggle('behind',i===previous && previous!==index);
      img.setAttribute('aria-hidden',String(i!==index));
      tabs[i].setAttribute('aria-pressed',String(i===index));
    });
    next.querySelector('img').src = scenes[upcoming].src;
    next.querySelector('span').textContent = tabs[upcoming].textContent+' ↗';
    document.querySelector('.view-label').textContent = '0'+(index+1)+' / 03    '+tabs[index].textContent;
    document.querySelector('.cut p').textContent=captions[index];
  }
  tabs.forEach((button,index)=>button.onclick=()=>showView(index));
  next.onclick=()=>showView((current+1)%scenes.length);
})();
