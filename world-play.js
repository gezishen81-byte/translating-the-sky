(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const scene = el('scene'), sheet = el('sheet'), pages = el('pages');
  const rad = Math.PI / 180;
  const limit = (x, a, b) => Math.min(b, Math.max(a, x));
  const wrap = x => ((x % 360) + 360) % 360;
  const diff = (a, b) => wrap(a - b + 180) - 180;
  const sourceShi = 'https://harg.kasi.re.kr/pro_plus/down/201205/201205_all.pdf';
  const sourceTables = 'https://doi.org/10.1017/S1539299600018499';
  const museum = 'https://www.chnmuseum.cn/zp/zpml/kgfjp/202111/t20211116_252346.shtml';
  const chapters = ['observeA','align','compare','plan','booked','observeB','done'];
  const stations = {
    scope:{name:'简仪', x:0, y:2.8, z:0, stop:2.2},
    desk:{name:'历算书案', x:-3.9, y:1.5, z:-1.6, stop:1.35},
    journal:{name:'观测手记', x:3.8, y:1.5, z:-1.4, stop:1.35}
  };
  const home = {x:0, y:1.65, z:6.4, yaw:0, pitch:5, fov:64};
  const key = 'one-sky-mountain-observatory-v1';
  function fresh() {
    return {stage:'observeA',introRead:false,records:[],shift:0,counts:[],planned:120,az:120,alt:26,
      labels:true,sound:false,reduce:window.matchMedia('(prefers-reduced-motion: reduce)').matches};
  }
  function load(){
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (data && chapters.includes(data.stage) && Array.isArray(data.records) && Array.isArray(data.counts)) {
        const restored=Object.assign(fresh(),data);
        if(restored.stage==='done'&&!restored.solar){restored.stage='observeB';}
        return restored;
      }
    } catch {}
    return fresh();
  }
  let state=load(), camera={...home}, atlas, renderer, panel='', aiming=false, lens=true, overview=null, tableReturn=null;
  let settingsFromMenu=false;
  let scopeMotion=null;
  function scopeView(){
    if(!scopeMotion)return camera;
    const t=limit((performance.now()-scopeMotion.start)/scopeMotion.duration,0,1),ease=t*t*(3-2*t),view={...camera};
    for(const k of ['x','y','z','pitch','fov'])view[k]=scopeMotion.from[k]+(camera[k]-scopeMotion.from[k])*ease;
    view.yaw=wrap(scopeMotion.from.yaw+diff(camera.yaw,scopeMotion.from.yaw)*ease);
    return view;
  }
  function animateScope(from,duration){
    if(state.reduce)return;
    scopeMotion={from,start:performance.now(),duration};held.clear();pointer=null;
    el('world').classList.add('scope-transition');invalidate();
  }
  let walk=null, dirty=true, frame=0, lastTime=0, pointer=null, picked=null, messageTimer;
  const held=new Set(), moveKeys=['w','a','s','d'];
  const format = n => Number(n).toFixed(1)+'°';
  const direction = az => ['北','东北','东','东南','南','西南','西','西北'][Math.floor((wrap(az)+22.5)/45)%8];
  const currentNight = () => 'A';
  const isObserving = () => state.stage==='observeA'&&!isDaylight();
  const isDaylight=()=>state.lightMode==='day'||(state.lightMode!=='night'&&(state.stage==='observeB'||(state.stage==='done'&&!!state.solar)));
  let solarReading=0;
  const objective = () => state.stage==='observeA'||state.stage==='observeB'?'scope':['align','compare'].includes(state.stage)?'desk':'journal';
  function save(){try{localStorage.setItem(key,JSON.stringify(state));}catch{}}
  function notify(msg){el('toast').textContent=msg;clearTimeout(messageTimer);messageTimer=setTimeout(()=>el('toast').textContent='',2800);}
  let audio;
  const musicAvailable=false; // Third-party recording is not distributed in the public edition.
  const bgm=new Audio();bgm.loop=true;bgm.preload='metadata';bgm.volume=0;
  let musicEnabled=true,musicVolume=.22,musicStarted=false,musicFade=0;
  try{const prefs=JSON.parse(localStorage.getItem('guantian-music-v1'));if(prefs){musicEnabled=prefs.enabled!==false;if(Number.isFinite(prefs.volume))musicVolume=limit(prefs.volume,0,1);}}catch{}
  function saveMusic(){try{localStorage.setItem('guantian-music-v1',JSON.stringify({enabled:musicEnabled,volume:musicVolume}));}catch{}}
  function stopMusic(){cancelAnimationFrame(musicFade);bgm.pause();}
  function startMusic(){
    musicStarted=true;if(!musicAvailable||!musicEnabled||document.hidden)return;
    cancelAnimationFrame(musicFade);bgm.volume=0;
    bgm.play().then(()=>{
      if(!musicStarted||!musicEnabled||document.hidden){stopMusic();return;}
      const begin=performance.now();
      const fade=now=>{bgm.volume=musicVolume*Math.min(1,(now-begin)/1400);if(now-begin<1400)musicFade=requestAnimationFrame(fade);};
      musicFade=requestAnimationFrame(fade);
    }).catch(()=>notify('背景音乐暂时无法播放，可在设置中重新开启'));
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMusic();else if(musicStarted)startMusic();});
  function chime(){
    if(!state.sound)return;
    try{
      audio ||= new AudioContext(); const osc=audio.createOscillator(),amp=audio.createGain();
      osc.connect(amp);amp.connect(audio.destination);osc.frequency.value=523;
      amp.gain.setValueAtTime(.045,audio.currentTime);amp.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.22);
      osc.start();osc.stop(audio.currentTime+.24);
    }catch{}
  }
  const storyKey='one-sky-story-v2';
  const seenChatsKey='one-sky-seen-chats-v1';
  const seenChats=new Set();
  try{
    const saved=JSON.parse(localStorage.getItem(seenChatsKey));
    if(Array.isArray(saved))for(const id of saved)if(chapters.includes(id))seenChats.add(id);
  }catch{}
  const storyScenes=window.ObservatoryStory.scenes;
  let dialogueFinishesJourney=false, lockPending=false, lockRequest=0, relockNeeded=false, relockReleasedAt=0, relockTimer=0, lastUnlockAt=-Infinity;
  let transitioning=false,transitionTimer=0,sheetClosing=false,sheetCloseTimer=0;
  let escapeHeld=false, resumeAfterEscape=false, instrumentEscapeAt=-Infinity;
  const modalOpen=()=>transitioning||[sheet,el('cover'),el('story'),el('completion'),el('entry'),el('exit-screen'),el('solar-lab'),el('epilogue')].some(d=>d.open);
  const canLock=()=>window.matchMedia('(pointer: fine)').matches && !!scene.requestPointerLock;
  function updateMouseState(){
    const locked=document.pointerLockElement===scene;
    el('mouse-state').hidden=modalOpen()||aiming||!canLock();
    el('mouse-state').textContent=locked?'Esc 打开菜单':relockNeeded?'单击锁定鼠标':'打开观测菜单';
    el('mouse-state').setAttribute('aria-label',locked?'鼠标已锁定，按 Esc 打开菜单':relockNeeded?'单击恢复鼠标锁定':'打开菜单后继续观测');
  }
  function resumeWorld(allowAim=false){
    if(modalOpen()||(aiming&&!allowAim))return;
    scene.focus({preventScroll:true});updateMouseState();
    // Native Chromium handles Escape release outside the page. Relocking on
    // keydown lets that same key release unlock it again and open the menu.
    if(escapeHeld){resumeAfterEscape=true;return;}
    if(!canLock())return;
    if(Number.isFinite(lastUnlockAt)||relockNeeded&&relockReleasedAt){
      const wait=1350-(performance.now()-Math.max(lastUnlockAt,relockReleasedAt||-Infinity));
      if(wait>0){
        clearTimeout(relockTimer);relockTimer=setTimeout(()=>resumeWorld(allowAim),wait);
        notify('正在恢复视角控制…');return;
      }
    }
    if(document.pointerLockElement===scene||lockPending)return;
    lockPending=true;const request=++lockRequest;
    const settled=()=>{
      if(request!==lockRequest)return;
      lockPending=false;updateMouseState();
      if(!modalOpen()&&document.pointerLockElement!==scene){
        if(relockNeeded)notify('单击画面恢复视角控制');else openMenu();
      }
    };
    try{
      const result=scene.requestPointerLock();
      if(result?.then)result.then(settled,settled);
    }catch{settled();}
  }
  function suspendWorld(){
    scopeMotion=null;el('world').classList.remove('scope-transition');
    ++lockRequest;lockPending=false;resumeAfterEscape=false;clearTimeout(relockTimer);relockTimer=0;
    held.clear();walk=null;pointer=null;
    if(document.pointerLockElement===scene)document.exitPointerLock();
  }
  function openMenu(){
    if(modalOpen())return;
    if(aiming)leaveAim();
    relockNeeded=false;relockReleasedAt=0;suspendWorld();
    el('enter-world').textContent='继续观测';
    el('entry').showModal();el('entry').focus({preventScroll:true});updateMouseState();
  }
  function chatMessage(who,text){
    const person=window.ObservatoryStory.cast[who];
    const message=document.createElement('article');message.className='chat-message'+(who==='you'?' outgoing':'');
    message.dataset.speaker=who;
    const avatar=document.createElement('div');avatar.className='chat-avatar';avatar.innerHTML=window.ObservatoryStory.portrait(who);
    const content=document.createElement('div');content.className='chat-content';
    const name=document.createElement('span');name.className='chat-name';name.textContent=person.name+(person.tag?' · '+person.tag:'');
    const bubble=document.createElement('p');bubble.className='chat-bubble';bubble.textContent=text;
    content.append(name,bubble);message.append(avatar,content);return message;
  }
  let chatTimer=0, chatQueue=[], chatIndex=0;
  function stopChat(){clearTimeout(chatTimer);chatTimer=0;}
  function appendChat(animate=true){
    if(chatIndex>=chatQueue.length)return;
    const body=el('story-body');
    const follow=body.scrollHeight-body.scrollTop-body.clientHeight<90;
    const turn=chatQueue[chatIndex++],message=chatMessage(turn.who,turn.text);
    el('dialogue-log').append(message);
    if(animate&&!state.reduce)message.animate([
      {opacity:0,transform:'translateY(12px) scale(.98)'},
      {opacity:1,transform:'translateY(0) scale(1)'}
    ],{duration:260,easing:'ease-out'});
    if(follow)body.scrollTo({top:body.scrollHeight,behavior:animate&&!state.reduce?'smooth':'instant'});
    el('story-show-all').hidden=chatIndex>=chatQueue.length;
    return turn;
  }
  function nextChat(){
    if(!el('story').open)return;
    const turn=appendChat();
    if(chatIndex<chatQueue.length){
      chatTimer=setTimeout(nextChat,limit(turn.text.length*30,650,2200));
    }else stopChat();
  }
  el('story-show-all').onclick=()=>{
    stopChat();while(chatIndex<chatQueue.length)appendChat(false);
    el('story-body').scrollTo({top:el('story-body').scrollHeight,behavior:'instant'});
  };
  function openStory(finishJourney=false){
    suspendWorld();if(aiming)leaveAim();dialogueFinishesJourney=finishJourney;
    const data=storyScenes[state.stage];
    const animateChat=!state.reduce&&!seenChats.has(state.stage);
    seenChats.add(state.stage);
    try{localStorage.setItem(seenChatsKey,JSON.stringify([...seenChats]));}catch{}
    el('story-chapter').textContent=data.chapter;el('story-title').textContent=data.title;
    el('story-setting').textContent=data.setting;el('story-task').textContent=data.task;
    el('observation-checklist').hidden=state.stage!=='align';
    el('story-timeline').hidden=state.stage!=='observeA';
    if(state.stage==='observeA'&&!state.introRead)el('story-task').textContent='第一项任务：查看人物对话，了解今晚的安排；读完后点击“已查看对话，开始观测”。';
    el('story-context').textContent=data.context;
    el('story-cast').innerHTML=Object.entries(window.ObservatoryStory.cast).map(([id,p])=>
      '<button type="button" data-person="'+id+'" aria-expanded="false">'+window.ObservatoryStory.portrait(id)+'<span>'+p.name+'</span></button>').join('');
    stopChat();chatQueue=data.lines;chatIndex=0;el('dialogue-log').replaceChildren();
    el('story-show-all').hidden=!animateChat;
    el('chat-members').open=false;el('story-context').closest('details').open=false;
    el('character-bio').hidden=true;el('story-feedback').replaceChildren();
    el('story-wrong').hidden=!data.question;el('story-wrong').disabled=false;
    el('story-wrong').textContent=data.question||'';el('story-next').textContent=data.action;
    if(!el('story').open)el('story').showModal();
    el('story-body').scrollTop=0;el('story-body').focus({preventScroll:true});updateMouseState();
    if(!animateChat){while(chatIndex<chatQueue.length)appendChat(false);el('story-body').scrollTop=0;}
    else nextChat();
  }
  function finishStory(){
    if(!el('story').open)return;
    stopChat();
    try{localStorage.setItem(storyKey,'read');}catch{}
    const finish=dialogueFinishesJourney;dialogueFinishesJourney=false;
    el('story').close();
    if(finish||state.stage==='done'){completeJourney();}else if(sheet.open)sheet.focus();else resumeWorld();
  }
  el('story-button').onclick=()=>openStory();
  el('story-cast').onclick=e=>{
    const id=e.target.closest('[data-person]')?.dataset.person;if(!id)return;
    const person=window.ObservatoryStory.cast[id];
    const bio=el('character-bio');bio.replaceChildren();
    const artwork=window.ObservatoryStory.artwork[id];
    if(artwork){
      const image=document.createElement('img');image.className='character-art';image.src=artwork;
      image.alt=person.name+'的艺术演绎立绘';image.draggable=false;bio.append(image);
    }
    const description=document.createElement('div');description.className='character-description';
    const heading=document.createElement('strong');heading.textContent=person.name+' · '+person.role;
    const biography=document.createElement('p');biography.textContent=person.bio;description.append(heading,biography);
    if(artwork){
      const credit=document.createElement('small');credit.className='character-art-credit';
      credit.textContent='人物形象为 AI 艺术演绎，非真实历史画像。 '+window.ObservatoryStory.artCredit;description.append(credit);
    }
    bio.append(description);bio.hidden=false;
    for(const button of el('story-cast').children)button.setAttribute('aria-expanded',String(button.dataset.person===id));
  };
  el('story-wrong').onclick=()=>{
    const data=storyScenes[state.stage];
    const animateChat=!state.reduce&&!seenChats.has(state.stage);
    seenChats.add(state.stage);
    try{localStorage.setItem(seenChatsKey,JSON.stringify([...seenChats]));}catch{}if(!data.question||el('story-wrong').disabled)return;
    el('story-feedback').replaceChildren(chatMessage('you',data.question),chatMessage('ma',data.answer.replace(/^马沙亦黑：/,'')));
    el('story-wrong').disabled=true;
    el('story-feedback').scrollIntoView({block:'end',behavior:'instant'});
  };
  el('story-next').onclick=()=>{if(state.stage==='observeA'){if(chatIndex<chatQueue.length){el('story-show-all').click();return;}state.introRead=true;save();updateHUD();}finishStory();};
  el('story-close').onclick=finishStory;
  el('story').addEventListener('cancel',e=>{e.preventDefault();finishStory();});
  async function playTransition(returning,onCovered=null,destination='day',afterReveal=null){
    if(transitioning)return;
    const layer=el('transition');
    const reduced=state.reduce||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    transitioning=true;held.clear();walk=null;pointer=null;
    el('transition-title').textContent=onCovered?(destination==='day'?'正在进入白天测影':'正在进入夜间观星'):returning?'正在恢复观测':'正在校准星图';
    el('transition-detail').textContent=onCovered?(destination==='day'?'天光渐明 · 架设中央测影仪':'星空渐显 · 恢复中央简仪'):returning?'载入已保存的观测台':'展开山间观测台';
    layer.classList.toggle('reduced',reduced);
    // Only reveal once the destination has rendered. Decorative rings still use CSS.
    layer.style.animation='none';layer.style.opacity='1';
    layer.hidden=false;layer.classList.remove('active');void layer.offsetWidth;layer.classList.add('active');
    const cover=layer.animate([{opacity:0},{opacity:1}],{duration:reduced?70:180,easing:'ease-in',fill:'forwards'});
    await cover.finished;cover.cancel();
    if(onCovered)onCovered();
    paint();
    // Give the canvas and updated HUD a complete browser paint behind the opaque layer.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    await new Promise(resolve=>{transitionTimer=setTimeout(resolve,reduced?100:950);});
    const reveal=layer.animate([{opacity:1},{opacity:0}],{duration:reduced?100:280,easing:'ease-out',fill:'forwards'});
    await reveal.finished;
    layer.hidden=true;reveal.cancel();layer.classList.remove('active');layer.style.removeProperty('opacity');layer.style.removeProperty('animation');transitioning=false;
    if(afterReveal)afterReveal();else if(returning||onCovered)resumeWorld();else openStory();
  }
  function switchTime(){
    if(modalOpen())return;
    const destination=isDaylight()?'night':'day';
    if(aiming)leaveAim();suspendWorld();
    playTransition(false,()=>{
      state.lightMode=destination;save();updateSky();updateHUD();invalidate();
    },destination,()=>{resumeWorld();notify(destination==='day'?'已切换白天 · 中央测影仪就绪':'已切换夜晚 · 中央简仪就绪');});
  }
  el('time-toggle').onclick=switchTime;
  el('entry-time').onclick=()=>{el('entry').close();switchTime();};
  el('start-game').onclick=()=>{
    startMusic();
    let returning=false;try{returning=!!localStorage.getItem(storyKey);}catch{}
    el('cover').close();playTransition(returning);
  };
  el('cover').addEventListener('cancel',e=>e.preventDefault());
  el('cover-reset').onclick=()=>resetJourney();
  let exitFromCover=false;
  el('cover-exit').onclick=()=>{
    musicStarted=false;stopMusic();
    exitFromCover=true;save();suspendWorld();el('cover').close();el('exit-screen').showModal();updateMouseState();window.close();
  };
  el('enter-world').onclick=()=>{
    // A fresh click supersedes a swallowed native Escape keyup.
    escapeHeld=false;resumeAfterEscape=false;relockNeeded=true;
    el('entry').close();resumeWorld();
  };
  el('entry').addEventListener('cancel',e=>e.preventDefault());
  el('entry-reset').onclick=resetJourney;
  el('entry-settings').onclick=()=>{el('entry').close();openPanel('help',true);};
  el('entry-exit').onclick=()=>{
    musicStarted=false;stopMusic();
    exitFromCover=false;
    save();suspendWorld();el('entry').close();el('exit-screen').showModal();updateMouseState();
    window.close();
  };
  el('exit-return').onclick=()=>{el('exit-screen').close();if(exitFromCover){el('cover').showModal();el('cover').focus();updateMouseState();}else{startMusic();openMenu();}};
  el('exit-screen').addEventListener('cancel',e=>e.preventDefault());
  el('mouse-state').onclick=()=>relockNeeded?resumeWorld():openMenu();
  function updateSky(){atlas=window.ObservatorySky.forObservation(currentNight());picked=null;el('star-info').hidden=true;buildStarLabels();}
  let successTimer,miniRenderer;
  function celebrate(message){
    clearTimeout(successTimer);el('success-copy').textContent=message;
    const banner=el('stage-success');banner.showPopover();
    banner.getAnimations().forEach(a=>a.cancel());
    if(!state.reduce)banner.animate([{opacity:0,translate:'0 -18px'},{opacity:1,translate:'0 0'}],{duration:300,easing:'ease-out'});
    successTimer=setTimeout(()=>banner.hidePopover(),3400);
  }
  function stage(next){
    const changed=next!==state.stage;state.stage=next;save();updateHUD();invalidate();
    const messages={align:'记录已完成 · 接下来理解另一套规则',compare:'同一个春分已对齐 · 两个起点可互相换算',plan:'适配已完成 · 把新约定写进本地手记',booked:'共同应用 · 测影日期已核对',done:'测影核对完成 · 改编初稿已提交'};
    if(changed&&messages[next])celebrate(messages[next]);
  }
  function openSolar(){
    if(state.stage!=='observeB'||!isDaylight())return;
    closePanel(false);suspendWorld();
    const previous={...camera};
    Object.assign(camera,window.innerWidth<=720?{x:1.9,y:4,z:4,yaw:335,pitch:-58,fov:68}:{x:1.9,y:2.8,z:2.7,yaw:335,pitch:-35,fov:60});solarReading=0;el('world').classList.add('measuring');invalidate();
    window.ObservatorySolar.open(report=>{el('world').classList.remove('measuring');Object.assign(camera,previous);state.solar=report;stage('done');openStory(true);},()=>{el('world').classList.remove('measuring');Object.assign(camera,previous);invalidate();resumeWorld();},reading=>{solarReading=reading;invalidate();});
    updateMouseState();
  }
  function completeJourney(){
    held.clear();walk=null;if(document.pointerLockElement)document.exitPointerLock();
    closePanel(false);showAfterScene('intro');el('completion').showModal();el('completion').scrollTop=0;updateMouseState();
  }
  const recognition=document.createElement('div');recognition.id='recognition';recognition.append(el('recognition-template').content.cloneNode(true));
  el('completion').insertBefore(recognition,el('review-completion').parentElement);
  const completionIntro=document.createElement('section');completionIntro.id='completion-intro';
  while(el('completion').firstChild!==recognition)completionIntro.append(el('completion').firstChild);
  el('completion').prepend(completionIntro);
  const laterButton=document.createElement('button');laterButton.id='later-story';laterButton.className='primary';laterButton.textContent='后来的故事';completionIntro.append(laterButton);
  const afterTransition=document.createElement('section');afterTransition.id='after-transition';afterTransition.hidden=true;
  afterTransition.innerHTML='<small>观天译历 · 后来的故事</small><h3 id="after-time"></h3><p id="after-event"></p><button id="after-next" class="primary">继续故事</button>';
  recognition.prepend(afterTransition);
  const rewardScene=document.createElement('section');rewardScene.id='recognition-rewards';rewardScene.hidden=true;
  rewardScene.innerHTML='<small>共同成果 · 已记入手记</small><h3>留存参校</h3><p>共同署名：元统、马沙亦黑、张辅、你</p><p class="recognition-reward">历算说明稿 · 同僚参校印记 · 研究用纸墨</p><p>获准供同僚学习、试算与参校，并获得继续观测的支持。</p><p class="fine">认可与奖励均为虚构教学剧情。</p><button id="after-rewards" class="primary">回到同僚身边</button>';
  recognition.append(rewardScene);
  const afterScenes={intro:completionIntro,transition:afterTransition,chat:recognition.querySelector('.recognition-story'),decree:el('recognition-decree'),rewards:rewardScene,ending:el('recognition-ending'),history:el('historical-outcome')};
  const afterActions=el('review-completion').parentElement;
  let afterTimer=0,afterRun=0,afterPending=null,afterChatSkip=null;
  function stopAfterStory(){clearTimeout(afterTimer);afterRun++;afterPending=null;afterChatSkip=null;}
  function later(ms,fn){const run=afterRun;clearTimeout(afterTimer);const advance=()=>{if(run!==afterRun||!el('completion').open)return;clearTimeout(afterTimer);afterPending=null;fn();};afterPending=advance;afterTimer=setTimeout(advance,ms);}
  function popAfterChat(name,done){
    const rows=[...afterScenes[name].querySelectorAll('.chat-message')];rows.forEach(row=>row.hidden=true);let i=0;
    afterChatSkip=()=>{clearTimeout(afterTimer);rows.forEach(row=>row.hidden=false);i=rows.length;afterChatSkip=null;later(1800,()=>{if(done)done();});};
    const pop=()=>{if(i>=rows.length){afterChatSkip=null;if(done)done();return;}const row=rows[i++];row.hidden=false;
      if(!state.reduce&&!matchMedia('(prefers-reduced-motion: reduce)').matches)row.animate([{opacity:0,transform:'translateY(14px) scale(.97)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:320,easing:'ease-out'});
      row.scrollIntoView({block:'nearest',behavior:state.reduce?'instant':'smooth'});later(Math.max(1700,row.textContent.length*55),pop);};later(250,pop);
  }
  function showAfterScene(name){
    afterChatSkip=null;
    for(const [id,node] of Object.entries(afterScenes))node.hidden=id!==name;
    recognition.hidden=name==='intro';afterActions.hidden=!['intro','history'].includes(name);
    const fastHint=recognition.querySelector('.after-fast-hint');if(fastHint)fastHint.hidden=['intro','history'].includes(name);
    el('completion').classList.toggle('after-story',name!=='intro');el('completion').classList.toggle('showing-decree',name==='decree');el('completion').scrollTop=0;
  }
  function afterCut(time,event,next){
    el('after-time').textContent=time;el('after-event').textContent=event;showAfterScene('transition');
    if(!state.reduce&&!matchMedia('(prefers-reduced-motion: reduce)').matches)afterTransition.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:650,easing:'ease-out'});
    el('after-next').hidden=true;
    later(Math.max(2400,event.length*55),()=>{
      showAfterScene(next);
      if(next==='chat')popAfterChat('chat',()=>el('open-recognition').onclick());
      if(next==='decree'){unrollDecree();later(12000,()=>el('accept-recognition').onclick());}
      if(next==='rewards')later(3500,()=>el('after-rewards').onclick());
      if(next==='ending')popAfterChat('ending',()=>afterCut('洪武二十九年 · 1396年','时间走过多年。历史上的元统完成《纬度太阳通径》，将对回回太阳推算的研究写成著作。这里结束教学演绎，交代有文献依据的后续。','history'));
    });
  }
  laterButton.onclick=()=>{stopAfterStory();afterCut('约1388年之后 · 持续参校','在接下来的教学演绎中，众人分别整理原法、译释与本地换算步骤。说明稿送交同僚复算，观测台收到回信。','chat');};
  for(const id of ['open-recognition','accept-recognition','after-rewards'])el(id).hidden=true;
  el('completion').addEventListener('close',stopAfterStory);
  const fastHint=document.createElement('small');fastHint.className='after-fast-hint';fastHint.textContent='左键快进 · 对话中先显示全部消息';recognition.append(fastHint);
  el('completion').addEventListener('click',e=>{
    if(e.button!==0||e.target.closest('button,a,summary,input')||!el('completion').classList.contains('after-story'))return;
    if(afterChatSkip){afterChatSkip();return;}
    const animations=recognition.getAnimations({subtree:true}).filter(a=>a.playState==='running');
    if(animations.length){animations.forEach(a=>a.finish());return;}
    if(afterPending)afterPending();
  });
  const historyButton=document.createElement('button');historyButton.textContent='史实背景与来源';historyButton.onclick=()=>{el('completion').close();el('epilogue').showModal();el('epilogue').scrollTop=0;};afterActions.append(historyButton);
  // Reuse the same cast portraits and message renderer as the main story chat.
  for(const section of recognition.querySelectorAll('.recognition-story, #recognition-ending')){
    const messages=[...section.querySelectorAll(':scope > p')].filter(p=>p.querySelector('strong'));
    const log=document.createElement('div');log.className='recognition-chat';log.setAttribute('role','log');log.setAttribute('aria-label','观测台同僚后续对话');
    const heading=document.createElement('div');heading.className='chat-notice';heading.textContent='观测台同僚 · 元统、马沙亦黑、张辅和你';log.append(heading);
    if(messages.length)section.insertBefore(log,messages[0]);
    for(const message of messages){const name=message.querySelector('strong').textContent.replace(/[：:]/g,'').trim();const who=Object.keys(window.ObservatoryStory.cast).find(id=>window.ObservatoryStory.cast[id].name===name);if(!who)continue;const label=message.querySelector('strong');label.remove();log.append(chatMessage(who,message.textContent.trim()));message.remove();}
  }
  const decree=el('recognition-decree'),decreePaper=document.createElement('div');decreePaper.className='decree-paper';
  while(decree.firstChild)decreePaper.append(decree.firstChild);
  const decreeScript=document.createElement('div');decreeScript.className='decree-script';
  for(const node of [...decreePaper.children])if(node.matches('h3,p:not(.fine),.recognition-stamp'))decreeScript.append(node);
  decreePaper.insertBefore(decreeScript,decreePaper.querySelector('.fine'));
  const topRod=document.createElement('div');topRod.className='decree-rod decree-rod-top';topRod.setAttribute('aria-hidden','true');
  const bottomRod=topRod.cloneNode();bottomRod.className='decree-rod decree-rod-bottom';
  decree.append(topRod,decreePaper,bottomRod);
  function unrollDecree(){
    decree.hidden=false;
    const reduced=state.reduce||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!reduced){
      const travel=decree.clientWidth-36;
      decreePaper.animate([{clipPath:'inset(0 0 0 100%)'},{clipPath:'inset(0 0 0 0%)'}],{duration:950,easing:'cubic-bezier(.22,.65,.25,1)'});
      topRod.animate([{transform:'translateX('+travel+'px)'},{transform:'translateX(0)'}],{duration:950,easing:'cubic-bezier(.22,.65,.25,1)'});
    }
    el('completion').scrollTop=0;
  }
  el('open-recognition').onclick=()=>afterCut('回信抵达 · 当日','同僚的复算有了回音。几人聚在书案旁，展开送来的批复。','decree');
  el('accept-recognition').onclick=()=>{state.recognition=true;save();afterCut('批复收存之后','张辅将批复与共同署名稿一并收存。拨给的纸墨也记入研究用度，留待下一轮观测。','rewards');};
  el('after-rewards').onclick=()=>afterCut('当晚 · 观测台','新纸铺上书案，几人再次来到仪器旁。获准留下的稿子，并不是研究的终点。','ending');
  el('epilogue-next').textContent='返回成果';
  el('epilogue-next').onclick=()=>{el('epilogue').close();completeJourney();};
  el('epilogue').addEventListener('cancel',e=>{e.preventDefault();el('epilogue-next').click();});
  el('review-completion').onclick=()=>{el('completion').close();openPanel('journal');};
  el('continue-world').onclick=()=>{el('completion').close();resumeWorld();};
  el('completion').addEventListener('cancel',e=>{e.preventDefault();el('completion').close();resumeWorld();});
  function near(id){const s=stations[id];return Math.hypot(camera.x-s.x,camera.z-s.z)<(id==='scope'?3.05:2.35);}
  const pinNodes=new Map();
  function makePins(){
    for(const [id,station] of Object.entries(stations)){
      const b=document.createElement('button');b.className='pin';b.textContent=station.name;
      b.setAttribute('aria-label','走近并使用'+station.name);b.onclick=()=>visit(id);
      el('place-pins').append(b);pinNodes.set(id,b);
    }
  }
  let labelNodes=[];
  function buildStarLabels(){
    const stars=[atlas.target,atlas.moon,...atlas.stars.filter(s=>s.name && s.id!==atlas.target.id && s.alt>8)
      .sort((a,b)=>a.mag-b.mag).slice(0,24)];
    labelNodes=stars.map(star=>{
      const label=document.createElement('span');label.className='sky-label'+(star.id===atlas.target.id?' target':'');
      label.textContent=star.name;return {star,label};
    });
    el('stellar-labels').replaceChildren(...labelNodes.map(it=>it.label));
  }
  function markLabels(){
    const width=scene.clientWidth,height=scene.clientHeight, occupied=[];
    for(const {star,label} of labelNodes){
      const p=renderer.projectDirection(star.az,star.alt);
      const visible=!isDaylight() && state.labels && p.visible && p.x>15 && p.x<width-72 && p.y>78 && p.y<height-110
        && !occupied.some(o=>Math.abs(o.x-p.x)<72 && Math.abs(o.y-p.y)<19);
      label.hidden=!visible;
      if(visible){label.style.transform='translate('+Math.round(p.x+(star.id==='Moon'?14:4))+'px,'+Math.round(p.y-6)+'px)';occupied.push(p);}
    }
    for(const [id,node] of pinNodes){
      const s=stations[id],p=renderer.projectPoint(s.x,s.y,s.z);
      node.hidden=aiming || !!panel || !p.visible || p.x<45 || p.x>width-45 || p.y<94 || p.y>height-90;
      if(!node.hidden){node.style.left=p.x+'px';node.style.top=p.y+'px';node.classList.toggle('current',objective()===id);}
    }
  }
  function readAngle(){
    const t=atlas.target;
    return Math.abs(diff(t.az,state.az))<=2 && Math.abs(t.alt-state.alt)<=2;
  }
  function updateAim(){
    if(!aiming)return;
    const t=atlas.target,ok=readAngle(),dx=diff(t.az,state.az),dy=t.alt-state.alt;
    const cues=[Math.abs(dx)>2?(dx>0?'向右':'向左'):'',Math.abs(dy)>2?(dy>0?'抬高':'降低'):''].filter(Boolean).join('、');
    el('record-star').disabled=!ok || !isObserving();
    el('reticle').classList.toggle('ready',ok);
    el('aim-reading').textContent='方位 '+format(state.az)+'　高度 '+format(state.alt)+'　'+(ok?'已对准 · 右键记录':cues);
    if(lens)Object.assign(camera,{x:0,y:1.83,z:0,fov:48,yaw:state.az,pitch:state.alt});
    else Object.assign(camera,{x:2.7,y:2.15,z:3.35,fov:53,yaw:321.1,pitch:-7.7});
  }
  function updateHUD(){
    const target=atlas.target;
    el('time-toggle').textContent=(isDaylight()?'切换夜晚':'切换白天')+' · T';
    el('entry-time').textContent=isDaylight()?'切换夜晚':'切换白天';
    stations.scope.name=isDaylight()?'测影仪':'简仪';
    const scopePin=pinNodes.get('scope');if(scopePin){scopePin.textContent=stations.scope.name;scopePin.setAttribute('aria-label','走近并使用'+stations.scope.name);}
    let copy;
    if(state.stage==='observeA'&&!state.introRead)copy=['第一项任务 · 了解安排','查看人物对话','按 V 查看同僚对话。读完后点击“已查看对话，开始观测”，再前往简仪。'];
    else if(aiming)copy=[lens?'窥衡视野':'简仪地平装置','寻找'+target.name,'目标方位 '+format(target.az)+'，高度 '+format(target.alt)+'。移动鼠标或用方向键微调，Esc 离开简仪；返回后再按 Esc 打开菜单。'];
    else if(state.stage==='observeA'&&isDaylight())copy=['白天 · 自由查看','切回夜晚进行星位练习','按 T 或右上角“切换夜晚”，恢复简仪和夜间星空。研究进度保持不变。'];
    else if(state.stage==='observeB'&&!isDaylight())copy=['夜晚 · 自由观星','切回白天继续测影','按 T 或右上角“切换白天”，再走近中央测影仪继续研究。'];
    else if(isObserving())copy=['第一夜 · 记录训练','观测'+target.name,'先练习使用简仪，记下星名、时刻、方向与高度，为后续太阳算法参验练习记录。'];
    else if(['align','compare'].includes(state.stage))copy=['主动学习 → 适应改造','回查核对单的原始材料','同一观测日期下，核对单写着120日和30日，却没有起算说明。到左侧书案回查，再验证对应关系。'];
    else if(['plan','booked'].includes(state.stage))copy=['适应改造 → 共同应用','确定白天测影的日期','马沙亦黑约定春分后 60 示意天观测。手记从冬至起算，请换算后交给张辅复核。'];
    else if(state.stage==='observeB')copy=['第四章 · 白天测影','先查表预报，再读影核对','走近中央测影仪，把冬至后 150 日换成表中的日数，记下预报后独立读取影长。'];
    else copy=['研究初稿已提交','查阅太阳算法改编初稿','起点对照、示意表查算和测影差值已收录；下一步用更多观测检验。'];
    ['phase-label','quest-title','quest-copy'].forEach((id,i)=>el(id).textContent=copy[i]);
    const s=stations[objective()];
    el('use').textContent=state.stage==='observeA'&&!state.introRead?'查看人物对话':(near(objective())?'使用':'走向')+s.name;
    el('world-action').hidden=aiming;el('aim-controls').hidden=!aiming;
    el('companion-cue').textContent=storyScenes[state.stage].cue;
    el('reticle').hidden=!!panel || (aiming&&!lens);
    el('inspect').textContent=lens?'看仪器转动':'沿窥衡望星';
    el('instrument-preview').hidden=!aiming || !!panel;
    el('movement').hidden=aiming || !!panel;el('hud').hidden=!!panel;
    el('labels').setAttribute('aria-pressed',String(state.labels));
    el('clock').textContent=isDaylight()?'白天 · 当地正午 · 教学测影':atlas.timeLabel;el('site').textContent=isDaylight()?'同一座观测台 · 冬至后 150 示意日':atlas.locationLabel;
    updateAim();
  }
  function paint(){
    renderer.render({daylight:isDaylight(),shadowReading:solarReading,camera:scopeView(),instrument:{az:state.az,alt:state.alt},stars:atlas.stars,moon:atlas.moon,targetName:atlas.target.name,sight:aiming&&lens&&!scopeMotion});

    if(aiming&&!panel){
      miniRenderer ||= window.ObservatoryWorld.create(el('mini-instrument'),{miniature:true});
      miniRenderer.render({camera:{x:3,y:3.2,z:4,yaw:323.13,pitch:-19.8,fov:43},instrument:{az:state.az,alt:state.alt}});
      el('mini-reading').textContent='左右 '+format(state.az)+'　·　俯仰 '+format(state.alt);
    }
    markLabels();el('bearing').textContent=direction(camera.yaw)+' '+Math.floor(wrap(camera.yaw)).toString().padStart(3,'0')+'°';
    el('compass-tape').style.backgroundPositionX=(-camera.yaw*2)+'px';
  }
  function invalidate(){dirty=true;if(!frame){lastTime=performance.now();frame=requestAnimationFrame(tick);}}
  function freePosition(x,z){
    if(Math.hypot(x,z)>9.52)return false;
    if(Math.abs(x)<1.43 && Math.abs(z)<1.12)return false;
    for(const id of ['desk','journal']){const s=stations[id];if(Math.abs(x-s.x)<1.50 && Math.abs(z-s.z)<.95)return false;}
    return true;
  }
  function stepMove(dt){
    let f=Number(held.has('w'))-Number(held.has('s')),r=Number(held.has('d'))-Number(held.has('a'));
    const len=Math.hypot(f,r);if(!len)return;
    f/=len;r/=len;const a=camera.yaw*rad, pace=dt*(held.has('shift')?6.4:3.2);
    const x=camera.x+(Math.sin(a)*f+Math.cos(a)*r)*pace,z=camera.z+(-Math.cos(a)*f+Math.sin(a)*r)*pace;
    if(freePosition(x,camera.z))camera.x=x;if(freePosition(camera.x,z))camera.z=z;updateHUD();
  }
  function guide(dt){
    const w=walk,point=w.points[0],dx=point.x-camera.x,dz=point.z-camera.z,d=Math.hypot(dx,dz);
    if(d>.04){const f=Math.min(1,dt*5.8/d);camera.x+=dx*f;camera.z+=dz*f;}
    else w.points.shift();
    const s=stations[w.id];const face=Math.atan2(s.x-camera.x,camera.z-s.z)/rad;
    camera.yaw=wrap(camera.yaw+diff(face,camera.yaw)*Math.min(1,dt*8));
    camera.pitch+=(0-camera.pitch)*Math.min(1,dt*7);
    if(!w.points.length){walk=null;interact(w.id);}
  }
  function tick(time){
    frame=0;const dt=limit((time-lastTime)/1000,0,.045);lastTime=time;
    if(scopeMotion&&time-scopeMotion.start>=scopeMotion.duration){scopeMotion=null;el('world').classList.remove('scope-transition');dirty=true;}
    const moving=!scopeMotion&&!aiming&&!modalOpen()&&(moveKeys.some(k=>held.has(k))||!!walk);
    if(moving){if(walk)guide(dt);else stepMove(dt);}
    if(dirty||moving||scopeMotion){dirty=false;paint();}
    if((moving||scopeMotion)&&!frame)frame=requestAnimationFrame(tick);
  }
  function visit(id){
    if(scopeMotion||aiming||modalOpen()||!stations[id])return;
    if(state.stage==='observeA'&&!state.introRead){openStory();return;}
    if(near(id)){walk=null;interact(id);return;}
    const s=stations[id],end={x:s.x,z:s.z+s.stop};
    if(state.reduce){Object.assign(camera,end,{yaw:0,pitch:0});interact(id);return;}
    // Use the southern aisle between the fixtures; route around the central plinth from the north.
    const points=[];
    if(camera.z<1.6){
      const aisle=camera.x>=0?2.05:-2.05;
      points.push({x:aisle,z:camera.z},{x:aisle,z:2.5});
    }else points.push({x:camera.x,z:Math.max(2.5,camera.z)});
    points.push({x:end.x,z:2.5},end);
    held.clear();walk={id,points};invalidate();
  }
  function interact(id){
    if(state.stage==='observeA'&&!state.introRead){openStory();return;}
    const s=stations[id];
    camera.yaw=wrap(Math.atan2(s.x-camera.x,camera.z-s.z)/rad);camera.pitch=0;
    if(id==='scope'){
      if(isDaylight()){
        if(state.stage==='observeB')openSolar();
        else notify(state.stage==='observeA'?'按 T 切回夜晚，先完成星位记录。':state.stage==='done'?'测影结果已保存，可到手记查阅初稿；按 T 可切回夜间观星。':'测影仪已架设，先按任务完成书案核对与测影排期。');
        return;
      }
      overview={...camera};aiming=true;lens=true;held.clear();walk=null;pointer=null;
      resumeWorld(true);
      updateAim();updateMouseState();
      animateScope({...overview},700);
    }else openPanel(id==='desk'?'desk':'journal');
    updateHUD();invalidate();
  }
  function leaveAim(){
    if(!aiming)return;
    const from={...scopeView()};scopeMotion=null;
    aiming=false;Object.assign(camera,overview || home);save();updateHUD();invalidate();
    animateScope(from,400);
  }
  function record(){
    if(scopeMotion)return;
    if(!aiming||!isObserving()||!readAngle())return;
    const night=currentNight(),t=atlas.target;
    if(state.records.some(r=>r.night===night))return;
    state.records.push({night,name:t.name,az:state.az,alt:state.alt,time:atlas.timeLabel,day:night==='A'?120:150});
    leaveAim();stage(night==='A'?'align':'done');chime();notify(t.name+'的星位已写入任务书');
    openStory(night==='B');
  }
  function openPanel(type,fromMenu=false){
    settingsFromMenu=type==='help'&&fromMenu;
    if(aiming)leaveAim();
    suspendWorld();panel=type;picked=null;el('star-info').hidden=true;
    if(document.pointerLockElement===scene)document.exitPointerLock();
    const tabletop=type==='desk'||type==='journal';
    sheet.classList.toggle('tabletop',tabletop);
    if(tabletop){
      if(!tableReturn)tableReturn={...camera};
      const station=type==='desk'?stations.desk:stations.journal;
      Object.assign(camera,{x:station.x,y:2.45,z:station.z+1.10,yaw:0,pitch:-51,fov:58});
    }
    if(!sheet.open){
      sheet.showModal();
    }
    paintSheet();updateHUD();invalidate();updateMouseState();
    if(tabletop&&!state.reduce)animateBook(false);
  }
  let bookMotion=null;
  function clearBookMotion(){
    if(bookMotion){bookMotion.animation.cancel();bookMotion.layer.remove();bookMotion=null;}
    sheet.classList.remove('book-moving');
  }
  function animateBook(closing){
    clearBookMotion();
    const width=sheet.clientWidth,height=sheet.clientHeight;
    const layer=document.createElement('div');layer.className='book-motion';layer.setAttribute('aria-hidden','true');
    const snapshot=side=>{
      const clip=document.createElement('div');clip.className='book-snapshot '+side;
      const copy=sheet.cloneNode(true);copy.removeAttribute('id');copy.className='tabletop';
      copy.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
      copy.querySelectorAll('.turning-leaf,.stationary-leaf').forEach(n=>n.remove());
      const content=copy.querySelector('.paper-head')?.nextElementSibling;if(content)content.classList.add('book-pages');
      copy.inert=true;copy.style.cssText='display:block;position:absolute;inset:0 auto auto '+(side==='right'?'-'+width/2:0)+'px;margin:0;width:'+width+'px;height:'+height+'px;border:0;box-sizing:border-box;animation:none;visibility:visible;';
      clip.append(copy);return clip;
    };
    const right=snapshot('right'),flap=document.createElement('div');flap.className='book-cover-flap';
    const front=snapshot('left'),back=document.createElement('div');front.classList.add('book-face');back.className='book-cover-back book-face';
    const label=document.createElement('span');label.textContent=panel==='desk'?'历算书册':'观测手记';back.append(label);
    flap.append(front,back);layer.append(right,flap);sheet.append(layer);sheet.classList.add('book-moving');
    const animation=flap.animate([{transform:'rotateY('+(closing?0:180)+'deg)'},{transform:'rotateY('+(closing?180:0)+'deg)'}],{duration:600,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'});
    bookMotion={animation,layer};
    animation.finished.then(()=>{clearBookMotion();if(closing)finishPanelClose(true,false);}).catch(()=>{});
  }
  function restorePanelView(){
    clearBookMotion();
    sheet.querySelectorAll('.turning-leaf,.stationary-leaf').forEach(n=>n.remove());
    if(tableReturn){Object.assign(camera,tableReturn);tableReturn=null;}
    panel='';sheet.classList.remove('tabletop','sheet-opening','sheet-closing');sheet.removeAttribute('style');el('close-sheet').textContent='×';
    updateHUD();invalidate();
  }
  function finishPanelClose(resume,returnMenu){
    clearTimeout(sheetCloseTimer);sheetCloseTimer=0;
    if(sheet.open)sheet.close();
    sheetClosing=false;restorePanelView();
    if(resume&&returnMenu){openMenu();return;}
    if(resume)resumeWorld();
  }
  function closePanel(resume=true){
    if(!sheet.open||sheetClosing)return;
    const returnMenu=panel==='help'&&settingsFromMenu;settingsFromMenu=false;
    const animated=resume&&sheet.classList.contains('tabletop')&&!state.reduce;
    if(!animated){finishPanelClose(resume,returnMenu);return;}
    sheetClosing=true;animateBook(true);
  }
  sheet.addEventListener('close',()=>{
    if(panel&&!sheet.open&&!sheetClosing){restorePanelView();resumeWorld();}
  });
  sheet.addEventListener('cancel',e=>{e.preventDefault();closePanel();});
  const link=(url,label)=>'<a target="_blank" rel="noopener" href="'+url+'">'+label+'</a>';
  function evidence(){
    return '<details><summary>人物与时间线 · 跨文明的天文交流</summary><h3>1382年 · 合作译书</h3><p>伊斯兰天文知识随人员与书籍传入中国。明廷组织吴伯宗、李翀与马沙亦黑等回回学者合作译书，既解释原文，也传授方法。这里的回回历法是天文历算体系，不等同于宗教阴历。</p><h3>1385年至约1388年 · 学习与转述</h3><p>天文官张辅、成著、侯政奉命向回回学者学习，三年后带回笔记，元统随后研究。本游戏把三位人物安排在同一张书案前，是教学演绎；具体会面及直接师承并无据此确认。</p><h3>1396年 · 研究与改编</h3><p>元统完成《纬度太阳通径》，尝试将回回太阳计算改为符合中国冬至起算惯例的形式，并调整表格和算法。技术意义在于适配本地使用，不能仅由起点改变断言精度提高。'+link(sourceShi,'石云里，2012，第 33–34 页')+'</p><h3>持续整合</h3><p>回回历算在中国与官方历法长期参用。这个跨度描述的是历算传统，不是游戏小组的工作年限。'+link(sourceTables,'van Dalen 与 Yano，1998')+'</p></details>';
  }
  function rulerMarkup(){
    return '<div class="rulers"><small>元统的计算栏 · 冬至起算</small><div class="scale"><span style="left:0">冬至 0</span><span class="event" style="left:45%">春分 90</span><span class="observation-mark" style="left:60%">观测 A</span></div><small>马沙亦黑的太阳计算栏 · 春分起算</small><div id="lower-scale" class="scale lower"><span class="event" style="left:0">春分 0</span><span class="observation-mark" style="left:15%">观测 A</span></div></div>';
  }
  function deskPage(){
    let body='<h3>张辅的核对单</h3><p>观测日期：同一晚，观测 A。摘自元统的材料：<strong>120日</strong>；摘自马沙亦黑的材料：<strong>30日</strong>。来源已注明，起算说明未抄上。</p><h3>回查两人的原始材料</h3><details><summary>元统的材料 · 查看本地观测簿栏首</summary><p>栏首：从冬至起算。此栏记录：120示意日。原簿的日期与数值不需要改动。</p></details><details><summary>马沙亦黑的材料 · 查看太阳计算说明</summary><p>太阳计算示意表：从春分起算。此日注记：30示意日。查表时应输入春分起算日数。</p></details><p>张辅从两人的材料分别摘抄了同一天的日数，漏抄了各自的栏首说明。回查后，用右侧示意尺核对两种表示，给核对单补齐说明。</p><p class="fine">漏抄情节为虚构；90日差值为教学简化，不是历史改编的原因。</p>';
    if(['align','compare'].includes(state.stage)){
      body+='<section class="work-block">'+rulerMarkup();
      if(state.stage==='align'){
        body+='<label for="align-shift">移动下尺，让同一个春分重合</label><input class="slider" id="align-shift" type="range" min="0" max="120" step="1"><div class="scale-note" id="align-msg"></div><div class="sheet-actions"><button class="primary" id="lock-rulers">锁定对应</button><button id="align-assist">辅助对齐</button></div>';
      }else body+='<p>分别沿两把尺数到观测 A。</p><div class="sheet-actions"><button id="count-w">从冬至数</button><button id="count-s">从春分数</button></div><p class="scale-note" id="counts"></p><button id="apply-map" class="primary">写入手记</button>';
      body+='</section><p class="fine">尺子只演示起算点转换；它不是元统使用过的仪器。一年 360 示意天、冬至至春分 90 天均为教学简化。</p>';
    }else body+='<p class="scale-note">'+(state.stage==='observeA'?'中央简仪旁可以记录第一颗星，再来对照日期。':'观测 A 的两种表示已写入手记：冬至后 120 示意天，春分后 30 示意天。')+'</p>';
    return '<div class="book-page">'+body+'</div><div class="book-page">'+evidence()+'</div>';
  }
  function journalPage(){
    const first=state.records.some(r=>r.night==='A'),second=!!state.solar;
    const tasks=[
      [state.introRead||state.stage!=='observeA','查看人物对话，了解今晚的任务安排'],
      [first,'在简仪上观测轩辕十四，记录狮子座的目标星'],
      [state.stage!=='observeA'&&state.stage!=='align','在历算书案对齐两把尺上的春分'],
      [state.counts.length===2,'从冬至与春分分别数到观测 A'],
      [state.stage==='booked'||state.stage==='observeB'||state.stage==='done','安排春分后 60 示意天的白天测影'],
      [second,'换算查表、独立读影，提交核对结果']
    ];
    let body='<h3>约1388年 · 共同整理历算说明</h3><p>马沙亦黑解释来自伊斯兰天文传统的原法，张辅转述学习笔记，元统研究如何配合本地记录使用。你协助找回说明、换算输入并核验模拟日影。</p><p class="fine">人物有历史依据；本场会面、对白与算例为演绎。1396年的著述在后续单独交代。</p><ol class="task-list">'+
      tasks.map(([done,text])=>'<li class="'+(done?'complete':'')+'"><span aria-hidden="true">'+(done?'✓':'○')+'</span>'+text+'</li>').join('')+'</ol>';
    let records='<h3>观测记录</h3>';
    if(!state.records.length)records+='<p class="fine">尚无观测记录。</p>';
    for(const r of state.records){
      // Only display catalog names and timestamp strings generated by this version.
      const entry=window.ObservatorySky.forObservation(r.night==='B'?'B':'A');
      records+='<div class="record"><strong>'+entry.target.name+' · '+(r.night==='A'?'狮子座':'牧夫座')+' · '+(r.night==='A'?'第一夜':'第二夜')+'</strong><span>'+entry.timeLabel+'</span><span>实读方位 '+format(r.az)+'　高度 '+format(r.alt)+'</span></div>';
    }
    if(['plan','booked'].includes(state.stage) && !aiming){
      records+='<section class="planning-block"><h3>安排春分后 60 示意天的任务</h3><p id="plan-response" role="status">马沙亦黑使用春分起算；手记从冬至起算。把约定换算后交给张辅复核。</p><label for="plan-day">选择冬至起算的示意天</label><input class="slider" id="plan-day" type="range" min="100" max="170" step="1"><div id="plan-counts" class="range-result"></div><button class="primary" id="book-day">安排观测</button><button class="primary" id="travel-day">进入白天测影</button><p class="fine">日期与测影均为教学算例。进入测影场后先计算预报，再独立读影。</p></section>';
    }
    if(state.stage==='observeB')records+='<button id=solar-open class=primary>进入白天测影场</button>';
    if(state.stage==='done'&&state.solar)records+='<h3>太阳算法改编初稿 · 教学算例</h3><p>冬至后 150 日 − 90 日 = 春分后 60 日。所选表项：高度 65°；表杆 2 米。</p><p>影长预报 '+Number(state.solar.predicted).toFixed(2)+' 米，模拟实读 '+Number(state.solar.measured).toFixed(2)+' 米，差值 '+Number(state.solar.residual).toFixed(2)+' 米。</p><p>张辅按原表复算，预报相同：本算例的起点适配通过复核。实读差值保留，更多表项与精度检验待续。</p>';
    else if(['align','compare'].includes(state.stage))records+='<p class="scale-note">前往左侧历算书案，对齐两把时间尺。</p>';
    if(state.recognition)records+='<h3>约1388年之后 · 剧情成果</h3><p>在持续参校的演绎中，整理稿获准留存。共同署名：元统、马沙亦黑、张辅、你。原法、译释与本地换算步骤分别标明。</p><p>嘉奖：研究用纸墨与继续观测的支持。批复要求保留未定之处，继续校核。</p><p class="fine">批复与奖励为虚构，不表示本组成果纂入《大统历》。</p><h3>1396年 · 历史中的著述</h3><p>元统完成《纬度太阳通径》，对回回太阳推算的起点及配套方法进行改编。这是长期研究的成果，不能归因于本局练习稿。</p>';
    return '<div class="book-page">'+body+'</div><div class="book-page">'+records+evidence()+'</div>';
  }
  function helpPage(){
    const musicSettings='';
return musicSettings+'<p>点击进入观测台后自动锁定鼠标，移动鼠标控制准星。左键查看星点或使用设施；WASD 行走，Shift 跑步，E 切换星名，T 切换白天与夜晚，F 使用附近设施，V 重读当前人物对话。Tab 打开任务书；合卷后恢复锁定，观测场景中按 Esc 打开菜单；菜单中点击“继续观测”恢复锁定。触屏可拖动环顾并用方向键行走。</p><p>沿简仪窥衡观测时保持鼠标锁定，移动鼠标调整指向，右键记录目标星位；H 指向目标附近，I 查看仪器转动，第一次 Esc 只离开简仪，返回后再按 Esc 打开菜单。按住 Shift 并使用方向键可微调。</p><div class="sheet-actions"><button id="full">全屏切换</button><button id="sound">提示音'+(state.sound?' · 开':' · 关')+'</button><button id="motion">减少移动动画'+(state.reduce?' · 开':' · 关')+'</button></div><details><summary>星空与场景依据</summary><p>星点按北京的观测地点和所示时刻投影，星名旁的方位以正北为 0°，向东递增。山谷和建筑为教学场景。简仪采用地平观测部分的结构意象。'+link(museum,'中国国家博物馆藏品说明')+'</p><p id="catalog-note"></p></details><div class="sheet-actions"><button id="reset">重新开始研究任务</button></div><p class="fine"><a href="classic.html">打开旧版及其本地进度</a></p>';
  }
  function paintSheet(){
    const meta={desk:['历算书案','不同的起算点'],journal:['任务书','太阳算法改编研究'],help:['观测台','操作与设置']}[panel];
    if(!meta)return;
    el('sheet-tag').textContent=meta[0];el('sheet-title').textContent=meta[1];
    pages.innerHTML=panel==='desk'?deskPage():panel==='journal'?journalPage():helpPage();
    if(sheet.classList.contains('tabletop')){el('close-sheet').textContent='合卷  ×';}
    if(el('lower-scale'))setupRulers();
    if(el('plan-day'))syncPlan();
    if(sheet.classList.contains('tabletop'))paginateBook();
    if(el('catalog-note'))el('catalog-note').innerHTML='恒星来自'+link('https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50','耶鲁亮星表第五版')+'。这里选取 2,195 颗视星等不超过 5.25 的星，按日期换算岁差、自行和本地恒星时，显示几何方位和高度。月亮采用两夜的 USNO 离线历表，含月相和视差修正；月面直径为便于辨识显示为两倍。';
  }
  function paginateBook(){
    sheet.querySelectorAll('.turning-leaf,.stationary-leaf').forEach(n=>n.remove());
    // Keep every paragraph and control accessible by turning pages, without scrollbars.
    const allLeaves=[];
    for(const column of pages.querySelectorAll('.book-page')){
      const items=[];
      for(const child of [...column.children]){
        if(child.tagName==='DETAILS'){
          const heading=document.createElement('h3');heading.textContent=child.querySelector('summary').textContent;
          items.push(heading,...[...child.children].filter(n=>n.tagName!=='SUMMARY'));
        }else items.push(child);
      }
      // Keep a section heading with its paragraph; let long task lists turn naturally.
      const grouped=[];
      for(let i=0;i<items.length;i++){
        const item=items[i];
        if(item.tagName==='H3' && items[i+1]?.tagName==='P'){
          const section=document.createElement('section');section.append(item,items[++i]);grouped.push(section);
        }else if(item.classList.contains('task-list')){
          for(const task of [...item.children]){const list=document.createElement('ol');list.className='task-list';list.append(task);grouped.push(list);}
        }else grouped.push(item);
      }
      column.replaceChildren();
      const content=document.createElement('div');content.className='leaf-content';
      const nav=document.createElement('div');nav.className='leaf-nav';
      nav.innerHTML='<button type="button" aria-label="上一页">‹ 前页</button><span></span><button type="button" aria-label="下一页">后页 ›</button>';
      column.append(content,nav);
      const leaves=[];let leaf;
      const addLeaf=()=>{leaf=document.createElement('div');leaf.className='leaf';content.append(leaf);leaves.push(leaf);};
      addLeaf();
      for(const item of grouped){
        leaf.append(item);
        if(leaf.scrollHeight>leaf.clientHeight+1 && leaf.children.length>1){
          item.remove();leaf.hidden=true;addLeaf();leaf.append(item);
        }
      }
      allLeaves.push(...leaves);
    }
    const columns=[...pages.querySelectorAll('.book-page')];
    const contents=columns.map(c=>c.querySelector('.leaf-content'));
    const navs=columns.map(c=>c.querySelector('.leaf-nav'));
    navs[0].innerHTML='<button aria-label="上一页">‹ 向前翻</button><span></span>';
    navs[1].innerHTML='<span></span><button aria-label="下一页">向后翻 ›</button>';
    const prev=navs[0].querySelector('button'),next=navs[1].querySelector('button');
    let spread=0,busy=false;
    const total=Math.ceil(allLeaves.length/2);
    const show=()=>{
      contents.forEach((content,side)=>{
        content.replaceChildren();const index=spread*2+side,leaf=allLeaves[index];
        if(leaf){leaf.hidden=false;content.append(leaf);}
        navs[side].querySelector('span').textContent=leaf?'第 '+(index+1)+' 页 · 共 '+allLeaves.length+' 页':'卷末';
      });
      prev.disabled=spread===0;next.disabled=spread===total-1;
    };
    const turn=direction=>{
      if(busy)return;
      if(state.reduce){spread+=direction;show();return;}
      busy=true;
      const w=sheet.clientWidth,h=sheet.clientHeight,half=w/2;
      // Capture the whole paper, including its margins, running header and page number.
      const snapshot=()=>{
        const copy=sheet.cloneNode(true);copy.querySelector('#pages').classList.add('book-pages');
        copy.removeAttribute('id');copy.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
        copy.querySelectorAll('.turning-leaf,.stationary-leaf').forEach(n=>n.remove());
        Object.assign(copy.style,{position:'absolute',inset:'auto',left:'0px',top:'0px',width:w+'px',height:h+'px',border:'0',margin:'0',maxWidth:'none',maxHeight:'none',animation:'none',boxShadow:'none',borderRadius:'0',display:'block'});
        copy.setAttribute('aria-hidden','true');return copy;
      };
      const old=snapshot();spread+=direction;show();const upcoming=snapshot();prev.disabled=next.disabled=true;
      const side=direction>0?1:0;
      const face=(copy,index,className)=>{
        const element=document.createElement('div');element.className=className;
        copy.style.left=(-index*half)+'px';element.append(copy);return element;
      };
      const stationary=face(old.cloneNode(true),1-side,'stationary-leaf');
      Object.assign(stationary.style,{left:((1-side)*half)+'px',width:half+'px',height:h+'px'});
      const flap=document.createElement('div');flap.className='turning-leaf '+(direction>0?'forward':'backward');flap.setAttribute('aria-hidden','true');
      Object.assign(flap.style,{left:(side*half)+'px',top:'0px',width:half+'px',height:h+'px'});
      flap.append(face(old,side,'turn-face front'),face(upcoming,1-side,'turn-face back'));
      sheet.append(stationary,flap);
      const animation=flap.animate([
        {transform:'perspective(4000px) rotateY(0deg)',boxShadow:'0 1px 1px #36220e20'},
        {transform:'perspective(4000px) rotateY('+(direction>0?-85:85)+'deg)',boxShadow:'14px 10px 24px #36220e40',offset:.48},
        {transform:'perspective(4000px) rotateY('+(direction>0?-180:180)+'deg)',boxShadow:'0 1px 1px #36220e20'}
      ],{duration:850,easing:'cubic-bezier(.3,.05,.25,1)',fill:'forwards'});
      animation.onfinish=()=>{if(!flap.isConnected)return;flap.remove();stationary.remove();busy=false;show();};
    };
    prev.onclick=()=>turn(-1);next.onclick=()=>turn(1);show();
  }

  function rulersMatch(){
    const width=el('lower-scale').clientWidth;
    return width>0 && Math.abs(90-state.shift)*.005*width<=8;
  }
  function syncScale(){
    const scale=el('lower-scale'),shift=state.stage==='align'?state.shift:90;
    scale.style.transform='translateX('+(shift*.5)+'%)';
    if(state.stage==='align'){
      el('align-shift').value=shift;
      const ready=rulersMatch();
      el('lock-rulers').disabled=!ready;
      el('align-msg').textContent=ready?'马沙亦黑：很好，两尺的春分相合了，请锁定。':shift<3?'张辅：两个零代表不同日子，试着把春分对齐。':'马沙亦黑：请看两尺的“春分”，让同一时刻相合。';
    }else{
      const labels={w:'冬至后 120 示意天',s:'春分后 30 示意天'};
      for(const k of ['w','s'])el('count-'+k).setAttribute('aria-pressed',String(state.counts.includes(k)));
      el('counts').textContent=state.counts.map(k=>labels[k]).join('　＝　');
      el('apply-map').disabled=state.counts.length<2;
    }
  }
  function setupRulers(){
    syncScale();
    if(state.stage!=='align')return;
    el('align-shift').oninput=e=>{state.shift=Number(e.target.value);syncScale();save();};
    const scale=el('lower-scale');let drag=null;
    scale.onpointerdown=e=>{drag={x:e.clientX,shift:state.shift};scale.setPointerCapture(e.pointerId);};
    scale.onpointermove=e=>{if(!drag)return;state.shift=limit(drag.shift+(e.clientX-drag.x)*200/scale.clientWidth,0,120);syncScale();};
    scale.onpointerup=scale.onpointercancel=()=>{drag=null;save();};
  }
  function syncPlan(){
    const booked=state.stage==='booked';
    el('plan-day').value=state.planned;el('plan-day').disabled=booked;
    el('plan-counts').textContent='冬至后 '+state.planned+' 天　＝　春分后 '+(state.planned-90)+' 天';
    el('plan-response').textContent=booked?'张辅：已复核，两种写法指向同一天。':state.planned===150?'张辅：九十加六十是一百五十，可以安排了。':'张辅：再看右边的春分日数，要与约定的 60 对上。';
    el('book-day').hidden=booked;el('book-day').disabled=state.planned-90!==60;el('travel-day').hidden=!booked;
    el('plan-day').oninput=e=>{state.planned=Number(e.target.value);syncPlan();save();};
  }
  pages.addEventListener('input',e=>{if(e.target.id!=='music-volume')return;musicVolume=Number(e.target.value)/100;cancelAnimationFrame(musicFade);bgm.volume=musicVolume;el('music-level').textContent=Math.round(musicVolume*100)+'%';saveMusic();});
  pages.onclick=e=>{
    const id=e.target.closest('button')?.id;
    switch(id){
      case 'music-toggle':musicEnabled=!musicEnabled;saveMusic();if(musicEnabled)startMusic();else stopMusic();paintSheet();break;
      case 'align-assist':state.shift=90;syncScale();save();break;
      case 'lock-rulers':if(!rulersMatch())return;state.shift=90;stage('compare');chime();paintSheet();openStory();break;
      case 'count-w':case 'count-s':{const k=id.slice(-1);if(!state.counts.includes(k))state.counts.push(k);syncScale();save();break;}
      case 'apply-map':if(state.counts.length!==2)return;stage('plan');closePanel(false);notify('同日对应已保存，去右侧手记台安排白天测影。');openStory();break;
      case 'book-day':if(state.planned-90!==60)return;stage('booked');syncPlan();openStory();break;
      case 'solar-open':closePanel();notify('走近中央测影仪，按 F 使用');break;
      case 'travel-day':if(state.stage!=='booked')return;closePanel(false);suspendWorld();playTransition(false,()=>{state.lightMode='day';stage('observeB');Object.assign(camera,home);updateSky();updateHUD();invalidate();},'day',()=>{notify('天光已亮 · 中央仪器已换为测影仪');openStory();});break;
      case 'sound':state.sound=!state.sound;save();chime();paintSheet();break;
      case 'motion':state.reduce=!state.reduce;save();paintSheet();break;
      case 'full':if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else el('world').requestFullscreen?.().catch(()=>notify('当前窗口无法切换全屏'));break;
      case 'reset':resetJourney();break;
    }
  };
  function resetJourney(){
    if(!confirm('清除本游戏的观测记录，从夜间记录训练重新开始？'))return;
    startMusic();
    const fromCover=el('cover').open;if(fromCover)el('cover').close();
    seenChats.clear();
    try{localStorage.removeItem(storyKey);localStorage.removeItem(seenChatsKey);}catch{}
    suspendWorld();closePanel(false);el('entry').close();
    aiming=false;overview=null;tableReturn=null;state=fresh();camera={...home};
    save();updateSky();updateHUD();invalidate();if(fromCover)playTransition(false);else openStory();
  }
  function look(dx,dy){
    if(scopeMotion)return;
    // Apply the same gentle reduction to mouse, touch and keyboard rotation.
    dx*=.8;dy*=.8;
    walk=null;
    if(aiming){state.az=wrap(state.az+dx);state.alt=limit(state.alt+dy,0,88);updateAim();}
    else{camera.yaw=wrap(camera.yaw+dx);camera.pitch=limit(camera.pitch+dy,-74,85);}
    invalidate();
  }
  function pickStar(x,y){
    if(aiming||panel)return;
    const fixture=renderer.pickFixture(x,y);
    if(fixture){visit(fixture);return;}
    if(isDaylight())return;
    let match=null,best=20;
    for(const s of [atlas.moon,...atlas.stars]){
      if(s.alt<7)continue;
      const p=renderer.projectDirection(s.az,s.alt),d=Math.hypot(x-p.x,y-p.y);
      if(p.visible&&d<best){best=d;match=s;}
    }
    picked=match;el('star-info').hidden=!picked;
    if(picked){
      el('star-name').textContent=picked.name || picked.id;
      el('star-reading').textContent='方位 '+format(picked.az)+'（'+direction(picked.az)+'）　高度 '+format(picked.alt)+(picked.id==='Moon'?' · '+picked.phase+' · 亮面 '+Math.round(picked.illumination*100)+'%':' · 视星等 '+picked.mag.toFixed(2));
    }
  }
  scene.onpointerdown=e=>{
    if(modalOpen())return;
    if(e.button===2){e.preventDefault();if(aiming){if(readAngle())record();else notify('元统：准星还未对准 '+atlas.target.name+'，再慢慢调一点。');}return;}
    if(e.button!==0)return;
    if(e.pointerType==='mouse' && document.pointerLockElement!==scene && scene.requestPointerLock){
      resumeWorld(aiming);
      return;
    }
    if(document.pointerLockElement===scene){
      const bounds=scene.getBoundingClientRect();pickStar(bounds.width/2,bounds.height/2);return;
    }
    walk=null;scene.setPointerCapture(e.pointerId);
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};};
  scene.onpointermove=e=>{
    if(modalOpen())return;
    if(document.pointerLockElement===scene){look(e.movementX*(aiming?.095:.19),-e.movementY*(aiming?.095:.19));return;}
    if(!pointer||e.pointerId!==pointer.id)return;
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y,f=aiming?.095:.19;
    pointer.moved ||= Math.hypot(e.clientX-pointer.startX,e.clientY-pointer.startY)>3;
    if(pointer.moved)look(dx*f,-dy*f);pointer.x=e.clientX;pointer.y=e.clientY;
  };
  scene.onpointerup=e=>{if(!pointer||e.pointerId!==pointer.id)return;if(!pointer.moved)pickStar(e.clientX,e.clientY);pointer=null;if(aiming)save();};
  scene.onpointercancel=()=>pointer=null;
  scene.addEventListener('contextmenu',e=>e.preventDefault());
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape')escapeHeld=true;
    if(scopeMotion&&e.key!=='Escape'){e.preventDefault();return;}
    if(el('solar-lab').open||el('epilogue').open)return;
    if(transitioning||el('cover').open||el('completion').open||el('story').open||el('entry').open||el('exit-screen').open)return;
    if(e.key==='Tab'&&!panel){e.preventDefault();openPanel('journal');return;}
    if(e.key==='Escape'){
      e.preventDefault();if(e.repeat)return;
      if(performance.now()-instrumentEscapeAt<250)return;
      if(sheet.open)closePanel();
      else if(aiming){
        instrumentEscapeAt=performance.now();
        relockNeeded=canLock();relockReleasedAt=performance.now();
        leaveAim();resumeWorld();
      }else openMenu();
      return;
    }
    if(panel||e.altKey||e.metaKey||e.ctrlKey)return;
    const k=e.key.toLowerCase();
    if(k==='t'&&!e.repeat){e.preventDefault();switchTime();return;}
    if(k==='v'&&!e.repeat){openStory();return;}
    if(aiming&&k==='h'){el('assist-aim').click();return;}
    if(aiming&&k==='i'){el('inspect').click();return;}
    if(aiming&&k==='r'){record();return;}
    if(k==='e'&&!e.repeat){e.preventDefault();state.labels=!state.labels;save();updateHUD();invalidate();return;}
    if(k==='f'&&!e.repeat){if(aiming){if(readAngle())record();else notify('元统：先确认目标，让星点落入准星。');}else{
      const nearest=Object.keys(stations).filter(near).sort((a,b)=>Math.hypot(camera.x-stations[a].x,camera.z-stations[a].z)-Math.hypot(camera.x-stations[b].x,camera.z-stations[b].z))[0];visit(nearest||objective());
    }return;}
    if(k==='shift'&&!aiming){held.add(k);invalidate();return;}
    if(moveKeys.includes(k)&&!aiming){e.preventDefault();walk=null;held.add(k);invalidate();return;}
    const arrows={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,1],arrowdown:[0,-1]};
    if(arrows[k]){e.preventDefault();const n=aiming?(e.shiftKey?.2:1):3.5;look(arrows[k][0]*n,arrows[k][1]*n);}
  });
  window.addEventListener('keyup',e=>{
    held.delete(e.key.toLowerCase());
    if(e.key==='Escape'){
      escapeHeld=false;instrumentEscapeAt=-Infinity;
      if(resumeAfterEscape){
        resumeAfterEscape=false;
        // Finish the native Escape event before requesting the new lock.
        setTimeout(resumeWorld,0);
      }
    }
  });
  window.addEventListener('blur',()=>{held.clear();pointer=null;escapeHeld=false;resumeAfterEscape=false;});
  document.addEventListener('pointerlockchange',()=>{
    pointer=null;held.clear();
    if(document.pointerLockElement!==scene)lastUnlockAt=performance.now();
    if(document.pointerLockElement===scene){
      lockPending=false;relockNeeded=false;relockReleasedAt=0;clearTimeout(relockTimer);relockTimer=0;
      if(modalOpen()){document.exitPointerLock();return;}
      notify('鼠标已锁定 · F 使用 · Tab 任务书 · V 群聊 · Esc 菜单');
    }else if(aiming&&!lockPending&&canLock()){
      // Chromium may consume Escape before the page receives keydown.
      // Consume this first Escape as instrument exit, never as menu opening.
      instrumentEscapeAt=performance.now();
      relockNeeded=true;relockReleasedAt=performance.now();
      leaveAim();resumeWorld();
    }else if(relockNeeded&&!modalOpen()){
      // A delayed unlock belongs to the same instrument-exit action.
      relockReleasedAt=performance.now();resumeWorld();
    }else if(!modalOpen()&&!aiming&&!lockPending&&canLock()){
      // Browsers can handle Esc before delivering keydown. Keep the cursor inside a menu.
      openMenu();
    }
    updateMouseState();
  });
  document.addEventListener('pointerlockerror',()=>{
    lockPending=false;
    if(aiming)openMenu();
    else if(relockNeeded)notify('单击画面恢复视角控制');
    else if(!modalOpen()&&canLock())openMenu();
    updateMouseState();
  });
  const steps={forward:'w',left:'a',right:'d',back:'s'};
  for(const b of document.querySelectorAll('[data-step]')){
    const k=steps[b.dataset.step];b.onpointerdown=e=>{e.preventDefault();walk=null;held.add(k);b.setPointerCapture(e.pointerId);invalidate();};
    b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>held.delete(k);
  }
  el('use').onclick=()=>visit(objective());
  el('labels').onclick=()=>{state.labels=!state.labels;save();updateHUD();invalidate();};
  el('notes').onclick=()=>openPanel('journal');
  el('exit-aim').onclick=()=>{leaveAim();resumeWorld();};
  el('inspect').onclick=()=>{lens=!lens;updateHUD();invalidate();};
  el('assist-aim').onclick=()=>{state.az=wrap(atlas.target.az-3);state.alt=atlas.target.alt-3;updateAim();invalidate();notify('元统：向右、向上微调，让星点落入准星。');};
  el('record-star').onclick=record;el('close-sheet').onclick=()=>closePanel();el('close-star').onclick=()=>el('star-info').hidden=true;
  window.addEventListener('resize',()=>{invalidate();if(panel)paintSheet();});
  try {
    renderer=window.ObservatoryWorld.create(scene);makePins();updateSky();updateHUD();invalidate();
    try{
      const returning=!!localStorage.getItem(storyKey);
      el('start-game').textContent=returning?'继续观测':'开始观测';
      el('cover-progress').textContent=returning?'观测记录已保存 · '+storyScenes[state.stage].title:'第一夜 · 山间观测台';
      el('cover').showModal();el('cover').focus({preventScroll:true});
    }catch{el('cover').showModal();}
    updateMouseState();
  } catch(error){
    el('failure').hidden=false;el('reason').textContent='无法初始化场景。可使用兼容版继续观测。';console.error(error);
  }
})();

