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
    scope:{name:'Jianyi instrument', x:0, y:2.8, z:0, stop:2.2},
    desk:{name:'Calculation desk', x:-3.9, y:1.5, z:-1.6, stop:1.35},
    journal:{name:'Observation Notes', x:3.8, y:1.5, z:-1.4, stop:1.35}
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
  const direction = az => ['N','NE','E','SE','S','SW','W','NW'][Math.floor((wrap(az)+22.5)/45)%8];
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
    }).catch(()=>notify('The background music cannot be played temporarily. You can turn it back on in the settings.'));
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
    el('mouse-state').textContent=locked?'Esc Open menu':relockNeeded?'Click to lock mouse':'Open observation menu';
    el('mouse-state').setAttribute('aria-label',locked?'Mouse locked, press Esc to open menu':relockNeeded?'Click to restore mouse lock':'Continue observing after opening the menu');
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
        notify('Restoring camera control...');return;
      }
    }
    if(document.pointerLockElement===scene||lockPending)return;
    lockPending=true;const request=++lockRequest;
    const settled=()=>{
      if(request!==lockRequest)return;
      lockPending=false;updateMouseState();
      if(!modalOpen()&&document.pointerLockElement!==scene){
        if(relockNeeded)notify('Click on the screen to restore perspective control');else openMenu();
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
    el('enter-world').textContent='Continue';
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
    if(state.stage==='observeA'&&!state.introRead)el('story-task').textContent='First, read the dialogue to learn the plan for tonight. Then choose “Read the dialogue. Begin observing”.';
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
      image.alt=person.name+'artistic interpretation of vertical painting';image.draggable=false;bio.append(image);
    }
    const description=document.createElement('div');description.className='character-description';
    const heading=document.createElement('strong');heading.textContent=person.name+' · '+person.role;
    const biography=document.createElement('p');biography.textContent=person.bio;description.append(heading,biography);
    if(artwork){
      const credit=document.createElement('small');credit.className='character-art-credit';
      credit.textContent='The characters are AI artistic interpretations and are not real historical portraits. '+window.ObservatoryStory.artCredit;description.append(credit);
    }
    bio.append(description);bio.hidden=false;
    for(const button of el('story-cast').children)button.setAttribute('aria-expanded',String(button.dataset.person===id));
  };
  el('story-wrong').onclick=()=>{
    const data=storyScenes[state.stage];
    const animateChat=!state.reduce&&!seenChats.has(state.stage);
    seenChats.add(state.stage);
    try{localStorage.setItem(seenChatsKey,JSON.stringify([...seenChats]));}catch{}if(!data.question||el('story-wrong').disabled)return;
    el('story-feedback').replaceChildren(chatMessage('you',data.question),chatMessage('ma',data.answer.replace(/^Mashayihei:/,'')));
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
    el('transition-title').textContent=onCovered?(destination==='day'?'Preparing daytime shadow measurements':'Entering night stargazing'):returning?'Observation is being resumed':'Calibrating star chart';
    el('transition-detail').textContent=onCovered?(destination==='day'?'Dawn · Setting up the gnomon':'The starry sky gradually appears·Restore the central Jianyi instrument'):returning?'Load a saved observatory':'Expand the mountain observatory';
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
    },destination,()=>{resumeWorld();notify(destination==='day'?'Switched to daytime · Central gnomon ready':'Night has been switched · Central Jianyi instrument is ready');});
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
    const messages={align:'Recording completed · Next to understand another set of rules',compare:'The same vernal equinox is aligned · The two starting points can be converted to each other',plan:'Adaptation completed·Write the new convention into local notes',booked:'Common application · The measurement date has been verified',done:'Shadow checked · Adaptation draft submitted'};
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
  const laterButton=document.createElement('button');laterButton.id='later-story';laterButton.className='primary';laterButton.textContent='later story';completionIntro.append(laterButton);
  const afterTransition=document.createElement('section');afterTransition.id='after-transition';afterTransition.hidden=true;
  afterTransition.innerHTML='<small>Translating the Sky · Epilogue</small><h3 id="after-time"></h3><p id="after-event"></p><button id="after-next" class="primary">continue story</button>';
  recognition.prepend(afterTransition);
  const rewardScene=document.createElement('section');rewardScene.id='recognition-rewards';rewardScene.hidden=true;
  rewardScene.innerHTML='<small>Joint achievements·recorded in the notebook</small><h3>Retain for comparison</h3><p>Co-signed: Yuan Tong, Mashayihei, Zhang Fu, you</p><p class="recognition-reward">Calendar Explanation Draft · Colleagues’ Marks · Research Paper and Ink</p><p>Approved for colleagues to study, test and compare, with support for further observations.</p><p class="fine">Recognition and awards are fictional teaching plots.</p><button id="after-rewards" class="primary">Return to colleagues</button>';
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
      if(next==='ending')popAfterChat('ending',()=>afterCut('The twenty-ninth year of Hongwu · 1396','Years pass. The historical Yuan Tong completes Weidu Taiyang Tongjing, recording his research on Huihui solar calculations. The dramatized story ends here; what follows describes documented developments.','history'));
    });
  }
  laterButton.onclick=()=>{stopAfterStory();afterCut('After c. 1388 · Continued comparison','In the following educational dramatization, everyone sorted out the original method, translation and local conversion steps. The explanation draft was sent to colleagues for recalculation, and the observatory received a reply.','chat');};
  for(const id of ['open-recognition','accept-recognition','after-rewards'])el(id).hidden=true;
  el('completion').addEventListener('close',stopAfterStory);
  const fastHint=document.createElement('small');fastHint.className='after-fast-hint';fastHint.textContent='Left click to fast forward · Show all messages in the conversation first';recognition.append(fastHint);
  el('completion').addEventListener('click',e=>{
    if(e.button!==0||e.target.closest('button,a,summary,input')||!el('completion').classList.contains('after-story'))return;
    if(afterChatSkip){afterChatSkip();return;}
    const animations=recognition.getAnimations({subtree:true}).filter(a=>a.playState==='running');
    if(animations.length){animations.forEach(a=>a.finish());return;}
    if(afterPending)afterPending();
  });
  const historyButton=document.createElement('button');historyButton.textContent='Historical background and sources';historyButton.onclick=()=>{el('completion').close();el('epilogue').showModal();el('epilogue').scrollTop=0;};afterActions.append(historyButton);
  // Reuse the same cast portraits and message renderer as the main story chat.
  for(const section of recognition.querySelectorAll('.recognition-story, #recognition-ending')){
    const messages=[...section.querySelectorAll(':scope > p')].filter(p=>p.querySelector('strong'));
    const log=document.createElement('div');log.className='recognition-chat';log.setAttribute('role','log');log.setAttribute('aria-label','Follow-up dialogue with colleagues at the Observatory');
    const heading=document.createElement('div');heading.className='chat-notice';heading.textContent='Observatory colleagues Yuan Tong, Mashayihei, Zhang Fu and you';log.append(heading);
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
  el('open-recognition').onclick=()=>afterCut('Reply arrives on the same day','Colleagues’ recalculations have echoes. Several people gathered around the desk and unfolded the sent approval.','decree');
  el('accept-recognition').onclick=()=>{state.recognition=true;save();afterCut('After approval and storage','Zhang Fu kept the reply together with the jointly signed draft. The allocated paper and ink will also be recorded as research expenses and will be reserved for the next round of observation.','rewards');};
  el('after-rewards').onclick=()=>afterCut('Tonight · Observation Deck','New paper was laid on the desk, and several people came to the instrument again. The manuscript you are allowed to keep is not the end of the research.','ending');
  el('epilogue-next').textContent='Return results';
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
      b.setAttribute('aria-label','approach and use'+station.name);b.onclick=()=>visit(id);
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
    const cues=[Math.abs(dx)>2?(dx>0?'To the right':'left'):'',Math.abs(dy)>2?(dy>0?'Raise':'reduce'):''].filter(Boolean).join('、');
    el('record-star').disabled=!ok || !isObserving();
    el('reticle').classList.toggle('ready',ok);
    el('aim-reading').textContent='Azimuth '+format(state.az)+'　high '+format(state.alt)+'　'+(ok?'Aligned · Right click to record':cues);
    if(lens)Object.assign(camera,{x:0,y:1.83,z:0,fov:48,yaw:state.az,pitch:state.alt});
    else Object.assign(camera,{x:2.7,y:2.15,z:3.35,fov:53,yaw:321.1,pitch:-7.7});
  }
  function updateHUD(){
    const target=atlas.target;
    el('time-toggle').textContent=(isDaylight()?'switch night':'Switch to daytime')+' · T';
    el('entry-time').textContent=isDaylight()?'switch night':'Switch to daytime';
    stations.scope.name=isDaylight()?'Gnomon':'Jianyi instrument';
    const scopePin=pinNodes.get('scope');if(scopePin){scopePin.textContent=stations.scope.name;scopePin.setAttribute('aria-label','approach and use'+stations.scope.name);}
    let copy;
    if(state.stage==='observeA'&&!state.introRead)copy=['The first task · Understand the arrangement','View character dialogue','Press V to view peer conversations. After reading, click ”Viewed conversation, start observing” and then go to Jianyi instrument.'];
    else if(aiming)copy=[lens?'Sighting view':'Jianyi instrument horizon device','looking for'+target.name,'target bearing '+format(target.az)+'，high '+format(target.alt)+'。Move the mouse or use the arrow keys to fine-tune, and press Esc to leave the instrument; press Esc again to open the menu after returning.'];
    else if(state.stage==='observeA'&&isDaylight())copy=['Daytime · Free viewing','Switch back to night for star position practice','Press T or ”Switch Night” in the upper right corner to restore Jianyi instrument and the night sky. Research progress remains unchanged.'];
    else if(state.stage==='observeB'&&!isDaylight())copy=['Night · Free stargazing','Switch back to daytime and continue measuring images','Press T or ”Toggle Day” in the upper right corner, then walk closer to the center meter to continue studying.'];
    else if(isObserving())copy=['First night · Record training','observation'+target.name,'First practice using the Jianyi instrument and write down the star name, time, direction and altitude for subsequent solar algorithm reference practice records.'];
    else if(['align','compare'].includes(state.stage))copy=['Active learning → Creative adaptation','Back to the original material of the checklist','On the same observation date, the checklist says 120th and 30 days, but there is no starting point. Go to the desk on the left to review and verify the correspondence.'];
    else if(['plan','booked'].includes(state.stage))copy=['Creative adaptation → common application','Schedule the shadow measurement','Mashayihei agreed to observe 60 days after the vernal equinox. The calculation starts from the winter solstice. Please convert it and give it to Zhang Fu for review.'];
    else if(state.stage==='observeB')copy=['Chapter 4 · Measuring the midday shadow','Check the forecast first, and then check by reading the X-ray','Approach the central gnomon, change the 150 days after the winter solstice to the number of days in the table, write down the forecast and read the shadow length independently.'];
    else copy=['The first draft of the study has been submitted','Check out the first draft of the solar calculation method adaptation','Starting point comparison, table calculation and shadow-measurement difference have been included; check with more observations in the next step.'];
    ['phase-label','quest-title','quest-copy'].forEach((id,i)=>el(id).textContent=copy[i]);
    const s=stations[objective()];
    el('use').textContent=state.stage==='observeA'&&!state.introRead?'View character dialogue':(near(objective())?'use':'towards')+s.name;
    el('world-action').hidden=aiming;el('aim-controls').hidden=!aiming;
    el('companion-cue').textContent=storyScenes[state.stage].cue;
    el('reticle').hidden=!!panel || (aiming&&!lens);
    el('inspect').textContent=lens?'Watch the instrument rotate':'Gaze at the stars';
    el('instrument-preview').hidden=!aiming || !!panel;
    el('movement').hidden=aiming || !!panel;el('hud').hidden=!!panel;
    el('labels').setAttribute('aria-pressed',String(state.labels));
    el('clock').textContent=isDaylight()?'Daytime · Local noon · Shadow exercise':atlas.timeLabel;el('site').textContent=isDaylight()?'The same observatory · 150 sign days after the winter solstice':atlas.locationLabel;
    updateAim();
  }
  function paint(){
    renderer.render({daylight:isDaylight(),shadowReading:solarReading,camera:scopeView(),instrument:{az:state.az,alt:state.alt},stars:atlas.stars,moon:atlas.moon,targetName:atlas.target.name,sight:aiming&&lens&&!scopeMotion});

    if(aiming&&!panel){
      miniRenderer ||= window.ObservatoryWorld.create(el('mini-instrument'),{miniature:true});
      miniRenderer.render({camera:{x:3,y:3.2,z:4,yaw:323.13,pitch:-19.8,fov:43},instrument:{az:state.az,alt:state.alt}});
      el('mini-reading').textContent='Left / right '+format(state.az)+'　·　Pitch '+format(state.alt);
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
        else notify(state.stage==='observeA'?'Press T to switch back to night and complete the star position recording first.':state.stage==='done'?'The measurement results have been saved, and you can check the first draft in Notes; press T to switch back to night stargazing.':'The gnomon has been set up, and the document verification and shadow-measurement scheduling must be completed according to the task.');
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
    leaveAim();stage(night==='A'?'align':'done');chime();notify(t.name+'The star position has been written into the Journal');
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
    const label=document.createElement('span');label.textContent=panel==='desk'?'Calendar book':'Observation Notes';back.append(label);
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
    return '<details><summary>Characters and Timeline · Astronomical Exchanges across Civilizations</summary><h3>1382·Cooperative translation</h3><p>Islamic astronomical knowledge was introduced to China along with people and books. The Ming court brought Chinese officials such as Wu Bozong and Li Chong together with scholars of Islamic astronomy such as Mashayihei to translate works and explain their methods. Huihui methods here belong to an astronomical calculation system and is not equivalent to the religious lunar calendar.</p><h3>1385 to about 1388 · Learning and reporting</h3><p>Astronomers Zhang Fu, Cheng Zhu, and Hou Zheng were ordered to learn from Hui scholars. Three years later, they brought back their notes, which Yuan Tong then studied. This game places three characters in front of the same desk, which is an educational dramatization; the specific meeting and direct mentoring have not been confirmed based on this.</p><h3>1396 · Research and Adaptation</h3><p>Yuan Tong completed the ”Weidu Taiyang Tongjing”, tried to change the calculation of the Huihui solar motion into a form that conforms to the Chinese practice of calculating the winter solstice, and adjusted the tables and algorithms. The technical significance lies in adapting to local use, and changing the starting point alone does not demonstrate improved accuracy.'+link(sourceShi,'Shi Yunli, 2012, p. 33–34 pages')+'</p><h3>Lasting integration</h3><p>Huihui astronomical methods were used in China for a long time with the official calendar. This span describes the calendrical tradition, not the working years of the playgroup.'+link(sourceTables,'van Dalen and Yano, 1998')+'</p></details>';
  }
  function rulerMarkup(){
    return '<div class="rulers"><small>Calculation column of Yuan Tong · Starting from the winter solstice</small><div class="scale"><span style="left:0">winter solstice 0</span><span class="event" style="left:45%">Equinox 90</span><span class="observation-mark" style="left:60%">Observation A</span></div><small>Mashayihei’s sun calculation column · Calculating from the vernal equinox</small><div id="lower-scale" class="scale lower"><span class="event" style="left:0">Equinox 0</span><span class="observation-mark" style="left:15%">Observation A</span></div></div>';
  }
  function deskPage(){
    let body='<h3>Zhang Fu’s Checklist</h3><p>Observation date: Same night, observation A. Excerpted from Yuan Tong materials:<strong>120 days</strong>；Excerpted from Mashayihei’s material:<strong>30 days</strong>。The source has been noted, but the calculation instructions have not been copied.</p><h3>Review the original materials of the two people</h3><details><summary>Materials from Yuan Tong · View the top of the local observation book column</summary><p>Heading of column: Counting from the winter solstice. Record in this column: 120 indication days. The dates and values ​​in the original book do not need to be changed.</p></details><details><summary>Materials of Mashayihei · View Solar Calculation Instructions</summary><p>Illustrative solar table: count from the spring equinox. This date is recorded as day 30. Use the day count from the spring equinox when consulting the table.</p></details><p>Zhang Fu extracted the number of the same day from the two materials, but missed the description at the beginning of each column. After the review, use the schematic ruler on the right to check the two expressions and complete the instructions on the checklist.</p><p class="fine">The copying mistake is fictional. The 90-day interval is a teaching simplification, not the historical reason for adapting the method.</p>';
    if(['align','compare'].includes(state.stage)){
      body+='<section class="work-block">'+rulerMarkup();
      if(state.stage==='align'){
        body+='<label for="align-shift">Move the lower scale to align the spring equinoxes</label><input class="slider" id="align-shift" type="range" min="0" max="120" step="1"><div class="scale-note" id="align-msg"></div><div class="sheet-actions"><button class="primary" id="lock-rulers">Lock correspondence</button><button id="align-assist">Auxiliary alignment</button></div>';
      }else body+='<p>Count along the two rulers to observation A.</p><div class="sheet-actions"><button id="count-w">Count from winter solstice</button><button id="count-s">Count from spring equinox</button></div><p class="scale-note" id="counts"></p><button id="apply-map" class="primary">Write a note</button>';
      body+='</section><p class="fine">The ruler only demonstrates the starting point conversion; it is not an instrument used by Yuan Tong. The 360 ​​days in a year and the 90 days from the winter solstice to the spring equinox are both simplified for teaching.</p>';
    }else body+='<p class="scale-note">'+(state.stage==='observeA'?'Record the first star at the central Jianyi instrument, then compare the dates.':'Two representations of observation A were written down in the notes: 120 representations of days after the winter solstice and 30 representations of days after the vernal equinox.')+'</p>';
    return '<div class="book-page">'+body+'</div><div class="book-page">'+evidence()+'</div>';
  }
  function journalPage(){
    const first=state.records.some(r=>r.night==='A'),second=!!state.solar;
    const tasks=[
      [state.introRead||state.stage!=='observeA','Check out the character dialogue to learn about tonight’s mission schedule'],
      [first,'Observe Regulus on a Jianyi instrument and record the target star in Leo'],
      [state.stage!=='observeA'&&state.stage!=='align','Align the vernal equinoxes on the two rulers on the calendar desk'],
      [state.counts.length===2,'Counting from winter solstice and spring equinox to observation A'],
      [state.stage==='booked'||state.stage==='observeB'||state.stage==='done','Schedule shadow measurement for model day 60 after the spring equinox'],
      [second,'Conversion table lookup, independent shadow measurement reading, and submission of verification results']
    ];
    let body='<h3>Around 1388 · Preparing shared instructions</h3><p>Mashayihei explained the original method from the Islamic astronomical tradition, Zhang Fu relayed his study notes, and Yuan Tong studied how to use it with local records. You help retrieve instructions, convert inputs and verify simulated sun shadows.</p><p class="fine">The people are historical; their meetings, dialogue and this example are dramatized. The writings of 1396 are dealt with separately later.</p><ol class="task-list">'+
      tasks.map(([done,text])=>'<li class="'+(done?'complete':'')+'"><span aria-hidden="true">'+(done?'✓':'○')+'</span>'+text+'</li>').join('')+'</ol>';
    let records='<h3>Observation record</h3>';
    if(!state.records.length)records+='<p class="fine">There are no observation records yet.</p>';
    for(const r of state.records){
      // Only display catalog names and timestamp strings generated by this version.
      const entry=window.ObservatorySky.forObservation(r.night==='B'?'B':'A');
      records+='<div class="record"><strong>'+entry.target.name+' · '+(r.night==='A'?'leo':'Boötes')+' · '+(r.night==='A'?'first night':'second night')+'</strong><span>'+entry.timeLabel+'</span><span>Actual reading direction '+format(r.az)+'　high '+format(r.alt)+'</span></div>';
    }
    if(['plan','booked'].includes(state.stage) && !aiming){
      records+='<section class="planning-block"><h3>Schedule tasks 60 days after the vernal equinox</h3><p id="plan-response" role="status">Mashayihei starts counting from the vernal equinox; Notes starts from the winter solstice. After converting the agreement, submit it to Zhang Fu for review.</p><label for="plan-day">Select the symbolic day starting from the winter solstice</label><input class="slider" id="plan-day" type="range" min="100" max="170" step="1"><div id="plan-counts" class="range-result"></div><button class="primary" id="book-day">Arrange observations</button><button class="primary" id="travel-day">Begin daytime shadow measurement</button><p class="fine">The date and shadow readings form a teaching example. Calculate a prediction first, then measure the shadow independently.</p></section>';
    }
    if(state.stage==='observeB')records+='<button id=solar-open class=primary>Enter the shadow-measurement exercise</button>';
    if(state.stage==='done'&&state.solar)records+='<h3>The draft adaptation of solar calculations·Teaching examples</h3><p>150 days after winter solstice − 90 days = 60 days after the Spring Equinox. Selected table item: height 65°; table stem 2 meters.</p><p>Predicted shadow length '+Number(state.solar.predicted).toFixed(2)+' meters, simulated actual reading '+Number(state.solar.measured).toFixed(2)+' meters, difference '+Number(state.solar.residual).toFixed(2)+'  m.</p><p>Zhang Fu recalculated according to the original table, and the forecast was the same: the starting point adaptation of this calculation example passed the review. The actual reading difference is retained, and more entries and accuracy tests are to be continued.</p>';
    else if(['align','compare'].includes(state.stage))records+='<p class="scale-note">Go to the calendar desk on the left and align the two time rulers.</p>';
    if(state.recognition)records+='<h3>After c. 1388 · Outcome of the dramatized story</h3><p>In the dramatized story, the revised draft is approved for continued study and comparison. Co-signed: Yuan Tong, Mashayihei, Zhang Fu, and you. The original method, translation and local conversion steps are marked separately.</p><p>Commendation: Research paper and ink support and continued observation. The approval requires that the undecided areas be left open and the review continues.</p><p class="fine">The approvals and awards are fictitious and do not mean that the results of this group have been compiled into the ”Datong calendar”.</p><h3>1396 · Writings in History</h3><p>Yuan Tong completed the ”Weidu Taiyang Tongjing” and adapted the starting point and supporting methods of Huihui solar calculations. This is the result of long-term research and cannot be attributed to this Bureau’s practice draft.</p>';
    return '<div class="book-page">'+body+'</div><div class="book-page">'+records+evidence()+'</div>';
  }
  function helpPage(){
    const musicSettings='';
return musicSettings+'<p>After clicking to enter the observation platform, the mouse will be automatically locked and you can move the mouse to control the crosshair. Left-click to view star points or use facilities; WASD to walk, Shift to run, E to switch star names, T to switch between day and night, F to use nearby facilities, and V to reread the current character dialogue. Tab to open the task book; restore the lock after closing the scroll, press Esc in the observation scene to open the menu; click ”Continue Observation” in the menu to restore the lock. Touch the screen to drag around and use the arrow keys to walk.</p><p>Keep the mouse locked when observing along the Jianyi instrument, move the mouse to adjust the pointing, and right-click to record the target star position; H points near the target, I checks the rotation of the instrument, and the first Esc only leaves the Jianyi instrument. After returning, press Esc again to open the menu. Hold down Shift and use the arrow keys to fine-tune.</p><div class="sheet-actions"><button id="full">Full screen switch</button><button id="sound">beep'+(state.sound?' · On':' · Off')+'</button><button id="motion">Reduce movement animation'+(state.reduce?' · On':' · Off')+'</button></div><details><summary>Starry sky and scene basis</summary><p>The star points are projected according to the observation location in Beijing and the time shown. The orientation next to the star name takes true north as 0° and increases eastward. Valleys and buildings serve as teaching scenes. Jianyi instrument adopts the structural image of the horizon observation part.'+link(museum,'Description of the collections of the National Museum of China')+'</p><p id="catalog-note"></p></details><div class="sheet-actions"><button id="reset">Restart research mission</button></div><p class="fine"><a href="classic.html">Open the old version and its local progress</a></p>';
  }
  function paintSheet(){
    const meta={desk:['Calculation desk','Different starting points'],journal:['Journal','Adapting solar calculations'],help:['observatory','Operation and settings']}[panel];
    if(!meta)return;
    el('sheet-tag').textContent=meta[0];el('sheet-title').textContent=meta[1];
    pages.innerHTML=panel==='desk'?deskPage():panel==='journal'?journalPage():helpPage();
    if(sheet.classList.contains('tabletop')){el('close-sheet').textContent='Close book  ×';}
    if(el('lower-scale'))setupRulers();
    if(el('plan-day'))syncPlan();
    if(sheet.classList.contains('tabletop'))paginateBook();
    if(el('catalog-note'))el('catalog-note').innerHTML='stars come from'+link('https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50','Yale Catalog of Bright Stars, Fifth Edition')+'。Choose 2 here,195 stars with visual magnitude not exceeding 5.25 stars, with precession, proper motion and local sidereal time converted by date, showing geometric orientation and altitude. The moon uses the USNO offline ephemeris for two nights, including moon phases and parallax correction; the diameter of the moon is displayed twice for easy identification.';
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
      nav.innerHTML='<button type="button" aria-label="Previous">‹ Previous page</button><span></span><button type="button" aria-label="Next">next page ›</button>';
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
    navs[0].innerHTML='<button aria-label="Previous">‹ Previous</button><span></span>';
    navs[1].innerHTML='<span></span><button aria-label="Next">Next ›</button>';
    const prev=navs[0].querySelector('button'),next=navs[1].querySelector('button');
    let spread=0,busy=false;
    const total=Math.ceil(allLeaves.length/2);
    const show=()=>{
      contents.forEach((content,side)=>{
        content.replaceChildren();const index=spread*2+side,leaf=allLeaves[index];
        if(leaf){leaf.hidden=false;content.append(leaf);}
        navs[side].querySelector('span').textContent=leaf?'No. '+(index+1)+' Pages · Total '+allLeaves.length+' Page':'end of volume';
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
      el('align-msg').textContent=ready?'Mashayihei: Very good, the equinox marks on both scales coincide. Confirm the alignment.':shift<3?'Zhang Fu: Two zeros represent different days. Try to align the vernal equinoxes.':'Mashayihei: Align the spring-equinox marks on both scales.';
    }else{
      const labels={w:'120 days after the winter solstice',s:'30 days after the vernal equinox'};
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
    el('plan-counts').textContent='after winter solstice '+state.planned+' sky　＝　after the vernal equinox '+(state.planned-90)+' sky';
    el('plan-response').textContent=booked?'Zhang Fu: It has been reviewed. The two writing methods refer to the same day.':state.planned===150?'Zhang Fu: Ninety plus sixty is one hundred and fifty. It can be arranged.':'Zhang Fu: Look at the vernal equinox number on the right, it should match the agreed 60.';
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
      case 'apply-map':if(state.counts.length!==2)return;stage('plan');closePanel(false);notify('The same-day correspondence has been saved. Go to the note desk on the right to arrange daytime shadow measurement.');openStory();break;
      case 'book-day':if(state.planned-90!==60)return;stage('booked');syncPlan();openStory();break;
      case 'solar-open':closePanel();notify('Walk closer to the center meter and press F to use');break;
      case 'travel-day':if(state.stage!=='booked')return;closePanel(false);suspendWorld();playTransition(false,()=>{state.lightMode='day';stage('observeB');Object.assign(camera,home);updateSky();updateHUD();invalidate();},'day',()=>{notify('Daylight · The gnomon is ready');openStory();});break;
      case 'sound':state.sound=!state.sound;save();chime();paintSheet();break;
      case 'motion':state.reduce=!state.reduce;save();paintSheet();break;
      case 'full':if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else el('world').requestFullscreen?.().catch(()=>notify('The current window cannot be switched to full screen'));break;
      case 'reset':resetJourney();break;
    }
  };
  function resetJourney(){
    if(!confirm('Clear the observation record of this game and start over from the night record training?'))return;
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
      el('star-reading').textContent='Azimuth '+format(picked.az)+'（'+direction(picked.az)+'）　high '+format(picked.alt)+(picked.id==='Moon'?' · '+picked.phase+' · glossy surface '+Math.round(picked.illumination*100)+'%':' · Visual magnitude '+picked.mag.toFixed(2));
    }
  }
  scene.onpointerdown=e=>{
    if(modalOpen())return;
    if(e.button===2){e.preventDefault();if(aiming){if(readAngle())record();else notify('Yuan Tong: The crosshairs are not aligned yet '+atlas.target.name+'，Adjust it slowly a little more.');}return;}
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
    if(k==='f'&&!e.repeat){if(aiming){if(readAngle())record();else notify('Yuan Tong: First confirm the target and let the star point fall into the crosshairs.');}else{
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
      notify('Mouse locked · F Use · Tab Task Book · V Group Chat · Esc Menu');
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
    else if(relockNeeded)notify('Click on the screen to restore perspective control');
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
  el('assist-aim').onclick=()=>{state.az=wrap(atlas.target.az-3);state.alt=atlas.target.alt-3;updateAim();invalidate();notify('Yuan Tong: Fine-tune right and upward to make the star point fall into the crosshair.');};
  el('record-star').onclick=record;el('close-sheet').onclick=()=>closePanel();el('close-star').onclick=()=>el('star-info').hidden=true;
  window.addEventListener('resize',()=>{invalidate();if(panel)paintSheet();});
  try {
    renderer=window.ObservatoryWorld.create(scene);makePins();updateSky();updateHUD();invalidate();
    try{
      const returning=!!localStorage.getItem(storyKey);
      el('start-game').textContent=returning?'Continue':'Start observing';
      el('cover-progress').textContent=returning?'Observation record has been saved · '+storyScenes[state.stage].title:'First night · Mountain Observatory';
      el('cover').showModal();el('cover').focus({preventScroll:true});
    }catch{el('cover').showModal();}
    updateMouseState();
  } catch(error){
    el('failure').hidden=false;el('reason').textContent='Unable to initialize scene. You can use the compatible version to continue observing.';console.error(error);
  }
})();

