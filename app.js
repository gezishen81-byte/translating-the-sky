/* 观天译历：无第三方依赖的教学游戏。所有角度与天数都是合成教学数据。 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stages = ['intro','observeA','source','align','compare','apply','schedule','observeB','done'];
  const headings = {
    intro:['准备进入 / START','观测台的任务','亲手留下两次观测，再让两套起算记录指向同一天。'],
    observeA:['01 / OBSERVE','第一次观测','调整方位与高度，让仪器瞄准教学天空中的目标。'],
    source:['02 / SOURCES','资料来到观测台','查看人物、学习与计算资料，建立跨文明知识流动的线索。'],
    align:['03 / ALIGN','让同一春分重合','两把尺的起点不同；先找到它们共有的同一事件。'],
    compare:['04 / COMPARE','同一天，两种计数','观测日期保持不变；从不同起点数到它。'],
    apply:['05 / APPLY','应用对应关系','将这套起算对应写进任务册，准备安排下一次观测。'],
    schedule:['06 / SCHEDULE','安排第二次观测','用已建立的对应关系找出“春分后 60 示意天”。'],
    observeB:['07 / OBSERVE AGAIN','第二次观测','日期已经改变。请再次转动仪器，留下新记录。'],
    done:['08 / REFLECT','完成观测任务','回看操作成果与历史证据，判断知识如何被选择、改造和延续。']
  };
  const initial = () => ({version:1,stage:'intro',az:110,alt:20,actualDate:120,assist:false,hints:0,opened:[],shift:0,aligned:false,seenWinter:false,seenSpring:false,schedule:120,scheduled:false,records:[],sound:false,motion:true});
  let state;
  try { const parsed=JSON.parse(localStorage.getItem('one-sky-game-v1')); state=parsed&&parsed.version===1?{...initial(),...parsed}:initial(); } catch { state=initial(); }
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const azError=(a,b)=>Math.abs(((a-b+540)%360)-180);
  const target=()=>state.stage==='observeB'?{az:150,alt:55,date:150,label:'B'}:{az:135,alt:45,date:120,label:'A'};
  const persist=()=>{try{localStorage.setItem('one-sky-game-v1',JSON.stringify(state));$('save-status').textContent='进度已保存';}catch{$('save-status').textContent='本机未开启保存';}};
  function setStage(stage){state.stage=stage;persist();render();window.scrollTo({top:0,behavior:state.motion?'smooth':'instant'});}
  function beep(freq=440){if(!state.sound)return;try{const ctx=new (window.AudioContext||window.webkitAudioContext)(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.connect(gain);gain.connect(ctx.destination);osc.frequency.value=freq;osc.type='sine';gain.gain.setValueAtTime(.04,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.12);osc.start();osc.stop(ctx.currentTime+.13);setTimeout(()=>ctx.close(),250);}catch{}}
  function render(){
    const [idx,title,sub]=headings[state.stage];$('scene-index').textContent=idx;$('scene-title').textContent=title;$('scene-subtitle').textContent=sub;
    const panel={intro:'intro-panel',observeA:'observe-panel',observeB:'observe-panel',source:'source-panel',align:'timeline-panel',compare:'timeline-panel',apply:'timeline-panel',schedule:'schedule-panel',done:'done-panel'}[state.stage];
    for(const id of ['intro-panel','observe-panel','source-panel','timeline-panel','schedule-panel','done-panel'])$(id).classList.toggle('hidden',id!==panel);
    $('day-chip').innerHTML=state.stage==='intro'||state.stage==='source'?'教学日期 <b>—</b>':`教学日期 <b>第 ${state.actualDate} 示意天</b>`;
    const phase=state.stage==='intro'?-1:state.stage==='observeA'?0:state.stage==='source'||['align','compare'].includes(state.stage)?1:state.stage==='done'?3:2;
    document.querySelectorAll('.steps li').forEach((li,i)=>{li.classList.toggle('active',i===phase);li.classList.toggle('done',i<phase);});
    $('sound-btn').textContent=`声音：${state.sound?'开':'关'}`;$('motion-btn').textContent=`动画：${state.motion?'开':'关'}`;
    if(panel==='observe-panel'){const t=target();$('obs-heading').textContent=`观测 ${t.label}`;$('target-caption').textContent=`方位 ${t.az}° · 高度 ${t.alt}°`;updateAim();instrument.resize();instrument.draw();}
    if(panel==='source-panel')renderSources();
    if(panel==='timeline-panel'){renderTimeline();}
    if(panel==='schedule-panel')renderSchedule();
    if(panel==='done-panel')renderDone();
  }
  function updateAim(){
    state.az=(state.az%360+360)%360;state.alt=clamp(state.alt,0,85);
    $('azimuth').value=state.az;$('altitude').value=state.alt;$('az-value').textContent=`${state.az.toFixed(1)}°`;$('alt-value').textContent=`${state.alt.toFixed(1)}°`;
    const t=target(),da=azError(state.az,t.az),dh=Math.abs(state.alt-t.alt),tol=state.assist?5:2,ready=da<=tol&&dh<=tol;
    const signedAz=((t.az-state.az+540)%360)-180;
    $('sun').style.left=`${clamp(50+signedAz*.65,4,94)}%`;
    $('sun').style.top=`${clamp(45-(t.alt-state.alt)*.65,6,82)}%`;
    $('record-btn').disabled=!ready;
    let msg=ready?'已对准。现在可以记录。':`方位${da>tol?(Math.sin((t.az-state.az)*Math.PI/180)>=0?'向右':'向左'):'已接近'} · 高度${dh>tol?(state.alt<t.alt?'调高':'调低'):'已接近'}`;
    if(state.hints===1&&!ready)msg+='｜拖动滑条可微调';
    if(state.hints>=2&&!ready)msg+=`｜目标：${t.az}° / ${t.alt}°`;
    $('aim-status').textContent=msg;$('aim-status').classList.toggle('ready',ready);
    instrument.draw();persist();
  }
  function makeRecord(){const t=target(),tol=state.assist?5:2;if(azError(state.az,t.az)>tol||Math.abs(state.alt-t.alt)>tol)return; if(state.records.some(r=>r.label===t.label))return;state.records.push({label:t.label,date:state.actualDate,az:+state.az.toFixed(1),alt:+state.alt.toFixed(1),assist:state.assist});beep(660);setStage(t.label==='A'?'source':'done');}
  const sources=[
    {tag:'01 · 知识流向',title:'从伊斯兰世界到元代中国',text:'波斯及周边地区的天文学家、书籍与仪器进入元代中国。不同传统在同一政治空间中获得交流机会。',detail:'这说明知识接触的历史背景；不据此推断简仪由伊斯兰仪器直接产生。',url:'https://harg.kasi.re.kr/pro_plus/down/201205/201205_all.pdf',source:'石云里，2012，pp. 29–34'},
    {tag:'02 · 主动学习',title:'明初组织译介与学习',text:'明初朝廷组织天文资料翻译，并派官员向穆斯林天文学家学习相关历算方法。',detail:'石云里记载，1385 年有三位官员被派去学习，学习过程持续约三年。',url:'https://harg.kasi.re.kr/pro_plus/down/201205/201205_all.pdf',source:'石云里，2012，pp. 33–34'},
    {tag:'03 · 技术问题',title:'太阳计算从何处起算？',text:'元统发现所研究的方法以春分作太阳计算年的起点，而中国传统做法使用冬至。适配因此涉及表格与算法。',detail:'元统的《纬度太阳通径》完成于 1396 年。这里讨论的是该太阳计算方法，并非伊斯兰宗教历法普遍从春分过新年。',url:'https://harg.kasi.re.kr/pro_plus/down/201205/201205_all.pdf',source:'石云里，2012，p. 34'}
  ];
  function renderSources(){ $('source-grid').innerHTML=sources.map((s,i)=>`<article class="source-card ${state.opened.includes(i)?'opened':''}"><span>${s.tag}</span><h4>${s.title}</h4><p>${s.text}</p><button type="button" data-open-source="${i}">${state.opened.includes(i)?'收起资料':'打开资料与依据'}</button>${state.opened.includes(i)?`<div class="source-detail">${s.detail}<br><a href="${s.url}" target="_blank" rel="noopener">${s.source} ↗</a></div>`:''}</article>`).join(''); const done=state.records.length===2;$('source-next').disabled=!done&&state.opened.length<3;$('source-next').innerHTML=done?'返回完成页 <span>→</span>':'展开两把时间尺 <span>→</span>';}
  let alignTarget=0;
  function calcAlign(){const fixed=document.querySelector('.ruler-fixed .equinox'),source=$('source-equinox');if(!fixed||!source)return;const f=fixed.getBoundingClientRect(),s=source.getBoundingClientRect();alignTarget=state.shift+f.left-s.left;alignTarget=clamp(alignTarget,0,330);}
  function renderTimeline(){
    $('timeline-after').classList.toggle('hidden',state.stage==='align');$('apply-box').classList.toggle('hidden',state.stage!=='apply');
    $('timeline-instruction').innerHTML=state.stage==='align'?'拖动下尺，让两把尺上代表<strong>同一个春分</strong>的标记对齐。':'同一个春分已经对齐。观测 A 始终是第 120 示意天。';
    setTimeout(()=>{calcAlign();setShift(state.aligned?alignTarget:state.shift,false);},0);
    $('show-winter').classList.toggle('selected',state.seenWinter);$('show-spring').classList.toggle('selected',state.seenSpring);
    $('count-feedback').textContent=state.seenWinter&&state.seenSpring?'同一天，距冬至 120，距春分 30。观测数据没有改变。':state.seenWinter?'已经看过冬至起算。再看春分起算。':state.seenSpring?'已经看过春分起算。再看冬至起算。':'点击两条路径各看一次。';
  }
  function setShift(px,save=true){state.shift=clamp(px,0,330);$('ruler-movable').style.transform=`translateX(${state.shift}px)`;$('ruler-movable').setAttribute('aria-valuenow',String(Math.round(state.shift)));const near=Math.abs(state.shift-alignTarget)<=8;$('alignment-line').classList.toggle('hidden',!near&&!state.aligned);$('align-confirm').disabled=!near||state.aligned;$('align-status').classList.toggle('ready',near||state.aligned);$('align-status').textContent=state.aligned?'同一春分已锁定，两个零点仍然分开。':near?'同一春分接近重合，点击锁定对应。':state.shift<15?'两个零点现在接近，但不是同一天。请找两尺上的春分。':'继续拖动，让两张春分标记重合。';if(save)persist();}
  function renderSchedule(){$('schedule-range').value=state.schedule;$('schedule-winter').textContent=state.schedule;$('schedule-spring').textContent=state.schedule-90;const ready=state.schedule===150;$('schedule-status').textContent=ready?'春分后 60 示意天 = 冬至后 150 示意天。':'请移动游标，让春分起算显示 60。';$('schedule-status').classList.toggle('ready',ready);$('schedule-confirm').disabled=!ready||state.scheduled;$('schedule-next').classList.toggle('hidden',!state.scheduled);}
  function renderDone(){$('record-grid').innerHTML=state.records.map(r=>`<div class="record-card"><span>观测 ${r.label} · 第 ${r.date} 示意天</span><strong>方位 ${r.az.toFixed(1)}° / 高度 ${r.alt.toFixed(1)}°</strong><small>${r.assist?'使用辅助模式 · ':''}方向数据为教学模拟</small></div>`).join('');}

  // 轻量原生 WebGL 仪器：网格、投影及两个真实的分层旋转轴，均由本文件构造。
  class Instrument3D{
    constructor(canvas){this.canvas=canvas;this.gl=null;try{this.gl=canvas.getContext('webgl',{antialias:true,alpha:true});if(!this.gl)throw Error('WebGL unavailable');this.init();$('render-status').textContent='WebGL 3D · 拖动画面转动';}catch(e){this.gl=null;$('render-status').textContent='2D 兼容示意';canvas.style.display='none';this.fallback=document.createElement('div');this.fallback.className='fallback-instrument';this.fallback.innerHTML='<div class="fallback-ring"></div><div class="fallback-sight"></div>';canvas.parentElement.appendChild(this.fallback);}}
    init(){const gl=this.gl;const vs=`attribute vec3 position;attribute vec3 normal;uniform mat4 mvp;uniform mat4 model;varying float light;void main(){vec3 n=normalize((model*vec4(normal,0.0)).xyz);light=0.42+0.58*max(dot(n,normalize(vec3(0.4,0.9,0.7))),0.0);gl_Position=mvp*vec4(position,1.0);}`;const fs=`precision mediump float;uniform vec3 color;varying float light;void main(){gl_FragColor=vec4(color*light,1.0);}`;const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,vs));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));this.program=p;this.loc={pos:gl.getAttribLocation(p,'position'),norm:gl.getAttribLocation(p,'normal'),mvp:gl.getUniformLocation(p,'mvp'),model:gl.getUniformLocation(p,'model'),color:gl.getUniformLocation(p,'color')};this.meshes={torus:this.makeMesh(this.torus(1,.045,56,8)),cylinder:this.makeMesh(this.cylinder(1,1,18)),box:this.makeMesh(this.box())};gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);}
    torus(R,r,N,K){const v=[],n=[],ind=[];for(let i=0;i<=N;i++){const a=i*2*Math.PI/N;for(let j=0;j<=K;j++){const b=j*2*Math.PI/K,c=Math.cos(b),s=Math.sin(b),ca=Math.cos(a),sa=Math.sin(a);v.push((R+r*c)*ca,r*s,(R+r*c)*sa);n.push(c*ca,s,c*sa);if(i<N&&j<K){const q=i*(K+1)+j;ind.push(q,q+1,q+K+1,q+1,q+K+2,q+K+1);}}}return{v,n,ind};}
    cylinder(R,H,N){const v=[],n=[],ind=[];for(let i=0;i<=N;i++){const a=i*2*Math.PI/N,x=Math.cos(a),z=Math.sin(a);v.push(R*x,-H/2,R*z,R*x,H/2,R*z);n.push(x,0,z,x,0,z);if(i<N){const q=i*2;ind.push(q,q+1,q+2,q+1,q+3,q+2);}}return{v,n,ind};}
    box(){const p=[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1],[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1],[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1],[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1],[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1],[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]],v=p.flat(),n=[];for(const a of [[0,0,1],[0,0,-1],[-1,0,0],[1,0,0],[0,1,0],[0,-1,0]])for(let k=0;k<4;k++)n.push(...a);const ind=[];for(let f=0;f<6;f++){let q=f*4;ind.push(q,q+1,q+2,q,q+2,q+3);}return{v,n,ind};}
    makeMesh(data){const gl=this.gl,buffer=(target,arr)=>{const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,arr,gl.STATIC_DRAW);return b;};return{v:buffer(gl.ARRAY_BUFFER,new Float32Array(data.v)),n:buffer(gl.ARRAY_BUFFER,new Float32Array(data.n)),i:buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(data.ind)),count:data.ind.length};}
    resize(){if(!this.gl)return;const d=Math.min(devicePixelRatio||1,2),w=Math.floor(this.canvas.clientWidth*d),h=Math.floor(this.canvas.clientHeight*d);if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}this.gl.viewport(0,0,w,h);}
    draw(){if(!this.gl){if(this.fallback){this.fallback.style.setProperty('--az',`${state.az}deg`);this.fallback.style.setProperty('--alt',`${state.alt}deg`);}return;}const gl=this.gl;if(!this.canvas.width)this.resize();gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);const aspect=this.canvas.width/Math.max(1,this.canvas.height),proj=perspective(42*Math.PI/180,aspect,.1,30),view=lookAt([4.8,3.3,5.6],[0,1,0],[0,1,0]),vp=mul(proj,view);const bronze=[.76,.57,.31],edge=[.92,.74,.42],dark=[.30,.40,.43],stone=[.38,.43,.45];const obj=(mesh,model,color)=>{const m=this.meshes[mesh];gl.bindBuffer(gl.ARRAY_BUFFER,m.v);gl.vertexAttribPointer(this.loc.pos,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(this.loc.pos);gl.bindBuffer(gl.ARRAY_BUFFER,m.n);gl.vertexAttribPointer(this.loc.norm,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(this.loc.norm);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);gl.uniformMatrix4fv(this.loc.mvp,false,mul(vp,model));gl.uniformMatrix4fv(this.loc.model,false,model);gl.uniform3fv(this.loc.color,color);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);};const at=(x,y,z)=>trans(x,y,z),sc=(x,y,z)=>scale(x,y,z),join=(...ms)=>ms.reduce((a,b)=>mul(a,b),identity());
      obj('box',join(at(0,-.07,0),sc(1.4,.12,1.05)),stone);obj('box',join(at(0,.12,0),sc(1.13,.09,.82)),dark);
      for(const x of [-.95,.95])for(const z of [-.67,.67])obj('cylinder',join(at(x,.64,z),sc(.065,.98,.065)),bronze);
      obj('torus',join(at(0,1.13,0),sc(1.23,1,1.23)),bronze);
      for(let i=0;i<24;i++){const a=i*Math.PI/12;obj('box',join(at(1.23*Math.cos(a),1.19,1.23*Math.sin(a)),rotY(-a),sc(.012,.035,.075)),i%6===0?edge:dark);}
      const az=rotY(state.az*Math.PI/180),moving=join(at(0,1.17,0),az);
      obj('cylinder',join(moving,at(0,.17,0),sc(.20,.34,.20)),dark);
      obj('torus',join(moving,at(0,.10,0),sc(.82,1,.82)),edge);
      obj('torus',join(moving,at(0,.46,0),rotZ(Math.PI/2),sc(.59,1,.59)),bronze);
      for(const side of [-1,1])obj('cylinder',join(moving,at(side*.56,.44,0),sc(.045,.9,.045)),edge);
      const sight=join(moving,at(0,.47,0),rotX(-state.alt*Math.PI/180));
      obj('cylinder',join(sight,at(0,0,.18),rotX(Math.PI/2),sc(.075,.95,.075)),dark);
      obj('torus',join(sight,at(0,0,.66),rotX(Math.PI/2),sc(.14,.8,.14)),edge);
      obj('box',join(sight,at(0,-.13,.47),sc(.28,.035,.05)),bronze);
      for(let i=0;i<10;i++){const a=-.55+i*.12;obj('box',join(moving,at(.03,.46+.58*Math.sin(a),.58*Math.cos(a)),rotX(a),sc(.025,.016,.07)),edge);}
    }
  }
  function identity(){return new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);}
  function mul(a,b){const r=new Float32Array(16);for(let c=0;c<4;c++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)r[c*4+row]+=a[k*4+row]*b[c*4+k];return r;}
  function trans(x,y,z){const m=identity();m[12]=x;m[13]=y;m[14]=z;return m;}
  function scale(x,y,z){const m=identity();m[0]=x;m[5]=y;m[10]=z;return m;}
  function rotX(a){const m=identity(),c=Math.cos(a),s=Math.sin(a);m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;}
  function rotY(a){const m=identity(),c=Math.cos(a),s=Math.sin(a);m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;}
  function rotZ(a){const m=identity(),c=Math.cos(a),s=Math.sin(a);m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;}
  function perspective(fov,asp,n,f){const q=1/Math.tan(fov/2),m=new Float32Array(16);m[0]=q/asp;m[5]=q;m[10]=(f+n)/(n-f);m[11]=-1;m[14]=2*f*n/(n-f);return m;}
  function lookAt(eye,target,up){const norm=v=>{const l=Math.hypot(...v);return v.map(x=>x/l);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],z=norm(eye.map((v,i)=>v-target[i])),x=norm(cross(up,z)),y=cross(z,x),m=identity();m[0]=x[0];m[1]=y[0];m[2]=z[0];m[4]=x[1];m[5]=y[1];m[6]=z[1];m[8]=x[2];m[9]=y[2];m[10]=z[2];m[12]=-x.reduce((a,v,i)=>a+v*eye[i],0);m[13]=-y.reduce((a,v,i)=>a+v*eye[i],0);m[14]=-z.reduce((a,v,i)=>a+v*eye[i],0);return m;}

  const instrument=new Instrument3D($('instrument'));
  $('start-btn').onclick=()=>setStage('observeA');
  $('record-btn').onclick=makeRecord;
  $('azimuth').oninput=e=>{state.az=+e.target.value;updateAim();};$('altitude').oninput=e=>{state.alt=+e.target.value;updateAim();};
  $('hint-btn').onclick=()=>{state.hints=clamp(state.hints+1,0,3);if(state.hints>=3){const t=target();state.az=t.az-6;state.alt=t.alt-6;}updateAim();};
  $('assist-btn').onclick=()=>{state.assist=!state.assist;$('assist-btn').textContent=state.assist?'辅助已开启':'辅助瞄准';updateAim();};
  $('reset-angle-btn').onclick=()=>{state.az=110;state.alt=20;updateAim();};
  let skyDrag=null;$('instrument').addEventListener('pointerdown',e=>{skyDrag={x:e.clientX,y:e.clientY,az:state.az,alt:state.alt};e.target.setPointerCapture(e.pointerId);});$('instrument').addEventListener('pointermove',e=>{if(!skyDrag)return;state.az=skyDrag.az+(e.clientX-skyDrag.x)*.45;state.alt=skyDrag.alt-(e.clientY-skyDrag.y)*.35;updateAim();});$('instrument').addEventListener('pointerup',()=>skyDrag=null);$('instrument').addEventListener('pointercancel',()=>skyDrag=null);
  document.addEventListener('keydown',e=>{if(!['observeA','observeB'].includes(state.stage))return;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;if(e.target.tagName==='INPUT')return;e.preventDefault();const step=e.shiftKey?.2:1;if(e.key==='ArrowLeft')state.az-=step;if(e.key==='ArrowRight')state.az+=step;if(e.key==='ArrowUp')state.alt+=step;if(e.key==='ArrowDown')state.alt-=step;updateAim();});
  $('source-grid').onclick=e=>{const b=e.target.closest('[data-open-source]');if(!b)return;const i=+b.dataset.openSource;state.opened=state.opened.includes(i)?state.opened.filter(x=>x!==i):[...state.opened,i];beep(450);persist();renderSources();};
  $('source-next').onclick=()=>{if(state.records.length===2){setStage('done');return;}state.shift=0;setStage('align');};
  let rulerDrag=null;$('ruler-movable').addEventListener('pointerdown',e=>{if(state.aligned)return;rulerDrag={x:e.clientX,shift:state.shift};e.target.setPointerCapture(e.pointerId);});$('ruler-movable').addEventListener('pointermove',e=>{if(!rulerDrag)return;setShift(rulerDrag.shift+e.clientX-rulerDrag.x);});$('ruler-movable').addEventListener('pointerup',()=>rulerDrag=null);$('ruler-movable').addEventListener('pointercancel',()=>rulerDrag=null);$('ruler-movable').addEventListener('keydown',e=>{if(state.aligned)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();setShift(state.shift+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?1:5));}});
  $('align-reset').onclick=()=>setShift(0);$('align-help').onclick=()=>setShift(alignTarget);$('align-confirm').onclick=()=>{if(Math.abs(state.shift-alignTarget)>8||state.aligned)return;state.aligned=true;setShift(alignTarget);beep(580);setStage('compare');};
  $('show-winter').onclick=()=>{state.seenWinter=true;beep(400);persist();if(state.seenSpring)setStage('apply');else renderTimeline();};$('show-spring').onclick=()=>{state.seenSpring=true;beep(490);persist();if(state.seenWinter)setStage('apply');else renderTimeline();};
  $('apply-btn').onclick=()=>{beep(650);setStage('schedule');};$('schedule-range').oninput=e=>{state.schedule=+e.target.value;renderSchedule();persist();};$('schedule-confirm').onclick=()=>{if(state.schedule!==150)return;state.scheduled=true;beep(600);persist();renderSchedule();};$('go-b').onclick=()=>{if(!state.scheduled)return;state.actualDate=150;state.assist=false;state.hints=0;$('assist-btn').textContent='辅助瞄准';setStage('observeB');};
  $('review-sources').onclick=()=>{setStage('source');};$('play-again').onclick=()=>{state=initial();persist();setStage('intro');};$('restart-btn').onclick=()=>{if(confirm('从头开始？本机保存的游戏进度将重置。')){state=initial();persist();render();}};
  $('sound-btn').onclick=()=>{state.sound=!state.sound;persist();render();beep(500);};$('motion-btn').onclick=()=>{state.motion=!state.motion;document.documentElement.classList.toggle('reduce-motion',!state.motion);persist();render();};
  window.addEventListener('resize',()=>{instrument.resize();instrument.draw();if(['align','compare','apply'].includes(state.stage)){calcAlign();if(state.aligned)setShift(alignTarget);}});
  document.documentElement.classList.toggle('reduce-motion',!state.motion);render();
})();
