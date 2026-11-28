/* A self-contained, metre-scale observatory. North is −Z, east is +X.
   Stars and scenery share the same rectilinear projection and depth ordering. */
(() => {
  'use strict';
  const TAU = 2 * Math.PI;
  const DEG = Math.PI / 180;
  const pivot = [0, 1.83, 0];
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mul = (p, n) => p.map(x => x * n);
  const sum = (a, b) => a.map((n, i) => n + b[i]);
  const sub = (a, b) => a.map((n, i) => n - b[i]);
  const dot = (a, b) => a.reduce((s, n, i) => s + n * b[i], 0);
  const cross = ([x,y,z], [u,v,w]) => [y*w-z*v,z*u-x*w,x*v-y*u];
  const unit = v => mul(v, 1 / (Math.hypot(...v) || 1));
  const mix = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t);
  const limit = (v, a, b) => Math.max(a, Math.min(b,v));
  const color = (hex, type=0) => ({c:rgb(hex), t:type});
  const shade = (material,n) => ({c:mul(material.c,n),t:material.t});
  const metal=color('#af8148',2), gold=color('#eac079',2), patina=color('#456c68',2);
  const stone=color('#7c8491',1), darkStone=color('#4a5565',1), wood=color('#744b33',3);
  const paper=color('#c8af81',1), ink=color('#3f4144'), lamp=color('#ffd197',5);
  const up=[0,1,0];

  // Triangles retain explicit normals for smooth rings, flat stone and faceted terrain.
  class Mesh {
    constructor(){ this.data=[]; }
    vertex(p,n,m){this.data.push(...p,...n,...m.c,m.t);}
    triangle(a,b,c,m,n){
      const normal=n || unit(cross(sub(b,a),sub(c,a)));
      this.vertex(a,normal,m); this.vertex(b,normal,m); this.vertex(c,normal,m);
    }
    quad(a,b,c,d,m,n){this.triangle(a,b,c,m,n);this.triangle(a,c,d,m,n);}
    box(x,y,z,w,h,d,m){
      const x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2,z0=z-d/2,z1=z+d/2;
      this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],m,up);
      this.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],m,[0,-1,0]);
      this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],m,[0,0,1]);
      this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],m,[0,0,-1]);
      this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],m,[1,0,0]);
      this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],m,[-1,0,0]);
    }
    rod(a,b,r,m,sides=12,rEnd=r){
      const axis=unit(sub(b,a)), u=unit(cross(axis,Math.abs(axis[1])>.92?[1,0,0]:up)),v=cross(u,axis);
      const normal=i=>sum(mul(u,Math.cos(i*TAU/sides)),mul(v,Math.sin(i*TAU/sides)));
      for(let i=0;i<sides;i++){
        const n=normal(i),o=normal(i+1);
        const p=sum(a,mul(n,r)),q=sum(a,mul(o,r)),s=sum(b,mul(n,rEnd)),t=sum(b,mul(o,rEnd));
        this.vertex(p,n,m);this.vertex(q,o,m);this.vertex(s,n,m);
        this.vertex(q,o,m);this.vertex(t,o,m);this.vertex(s,n,m);
        this.triangle(b,s,t,m,axis);this.triangle(a,q,p,m,mul(axis,-1));
      }
    }
    // Flat bands with a readable face and a narrow edge, in a specified plane.
    band(center,u,v,rOuter,rInner,thickness,m,steps=96,start=0,end=TAU){
      const axis=unit(cross(u,v));
      const sample=(angle,r,h)=>sum(center,sum(mul(axis,h),sum(mul(u,r*Math.cos(angle)),mul(v,r*Math.sin(angle)))));
      for(let i=0;i<steps;i++){
        const a=start+(end-start)*i/steps,b=start+(end-start)*(i+1)/steps,t=thickness/2;
        const p=sample(a,rOuter,t),q=sample(b,rOuter,t),s=sample(a,rOuter,-t),j=sample(b,rOuter,-t);
        const pi=sample(a,rInner,t),qi=sample(b,rInner,t),si=sample(a,rInner,-t),ji=sample(b,rInner,-t);
        const n=unit(sum(mul(u,Math.cos((a+b)/2)),mul(v,Math.sin((a+b)/2))));
        this.quad(p,q,qi,pi,m,axis);this.quad(s,si,ji,j,m,mul(axis,-1));
        this.quad(p,s,j,q,m,n);this.quad(pi,qi,ji,si,m,mul(n,-1));
      }
    }
  }

  function seedRandom(seed){
    return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  }
  function landscape(mesh){
    const rand=seedRandom(89913);
    // Each ridge is a complete loop, including the seam behind the starting position.
    const layers=[
      [235,31,10,'#637591'],[162,20,8,'#4d657c'],[113,14,6,'#384f67'],
      [72,7,4.7,'#2b4255'],[46,1.2,2.8,'#203645']
    ];
    layers.forEach(([radius,level,amplitude,hex],layer)=>{
      const count=150, phase=layer*1.77, base=color(hex,6);
      const pts=[[],[],[]];
      for(let i=0;i<count;i++){
        const a=i/count*TAU, ridge=Math.sin(3*a+phase)*.63+Math.cos(7*a-phase)*.41+Math.cos(15*a+.7*phase)*.19+Math.abs(Math.sin(21*a+phase))*.23+rand()*.27;
        const r=radius*(1+.055*Math.sin(8*a+phase));
        // A broad saddle opens north. Narrow summits to either side frame the instrument.
        const angle=Math.atan2(Math.sin(a),Math.cos(a));
        const shoulder=(at,width)=>Math.max(0,1-Math.abs(angle-at)/width);
        const summits=layer<3?(1-layer*.28)*(2.45*shoulder(-.60+.05*layer,.25)+1.95*shoulder(.63-.07*layer,.30)):0;
        const top=level+amplitude*(ridge+summits);
        pts[0].push([r*Math.sin(a),top,-r*Math.cos(a)]);
        pts[1].push([r*.83*Math.sin(a+.01),top-amplitude*(.5+rand()*.6)-4,-r*.83*Math.cos(a+.01)]);
        pts[2].push([r*.65*Math.sin(a),-12-layer*.8,-r*.65*Math.cos(a)]);
      }
      if(layer===1)ridgeWall(mesh,pts[0].slice(134,150));
      for(let k=0;k<2;k++) for(let i=0;i<count;i++){
        const j=(i+1)%count;
        const shoulderLight=.05*Math.sin(i*TAU/count*5+phase);
        mesh.triangle(pts[k][i],pts[k+1][i],pts[k][j],shade(base,.97+shoulderLight+rand()*.065-k*.05),up);
        mesh.triangle(pts[k][j],pts[k+1][i],pts[k+1][j],shade(base,.945+shoulderLight+rand()*.07-k*.04),up);
      }
    });
    mesh.box(0,-8.9,0,320,1,320,color('#142831',6));
    // Join the terrace to the foothills. Tree roots use the same height field.
    const slope=(a,r)=>{
      const roots=-4.1+Math.sin(3*a)*1.9+Math.cos(a*9)*.55;
      return r<21 ? -.63+(roots+.63)*(r-12.8)/8.2 : roots;
    };
    for(let ring=0;ring<2;ring++)for(let i=0;i<192;i++){
      const a=i*TAU/192,b=(i+1)*TAU/192,r0=ring?21:12.8,r1=ring?47:21;
      const point=(r,t)=>[r*Math.sin(t),slope(t,r),-r*Math.cos(t)];
      mesh.quad(point(r0,a),point(r1,a),point(r1,b),point(r0,b),
        shade(color('#2c4143',6),.88+rand()*.21),up);
    }
    // Layered spruce silhouettes along the nearer slopes.
    for(let i=0;i<230;i++){
      const a=TAU*rand(),r=21+rand()*25,x=Math.sin(a)*r,z=-Math.cos(a)*r,y=slope(a,r);
      const h=1.8+rand()*3.8,tree=shade(color('#1a3239',6),.7+rand()*.36);
      for(let j=0;j<3;j++){
        const b=y+h*j*.20, crown=[x,b+h*(.78-.1*j),z],rad=h*(.24-.045*j);
        for(let k=0;k<5;k++){
          const a0=k*TAU/5,a1=(k+1)*TAU/5;
          mesh.triangle(crown,[x+rad*Math.cos(a0),b,z+rad*Math.sin(a0)],[x+rad*Math.cos(a1),b,z+rad*Math.sin(a1)],shade(tree,1+(k%3)*.045),up);
        }
      }
    }
  }
  function ridgeWall(mesh,path){
    // Decorative wall follows the actual ridge vertices; its foot sinks into the rock.
    const masonry=color('#637b8f',6),edge=color('#7f909d',6),shadow=color('#475b6a',6);
    for(let i=0;i<path.length-1;i++){
      const a=path[i],b=path[i+1],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length;
      const p=(t,side,y)=>[a[0]+dx*t+nx*side,a[1]+(b[1]-a[1])*t+y,a[2]+dz*t+nz*side];
      mesh.quad(p(0,-1,-1.1),p(1,-1,-1.1),p(1,-1,2.2),p(0,-1,2.2),shadow);
      mesh.quad(p(0,1,-1.1),p(0,1,2.2),p(1,1,2.2),p(1,1,-1.1),masonry);
      mesh.quad(p(0,-1,2.2),p(1,-1,2.2),p(1,1,2.2),p(0,1,2.2),edge,up);
      for(const side of [-1,1]){
        mesh.quad(p(0,side,2.2),p(1,side,2.2),p(1,side,2.8),p(0,side,2.8),masonry);
        for(let j=0;j<Math.ceil(length/1.5);j++){
          const c=p((j+.3)/Math.ceil(length/1.5),side,3.05);mesh.box(...c,.65,.6,.65,edge);
        }
      }
      if([2,7,12].includes(i)){
        const [x,y,z]=a;mesh.box(x,y+2,z,4.5,6,4.5,masonry);mesh.box(x,y+5.15,z,4.9,.4,4.9,edge);
        for(let j=-1;j<=1;j++)for(const sign of [-1,1]){
          mesh.box(x+j*1.7,y+5.8,z+sign*2.1,.9,.9,.7,edge);
          mesh.box(x+sign*2.1,y+5.8,z+j*1.7,.7,.9,.9,edge);
        }
        // Narrow dark openings on all four tower faces.
        for(const sign of [-1,1]){
          mesh.box(x+sign*2.26,y+3.5,z,.03,1.15,.6,shadow);
          mesh.box(x,y+3.5,z+sign*2.26,.6,1.15,.03,shadow);
        }
      }
    }
  }
  function lantern(mesh,x,y,z,size=1){
    const box=(dy,w,h,material)=>mesh.box(x,y+dy*size,z,w*size,h*size,w*size,material);
    box(.08,.41,.16,darkStone);box(.27,.19,.34,metal);box(.46,.35,.09,metal);
    box(.65,.25,.32,lamp);box(.85,.36,.09,metal);box(.92,.23,.06,metal);
    for(const sx of [-1,1])for(const sz of [-1,1])mesh.box(x+sx*.126*size,y+.66*size,z+sz*.126*size,.029*size,.33*size,.029*size,metal);
  }
  function deck(mesh){
    // Concentric limestone terraces evoke the circular base of Beijing's Temple of Heaven.
    const segments=96;
    const tier=(radius,top,bottom,material)=>{
      for(let i=0;i<segments;i++){
        const a=i*TAU/segments,b=(i+1)*TAU/segments;
        const edge=t=>[radius*Math.sin(t),top,-radius*Math.cos(t)];
        mesh.triangle([0,top,0],edge(a),edge(b),material,up);
        mesh.quad(edge(a),[radius*Math.sin(a),bottom,-radius*Math.cos(a)],
          [radius*Math.sin(b),bottom,-radius*Math.cos(b)],edge(b),shade(material,.75),
          [Math.sin((a+b)/2),0,-Math.cos((a+b)/2)]);
      }
      mesh.band([0,top+.018,0],[1,0,0],[0,0,-1],radius,radius-.095,.025,gold,segments);
    };
    tier(12.8,-.58,-1.25,darkStone);
    tier(11.35,-.32,-.59,stone);
    tier(10.15,-.075,-.33,shade(stone,1.11));
    // Square paving meets the circular terrace edge without radial wedges.
    for(let i=-7;i<=7;i++){
      const distance=i*1.28,extent=Math.sqrt(10.02*10.02-distance*distance);
      mesh.rod([distance,-.018,-extent],[distance,-.018,extent],.008,
        shade(stone,.84),4);
      mesh.rod([-extent,-.018,distance],[extent,-.018,distance],.008,
        shade(stone,.84),4);
    }
    // The southern stairs break the railing and lead down the three round tiers.
    for(let i=0;i<5;i++)mesh.box(0,-.12-.14*i,10.2+i*.48,3.6,.22,.48,stone);
    // Stone balustrade follows the round edge, with a stair opening to the south.
    const post=(x,z)=>{
      mesh.box(x,.09,z,.38,.18,.38,darkStone);mesh.box(x,.46,z,.24,.65,.24,stone);
      mesh.box(x,.81,z,.32,.11,.32,stone);mesh.box(x,.93,z,.23,.13,.23,stone);
      mesh.rod([x,1.00,z],[x,1.11,z],.13,stone,8,.055);
    };
    const count=48,r=9.88;
    for(let i=0;i<count;i++){
      const a=i*TAU/count,b=(i+1)*TAU/count;
      const p=[r*Math.sin(a),r*Math.cos(a)],q=[r*Math.sin(b),r*Math.cos(b)];
      const opening=Math.cos(a)>.975 && Math.abs(Math.sin(a))<.25;
      if(!opening)post(p[0],p[1]);
      if(opening || (Math.cos(b)>.975 && Math.abs(Math.sin(b))<.25))continue;
      for(const h of [.32,.67])mesh.rod([p[0],h,p[1]],[q[0],h,q[1]],
        h>.4?.069:.041,shade(stone,.91),8);
    }
    lantern(mesh,-6.8,0,-6.0,.93);lantern(mesh,6.8,0,-6.0,.93);
    lantern(mesh,-2.3,0,8.6,.88);lantern(mesh,2.3,0,8.6,.88);
  }
  function desk(mesh,x,z,archive){
    const sign=archive?1:-1;
    const w=archive?2.75:2.45, d=1.48, y=.99;
    mesh.box(x,y-.07,z,w,.16,d,wood);mesh.box(x,y+.021,z,w+.08,.05,d+.06,shade(wood,1.23));
    mesh.box(x,.74,z,w-.22,.19,d-.2,shade(wood,.84));
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const lx=x+sx*(w/2-.16),lz=z+sz*(d/2-.14);
      mesh.box(lx,.40,lz,.13,.78,.13,wood);mesh.box(lx,.085,lz,.19,.10,.19,metal);
    }
    for(const side of [-1,1])mesh.box(x+side*(w/2-.16),.22,z,.085,.085,d-.2,wood);
    // An opened codex is part of the physical tabletop, at a plausible size.
    mesh.box(x,y+.070,z+.08,1.72,.065,.94,shade(wood,.65));
    mesh.box(x-.43,y+.112,z+.08,.82,.018,.86,paper);
    mesh.box(x+.43,y+.112,z+.08,.82,.018,.86,paper);
    mesh.rod([x,y+.128,z-.35],[x,y+.128,z+.51],.012,shade(wood,.74),6);
    if(archive){
      // Rolled chart and brass ruler beside the book.
      mesh.rod([x-.98,y+.12,z-.41],[x-.98,y+.12,z+.43],.07,paper,12);
      mesh.box(x+1.02,y+.10,z+.08,.065,.018,.8,metal);
      for(let i=0;i<9;i++)mesh.box(x+1.03,y+.115,z-.27+i*.08,.045,.01,.01,ink);
    }else{
      // A closed folio, inkwell and writing brush remain visible at the book edge.
      mesh.box(x+1.03,y+.09,z-.32,.32,.07,.42,patina);
      mesh.box(x+1.05,y+.145,z+.46,.20,.08,.19,ink);
      mesh.rod([x+1.02,y+.17,z-.06],[x+1.21,y+.18,z+.52],.016,gold,8);
    }
    lantern(mesh,x-sign*(w/2-.27),y+.04,z-.14,.45);
  }
  function buildInstrument(mesh,yawFrame,sight){
    const xAxis=[1,0,0],north=[0,0,-1];
    // Stylized bronze ornament, not a reconstruction of a surviving instrument.
    const recess=color('#253e3c',2),edge=color('#bd9a62',2);
    const stroke=(target,points,r,material)=>{
      for(let i=1;i<points.length;i++)target.rod(points[i-1],points[i],r,material,6);
    };
    mesh.box(0,.115,0,2.66,.22,2.28,darkStone);
    mesh.box(0,.26,0,2.48,.13,2.11,stone);
    mesh.box(0,.371,0,2.23,.10,1.95,patina);
    mesh.box(0,.433,0,2.19,.035,1.91,gold);
    // Recessed bronze panels with raised cloud-scroll borders on all four faces.
    for(let side=0;side<4;side++){
      const across=side<2?1.01:.87,depth=side<2?.979:1.119;
      const p=(u,y,out=0)=>side<2?[u,y,(side===0?1:-1)*(depth+out)]:[(side===2?1:-1)*(depth+out),y,u];
      const corners=[p(-across,.332),p(across,.332),p(across,.406),p(-across,.406)];
      mesh.quad(...corners,recess);
      stroke(mesh,[...corners,corners[0]],.009,edge);
      for(let j=-4;j<=4;j++){
        const mid=j*across/4.8,pts=[];
        for(let k=0;k<=14;k++){
          const t=k/14*TAU*1.2,r=.027*(1-k/19);
          pts.push(p(mid+Math.cos(t)*r,.369+Math.sin(t)*r,.006));
        }
        stroke(mesh,pts,.0045,edge);
      }
    }
    for(const a of [45,135,225,315]){
      const x=.88*Math.sin(a*DEG),z=.88*Math.cos(a*DEG);
      mesh.rod([x,.46,z],[x,.55,z],.15,metal,16);
      mesh.rod([x,.55,z],[x,1.31,z],.11,patina,12,.078);
      mesh.rod([x,1.30,z],[x,1.41,z],.112,metal,16);
      mesh.rod([x,.70,z],[.41*x,.94,.41*z],.036,metal,10);
      // Moulded collars and restrained spiral relief on each patinated support.
      for(const y of [.58,.63,1.23,1.28])mesh.band([x,y,z],xAxis,north,y>1?.099:.12,y>1?.083:.105,.018,edge,32);
      const spiral=[];
      for(let k=0;k<=24;k++){
        const t=k/24,y=.68+t*.50,r=.111-t*.021,a=t*TAU*1.5;
        spiral.push([x+r*Math.cos(a),y,z+r*Math.sin(a)]);
      }
      stroke(mesh,spiral,.008,edge);
    }
    mesh.rod([0,.44,0],[0,1.42,0],.15,metal,18,.11);
    mesh.band([0,1.40,0],xAxis,north,1.15,.94,.105,metal);
    mesh.band([0,1.37,0],xAxis,north,1.156,1.14,.026,recess,144);
    mesh.band([0,1.44,0],xAxis,north,1.159,1.143,.012,edge,144);
    // Repeating geometric fret on the outside edge, with quarter-point bosses.
    for(let i=0;i<32;i++){
      const a=i*TAU/32,pts=[];
      for(const [offset,y] of [[-.035,1.386],[-.035,1.422],[.035,1.422],[.035,1.395],[0,1.395]])
        pts.push([1.157*Math.sin(a+offset),y,-1.157*Math.cos(a+offset)]);
      stroke(mesh,pts,.0045,edge);
    }
    mesh.band([0,1.463,0],xAxis,north,1.12,1.085,.015,gold);
    for(let i=0;i<96;i++){
      const a=i*TAU/96,dir=[Math.sin(a),0,-Math.cos(a)],r=i%4===0?.962:.995;
      mesh.rod(sum([0,1.46,0],mul(dir,r)),sum([0,1.46,0],mul(dir,1.064)),i%4===0?.008:.004,i%4===0?gold:patina,4);
    }
    // Bronze fasteners, inset rim and concentric pivot collars.
    mesh.band([0,1.425,0],xAxis,north,1.155,1.135,.018,patina,144);
    for(let i=0;i<24;i++){
      const angle=i*TAU/24,x=1.10*Math.sin(angle),z=-1.10*Math.cos(angle);
      mesh.rod([x,1.465,z],[x,1.483,z],.014,gold,8);
    }
    mesh.band([0,1.30,0],xAxis,north,.245,.165,.055,patina,64);
    yawFrame.rod([0,-.53,0],[0,-.38,0],.24,patina,24);
    yawFrame.box(0,-.34,0,1.53,.086,.23,metal);
    for(const sign of [-1,1]){
      const x=sign*.59;
      yawFrame.rod([x,-.34,-.11],[x,0,0],.056,patina,12);
      yawFrame.rod([x,-.34,.11],[x,0,0],.056,patina,12);
      yawFrame.rod([x-.09,0,0],[x+.09,0,0],.098,metal,16);
    }
    // Vertical graduated ring rotates in azimuth; the straight sight pivots in its plane.
    yawFrame.band([0,0,0],north,up,.894,.795,.068,metal,160);
    for(const side of [-1,1]){
      yawFrame.band([side*.039,0,0],north,up,.90,.886,.012,edge,160);
      yawFrame.band([side*.039,0,0],north,up,.805,.793,.012,recess,144);
      // Small engraved-looking radial divisions on both faces of the ring.
      for(let i=0;i<120;i++){
        const a=i*TAU/120,dir=[0,Math.sin(a),-Math.cos(a)],off=[side*.047,0,0];
        yawFrame.rod(sum(off,mul(dir,i%10===0?.811:.841)),sum(off,mul(dir,.876)),i%10===0?.004:.0025,recess,4);
      }
    }
    yawFrame.band([-.04,0,0],north,up,.893,.875,.018,gold);
    for(let i=0;i<72;i++){
      const a=i*TAU/72,dir=[0,Math.sin(a),-Math.cos(a)],off=[-.045,0,0];
      yawFrame.rod(sum(off,mul(dir,i%3===0?.795:.829)),sum(off,mul(dir,.865)),i%3===0?.006:.003,gold,4);
    }
    yawFrame.rod([-.69,0,0],[.69,0,0],.045,metal,12);
    sight.box(0,0,0,.074,.061,1.99,patina);sight.box(0,.034,0,.047,.014,1.96,gold);
    for(const z of [-.93,.91]){
      sight.box(0,.075,z,.073,.142,.069,metal);
      sight.band([0,.16,z],xAxis,up,z<0?.096:.064,z<0?.072:.041,.035,gold,32);
    }
    sight.rod([-.106,0,0],[.106,0,0],.109,metal,20);
    sight.rod([-.12,0,0],[-.106,0,0],.067,gold,16);
    for(const side of [-1,1]){
      yawFrame.band([side*.7,0,0],north,up,.13,.088,.024,gold,48);
      for(let i=0;i<8;i++){
        const a=i*TAU/8; yawFrame.rod([side*.715,.108*Math.sin(a),.108*Math.cos(a)],[side*.727,.108*Math.sin(a),.108*Math.cos(a)],.01,patina,6);
      }
    }
    for(const z of [-.93,.91]){
      sight.band([0,.16,z+.025],xAxis,up,z<0?.101:.069,z<0?.095:.063,.018,patina,48);
      sight.box(0,.075,z+.043,.025,.085,.018,gold);
    }
    sight.box(0,-.09,.70,.27,.055,.075,metal);
  }

  function direction(az,alt){
    const a=az*DEG,e=alt*DEG,c=Math.cos(e);
    return [Math.sin(a)*c,Math.sin(e),-Math.cos(a)*c];
  }
  function cameraFrame(camera,width,height){
    const a=camera.yaw*DEG,e=camera.pitch*DEG;
    const right=[Math.cos(a),0,Math.sin(a)];
    const forward=direction(camera.yaw,camera.pitch);
    const skyUp=cross(right,forward);
    const focal=height/(2*Math.tan((camera.fov??58)*DEG/2));
    return {right,forward,up:skyUp,eye:[camera.x,camera.y,camera.z],width,height,focal};
  }
  function projectVector(frame,d){
    const depth=dot(d,frame.forward);
    const k=frame.focal/Math.max(.001,depth);
    const x=frame.width*.5+k*dot(d,frame.right),y=frame.height*.5-k*dot(d,frame.up);
    return {x,y,depth,visible:depth>.001&&x>=0&&x<=frame.width&&y>=0&&y<=frame.height};
  }
  // Use the same perspective basis as drawing, so a click on a fixture works after turning.
  function pickFixture(frame,x,y){
    const ray=sum(frame.forward,sum(mul(frame.right,(x-frame.width/2)/frame.focal),
      mul(frame.up,(frame.height/2-y)/frame.focal)));
    const fixtures=[
      ['scope',[-1.33,.02,-1.14],[1.33,2.73,1.14]],
      ['desk',[-5.12,0,-2.25],[-2.68,1.15,-.95]],
      ['journal',[2.58,0,-2.05],[5.02,1.15,-.75]]
    ];
    let chosen=null,best=Infinity;
    for(const [id,lower,upper] of fixtures){
      let enter=0,exit=Infinity;
      for(let axis=0;axis<3;axis++){
        const origin=frame.eye[axis],speed=ray[axis];
        if(Math.abs(speed)<1e-9){
          if(origin<lower[axis]||origin>upper[axis])exit=-1;
          continue;
        }
        const a=(lower[axis]-origin)/speed,b=(upper[axis]-origin)/speed;
        enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
      }
      if(enter<=exit && enter<best){chosen=id;best=enter;}
    }
    return chosen;
  }
  function pose(shift,yaw=0,pitch=0){
    const ca=Math.cos(yaw*DEG),sa=Math.sin(yaw*DEG),ce=Math.cos(pitch*DEG),se=Math.sin(pitch*DEG);
    // Column-major rotation: first tilt about X, then azimuth around the vertical.
    return {shift,rotation:[ca,0,sa,-sa*se,ce,ca*se,-sa*ce,-se,ca*ce]};
  }
  function orient(v,rotation){
    return [0,1,2].map(i=>v[0]*rotation[i]+v[1]*rotation[3+i]+v[2]*rotation[6+i]);
  }
  const staticPose=pose([0,0,0]);
  const vertexShader=`
    attribute vec3 position, normal, tint;
    attribute float surface;
    uniform vec3 origin, eye, right, skyUp, forward;
    uniform vec2 lens;
    uniform mat3 rotation;
    varying vec3 world, n, c;
    varying float material, distanceToEye;
    void main(){
      world=rotation*position+origin;
      n=rotation*normal; c=tint; material=surface;
      vec3 delta=world-eye;
      float depth=dot(forward,delta);
      distanceToEye=length(delta);
      // Perspective frustum near 0.055 m, far 420 m.
      gl_Position=vec4(dot(right,delta)*lens.x,dot(skyUp,delta)*lens.y,
                       depth*1.000262-0.110014,depth);
    }`;
  const fragmentShader=`
    precision highp float;
    varying vec3 world, n, c;
    varying float material, distanceToEye;
    uniform vec3 eye;
    uniform float daylight;
    float hash(vec3 p){return fract(sin(dot(p,vec3(17.41,59.27,13.07)))*4375.1);}
    float noise(vec3 p){
      vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                     mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                     mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
    }
    float lanternLight(vec3 p){vec3 d=p-world;return 1.0/(1.0+dot(d,d)*.83);}
    void main(){
      // The gnomon shadow belongs to the receiving stone surface, not a raised strip.
      if(material>6.5){
        vec3 plate=c*(.98+.07*noise(world*26.));
        if(n.y>.9){
          float along=clamp(.65-world.z,.03,.95);
          float distanceToShadow=length(vec2(world.x,world.z-(.65-along)));
          float penumbra=1.0-smoothstep(.022,.039,distanceToShadow);
          float core=1.0-smoothstep(.012,.029,distanceToShadow);
          plate*=1.0-.22*penumbra-.48*core;
          float contact=exp(-dot(vec2(world.x,world.z-.65),vec2(world.x,world.z-.65))*1100.);
          plate*=1.0-.18*contact;
        }else plate*=.76;
        gl_FragColor=vec4(plate,1.0);return;
      }
      if(material>5.5){gl_FragColor=vec4(mix(c,c*1.35+vec3(.10,.14,.08),daylight),1.0);return;}
      if(material>4.5){gl_FragColor=vec4(c*1.05,1.0);return;}
      vec3 N=normalize(n),light=normalize(mix(vec3(-.44,.76,-.32),vec3(0.,.898,.440),daylight));
      float sky=max(0.0,N.y)*.17,lit=max(dot(N,light),0.0);
      float warm=lanternLight(vec3(-4.9,.7,-4.4))+lanternLight(vec3(4.9,.7,-4.4))
                +lanternLight(vec3(-2.45,.7,6.65))+lanternLight(vec3(2.45,.7,6.65))
                +.6*lanternLight(vec3(-4.7,1.34,-1.74))+.6*lanternLight(vec3(4.35,1.34,-1.54));
      vec3 illum=vec3(.38,.48,.60)+vec3(.48,.50,.55)*(lit+sky)+vec3(.62,.29,.08)*warm;
      illum=mix(illum,vec3(.77,.79,.76)+vec3(.53,.49,.37)*lit,daylight);
      float variation=1.0;
      if(material>.5&&material<1.5){
        variation=.85+.18*noise(world*3.5)+.07*noise(world*26.0);
      }else if(material>1.5&&material<2.5){
        variation=.91+.11*noise(world*9.0);
      }else if(material>2.5){
        variation=.84+.20*noise(world*vec3(2.,32.,25.));
      }
      vec3 result=c*illum*variation;
      if(material>1.5&&material<2.5){
        vec3 H=normalize(normalize(eye-world)+light);
        result+=vec3(.56,.46,.28)*pow(max(0.,dot(N,H)),22.);
      }
      // Soft contact shadows tie the plinth, desks and lamps to their flagstones.
      if(abs(world.y+.015)<.01 && N.y>.9){
        vec2 d=world.xz;float shadow=exp(-dot(d,d)*.38)*.32;
        vec2 a=(d-vec2(-3.9,-1.6))*vec2(.9,1.6),b=(d-vec2(3.8,-1.4))*vec2(1.1,1.6);
        result*=1.0-shadow-.24*exp(-dot(a,a))-.24*exp(-dot(b,b));
      }
      gl_FragColor=vec4(mix(result,mix(vec3(.14,.21,.28),vec3(.64,.76,.78),daylight),min(.25,distanceToEye*.002)),1.0);
    }`;

  class Hardware {
    constructor(canvas,meshes){
      this.canvas=canvas;
      const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true});
      if(!gl)throw Error('WebGL unavailable');
      this.gl=gl;
      const shader=(type,code)=>{
        const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
        return s;
      };
      const program=gl.createProgram(),vs=shader(gl.VERTEX_SHADER,vertexShader),fs=shader(gl.FRAGMENT_SHADER,fragmentShader);
      gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
      gl.deleteShader(vs);gl.deleteShader(fs);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);this.program=program;
      this.uniforms=Object.fromEntries(['origin','eye','right','skyUp','forward','lens','rotation','daylight'].map(key=>[key,gl.getUniformLocation(program,key)]));
      this.attribs=['position','normal','tint','surface'].map(key=>gl.getAttribLocation(program,key));
      this.buffers=meshes.map(mesh=>{
        const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        gl.bufferData(gl.ARRAY_BUFFER,mesh.data,gl.STATIC_DRAW);
        return {buffer,count:mesh.data.length/10};
      });
      gl.enable(gl.DEPTH_TEST);
    }
    draw(frame,poses,width,height,daylight=false){
      const gl=this.gl,u=this.uniforms,c=this.canvas;
      if(c.width!==width||c.height!==height){c.width=width;c.height=height;}
      gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);
      gl.uniform1f(u.daylight,daylight?1:0);
      gl.uniform3fv(u.right,frame.right);gl.uniform3fv(u.skyUp,frame.up);
      gl.uniform3fv(u.eye,frame.eye);gl.uniform3fv(u.forward,frame.forward);
      gl.uniform2f(u.lens,2*frame.focal/frame.width,2*frame.focal/frame.height);
      poses.forEach((pose,i)=>{
        if(!pose)return;
        const b=this.buffers[i];gl.bindBuffer(gl.ARRAY_BUFFER,b.buffer);
        this.attribs.forEach((loc,j)=>{gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,j===3?1:3,gl.FLOAT,false,40,j*12);});
        gl.uniform3fv(u.origin,pose.shift);gl.uniformMatrix3fv(u.rotation,false,pose.rotation);
        gl.drawArrays(gl.TRIANGLES,0,b.count);
      });
    }
    dispose(){for(const b of this.buffers)this.gl.deleteBuffer(b.buffer);this.gl.deleteProgram(this.program);}
  }

  // A reduced CPU mesh uses the same world coordinates if hardware acceleration is unavailable.
  // Clipping the floor at the near plane also works when the visitor stands inside its bounding box.
  // Per-pixel reciprocal depth prevents the large platform slabs from covering nearer objects.
  class Raster {
    constructor(){this.canvas=document.createElement('canvas');this.context=this.canvas.getContext('2d');}
    begin(width,height){
      const scale=Math.min(1,1000/width,780/height);
      const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
      if(!this.image||w!==this.width||h!==this.height){
        this.width=this.canvas.width=w;this.height=this.canvas.height=h;
        this.image=this.context.createImageData(w,h);this.depth=new Float32Array(w*h);
        this.pixel=new Uint32Array(this.image.data.buffer);
      }
      this.depth.fill(0);this.pixel.fill(0);this.sx=w/width;this.sy=h/height;
    }
    triangle(a,b,c,col){
      const ax=a[0]*this.sx,ay=a[1]*this.sy,bx=b[0]*this.sx,by=b[1]*this.sy,cx=c[0]*this.sx,cy=c[1]*this.sy;
      const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
      if(Math.abs(area)<.05)return;
      const minX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),maxX=Math.min(this.width-1,Math.ceil(Math.max(ax,bx,cx)));
      const minY=Math.max(0,Math.floor(Math.min(ay,by,cy))),maxY=Math.min(this.height-1,Math.ceil(Math.max(ay,by,cy)));
      const inv=1/area,udx=(by-cy)*inv,udy=(cx-bx)*inv,vdx=(cy-ay)*inv,vdy=(ax-cx)*inv;
      const u0=(minX+.5-cx)*udx+(minY+.5-cy)*udy,v0=(minX+.5-cx)*vdx+(minY+.5-cy)*vdy;
      const du=a[2]-c[2],dv=b[2]-c[2];
      for(let y=minY;y<=maxY;y++){
        let u=u0+(y-minY)*udy,v=v0+(y-minY)*vdy,p=y*this.width+minX;
        for(let x=minX;x<=maxX;x++,p++,u+=udx,v+=vdx){
          if(u<0||v<0||u+v>1)continue;
          const q=c[2]+u*du+v*dv;
          if(q<=this.depth[p])continue;
          this.depth[p]=q;this.pixel[p]=col;
        }
      }
    }
    paint(ctx,width,height){this.context.putImageData(this.image,0,0);ctx.drawImage(this.canvas,0,0,width,height);}
  }
  function softwareDraw(ctx,frame,meshes,poses,raster,daylight=false){
    const {right,forward,up,eye,width,height,focal}=frame;
    raster.begin(width,height);
    const screen=v=>[width*.5+focal*v[0]/v[2],height*.5-focal*v[1]/v[2],1/v[2]];
    const near=.08;
    meshes.forEach((mesh,index)=>{
      const p=poses[index];if(!p)return;
      const b=mesh.data,r=p.rotation,o=p.shift;
      for(let k=0;k<b.length;k+=30){
        const material=b[k+9],coords=[];
        for(let j=0;j<3;j++){
          const i=k+j*10;
          const x=r[0]*b[i]+r[3]*b[i+1]+r[6]*b[i+2]+o[0]-eye[0];
          const y=r[1]*b[i]+r[4]*b[i+1]+r[7]*b[i+2]+o[1]-eye[1];
          const z=r[2]*b[i]+r[5]*b[i+1]+r[8]*b[i+2]+o[2]-eye[2];
          coords.push([right[0]*x+right[2]*z,up[0]*x+up[1]*y+up[2]*z,forward[0]*x+forward[1]*y+forward[2]*z]);
        }
        if(coords.every(v=>v[2]<near))continue;
        const clipped=[];
        for(let j=0;j<3;j++){
          const a=coords[j],b=coords[(j+1)%3];
          if(a[2]>=near)clipped.push(a);
          if((a[2]>=near)!==(b[2]>=near))clipped.push(mix(a,b,(near-a[2])/(b[2]-a[2])));
        }
        const pts=clipped.map(screen);
        if(pts.every(v=>v[0]<0)||pts.every(v=>v[0]>width)||pts.every(v=>v[1]<0)||pts.every(v=>v[1]>height))continue;
        const n=orient([b[k+3],b[k+4],b[k+5]],r);
        const light=material>=7?1:material>=5?(daylight?1.5:1):(daylight?.78:.49)+.47*Math.max(0,-.48*n[0]+.78*n[1]-.4*n[2]);
        const col=[6,7,8].map(i=>Math.min(255,Math.round(b[k+i]*light*255)));
        const rgba=(255<<24)|(col[2]<<16)|(col[1]<<8)|col[0];
        for(let j=1;j+1<pts.length;j++)raster.triangle(pts[0],pts[j],pts[j+1],rgba);
      }
    });
    raster.paint(ctx,width,height);
  }

  function pavilion(mesh){
    // A small timber shelter near the foot of the terrace, with lifted roof corners.
    const x=-10,z=-13,base=-3.15;
    mesh.box(x,base-.12,z,4.7,.72,3.75,darkStone);
    const timber=shade(wood,.68), tile=color('#354855',3),ridge=color('#56646a',1);
    for(const i of [-1,1])for(const j of [-1,1]){
      mesh.rod([x+1.65*i,base+.23,z+1.1*j],[x+1.65*i,base+2.55,z+1.1*j],.11,timber,10);
    }
    for(const j of [-1,1])mesh.box(x,base+2.55,z+1.12*j,4.0,.19,.21,timber);
    for(const side of [-1,1]){
      const sect=[];
      for(let i=0;i<=10;i++){
        const t=i/5-1;
        sect.push([[x+t*1.82,base+3.85+.065*t*t,z],
          [x+t*2.04,base+3.12+.14*t*t,z+side*.83],
          [x+t*2.52,base+2.72+.32*Math.pow(t,4),z+side*1.82]]);
      }
      for(let i=0;i<10;i++){
        for(let k=0;k<2;k++)mesh.quad(sect[i][k],sect[i+1][k],sect[i+1][k+1],sect[i][k+1],tile,up);
        mesh.rod(sect[i][2],sect[i+1][2],.062,ridge,5);
      }
    }
    mesh.rod([x-1.96,base+3.91,z],[x+1.96,base+3.91,z],.105,ridge,8);
  }

  function skyBackdrop(ctx,frame,daylight=false){
    const {width:w,height:h,focal,up:skyUp,forward}=frame;
    // The gradient follows the projection of the geometric horizon as the camera tilts.
    const horizon=h*.5+focal*forward[1]/Math.max(.08,skyUp[1]);
    const scale=focal*.93;
    const gradient=ctx.createLinearGradient(0,horizon-1.8*scale,0,horizon+.42*scale);
    if(daylight){
      gradient.addColorStop(0,'#62a8d0');gradient.addColorStop(.65,'#b9dfeb');gradient.addColorStop(1,'#eee4c8');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
      const sun=projectVector(frame,direction(180,63.9));
      if(sun.visible){
        const radius=12,halo=ctx.createRadialGradient(sun.x,sun.y,0,sun.x,sun.y,90);
        halo.addColorStop(0,'rgba(255,255,235,1)');halo.addColorStop(.16,'rgba(255,248,199,.95)');
        halo.addColorStop(.38,'rgba(255,237,165,.28)');halo.addColorStop(1,'rgba(255,239,188,0)');
        ctx.fillStyle=halo;ctx.fillRect(sun.x-90,sun.y-90,180,180);
        ctx.beginPath();ctx.arc(sun.x,sun.y,radius,0,TAU);ctx.fillStyle='#fffff5';ctx.fill();
      }
      return;
    }
    gradient.addColorStop(0,'#070f21');gradient.addColorStop(.39,'#0c1930');
    gradient.addColorStop(.62,'#172a46');gradient.addColorStop(.77,'#34465e');
    gradient.addColorStop(.835,'#55566a');gradient.addColorStop(.91,'#3a4b5b');
    gradient.addColorStop(1,'#243540');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  }
  function drawStars(ctx,frame,stars,selected,showNames,moon){
    const moonDirection=moon&&moon.alt>0?direction(moon.az,moon.alt):null;
    const moonEdge=moonDirection?Math.cos(2*moon.semidiameter*DEG):1;
    const scale=limit(frame.height/750,.77,1.28);
    for(const star of stars){
      if(!Number.isFinite(star.az)||!Number.isFinite(star.alt)||star.alt<=0)continue;
      const starDirection=direction(star.az,star.alt);
      if(moonDirection&&dot(starDirection,moonDirection)>moonEdge)continue;
      const p=projectVector(frame,starDirection);
      if(!p.visible)continue;
      const polaris=star.id==='HR424';
      const mag=Number(star.mag??2.8),r=scale*limit(1.66-mag*.245,.50,2.35)*(polaris?1.18:1);
      const glow=mag<2.5;
      if(glow){
        const halo=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r*5.8);
        halo.addColorStop(0,polaris?'rgba(225,240,255,.84)':'rgba(215,234,255,.64)');halo.addColorStop(.21,polaris?'rgba(198,226,255,.30)':'rgba(188,221,255,.22)');
        halo.addColorStop(1,'rgba(132,181,255,0)');ctx.fillStyle=halo;
        ctx.fillRect(p.x-r*6,p.y-r*6,r*12,r*12);
      }
      ctx.beginPath();ctx.arc(p.x,p.y,r,0,TAU);ctx.fillStyle=glow?'#fcf6df':'rgba(215,232,252,'+limit(1.08-.093*mag,.43,.97)+')';ctx.fill();
      if(mag<1.20){
        ctx.beginPath();ctx.moveTo(p.x-r*2.5,p.y);ctx.lineTo(p.x+r*2.5,p.y);
        ctx.moveTo(p.x,p.y-r*2.5);ctx.lineTo(p.x,p.y+r*2.5);
        ctx.lineWidth=.65;ctx.strokeStyle='rgba(242,246,249,.65)';ctx.stroke();
      }
      if(showNames && (star.name===selected||star.id===selected) && star.name){
        ctx.font='13px system-ui,sans-serif';ctx.fillStyle='#e8e2cf';ctx.fillText(star.name,p.x+10,p.y-6);
      }
    }
  }
  const moonSprites=new Map();
  function moonSprite(illumination){
    if(moonSprites.has(illumination))return moonSprites.get(illumination);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
    const context=canvas.getContext('2d'),image=context.createImageData(128,128);
    const lz=2*illumination-1,lx=Math.sqrt(1-lz*lz);
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const nx=(x-63.5)/63,ny=(y-63.5)/63,r2=nx*nx+ny*ny;if(r2>1)continue;
      const nz=Math.sqrt(1-r2),lit=Math.max(0,nx*lx+nz*lz);
      // Restrained procedural surface variation; not a mapped lunar atlas.
      const maria=1-.16*Math.exp(-((nx+.28)**2+(ny-.15)**2)*12)-.13*Math.exp(-((nx-.1)**2+(ny+.3)**2)*22);
      const grain=.97+.03*Math.sin(x*1.7+y*2.9)*Math.sin(x*.4-y*.8);
      const tone=(.62+.38*Math.sqrt(lit))*maria*grain,i=(y*128+x)*4;
      // Let the local sky show through the unlit face, with only faint earthshine.
      // Stars are occluded separately so none shine through the lunar silhouette.
      image.data[i]=lit>0?250*tone:145;image.data[i+1]=lit>0?240*tone:166;image.data[i+2]=lit>0?214*tone:185;
      const opacity=lit>0?Math.max(4,255*Math.min(1,lit*100)):4;
      image.data[i+3]=opacity*Math.min(1,(1-Math.sqrt(r2))*63);
    }
    context.putImageData(image,0,0);moonSprites.set(illumination,canvas);return canvas;
  }
  function drawMoon(ctx,frame,moon){
    if(!moon||moon.alt<=0)return;
    const m=direction(moon.az,moon.alt),p=projectVector(frame,m);if(!p.visible)return;
    // Double the apparent diameter for readability; the center stays at its ephemeris position.
    const radius=2*frame.focal*Math.tan(moon.semidiameter*DEG)/p.depth;
    const sun=direction(moon.sun.az,moon.sun.alt),parallel=dot(sun,m);
    const q=projectVector(frame,m.map((v,i)=>v+.001*(sun[i]-parallel*v)));
    const angle=Math.atan2(q.y-p.y,q.x-p.x);
    ctx.save();ctx.translate(p.x,p.y);
    const glow=ctx.createRadialGradient(0,0,radius*.5,0,0,radius*5);
    glow.addColorStop(0,'rgba(232,227,200,.16)');glow.addColorStop(.35,'rgba(213,223,228,.045)');glow.addColorStop(1,'rgba(200,215,230,0)');
    ctx.fillStyle=glow;ctx.fillRect(-radius*5,-radius*5,radius*10,radius*10);
    ctx.rotate(angle);ctx.drawImage(moonSprite(moon.illumination),-radius,-radius,radius*2,radius*2);ctx.restore();
  }
  function create(canvas,{miniature=false}={}){
    const drawing=canvas.getContext('2d',{alpha:false});
    if(!drawing)throw new Error('The browser failed to create the observatory canvas');
    const meshes=Array.from({length:7},()=>new Mesh());
    if(!miniature){landscape(meshes[0]);pavilion(meshes[0]);deck(meshes[0]);
    desk(meshes[0],-3.9,-1.6,true);desk(meshes[0],3.8,-1.4,false);}
    buildInstrument(meshes[1],meshes[2],meshes[3]);
    // Two-metre gnomon with a northward synthetic noon shadow and a metre scale.
    const g=meshes[4],base=color('#e5d3aa',7),mark=color('#57442f');
    g.box(0,.08,-.10,1.55,.16,2.4,base);
    g.rod([0,.16,.65],[0,2.16,.65],.035,gold,12);
    // Flat feathered fallback for the CPU renderer; hardware shades the plate directly.
    const fallback=meshes[6];
    for(let layer=0;layer<7;layer++){
      const radius=.039-layer*.003,level=.1604+layer*.0001;
      const tone=mix(rgb('#e5d3aa'),rgb('#504b3f'),(layer+1)/7);
      const m={c:tone,t:8};
      fallback.quad([-radius,level,.62],[radius,level,.62],[radius,level,-.30],[-radius,level,-.30],m,up);
      for(const [z,sign] of [[.62,1],[-.30,-1]])for(let i=0;i<12;i++){
        const a=i*Math.PI/12,b=(i+1)*Math.PI/12;
        fallback.triangle([0,level,z],[radius*Math.cos(a),level,z+sign*radius*Math.sin(a)],
          [radius*Math.cos(b),level,z+sign*radius*Math.sin(b)],m,up);
      }
    }
    for(let i=0;i<=30;i++)g.box(.32,.168,.65-i*.05,i%10===0?.24:i%2===0?.15:.08,.008,.008,mark);
    g.box(.43,.168,-.10,.012,.008,1.5,mark);
    meshes[5].box(.19,.18,.65,.55,.018,.015,color('#ad4333',6));
    for(const mesh of meshes)mesh.data=new Float32Array(mesh.data);
    const offscreen=document.createElement('canvas');
    let hardware=null,raster=null,contextLost=false;
    try{hardware=new Hardware(offscreen,meshes);}catch(error){console.info('The observatory uses compatible drawing',error.message);}
    const onLost=e=>{e.preventDefault();contextLost=true;};
    const onRestored=()=>{try{hardware=new Hardware(offscreen,meshes);contextLost=false;}catch{contextLost=true;}};
    offscreen.addEventListener('webglcontextlost',onLost);offscreen.addEventListener('webglcontextrestored',onRestored);
    let frame=cameraFrame({x:0,y:1.65,z:6.4,yaw:0,pitch:5},1000,650);
    function render({camera,instrument,stars=[],moon=null,targetName,showNames=false,sight=false,daylight=false,shadowReading=0}){
      const bounds=canvas.getBoundingClientRect(),width=Math.max(1,bounds.width),height=Math.max(1,bounds.height);
      const ratio=Math.min(window.devicePixelRatio||1,1.65,1800/Math.max(width,height));
      const pw=Math.max(1,Math.round(width*ratio)),ph=Math.max(1,Math.round(height*ratio));
      if(canvas.width!==pw || canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
      frame=cameraFrame(camera,width,height);
      drawing.setTransform(pw/width,0,0,ph/height,0,0);
      skyBackdrop(drawing,frame,daylight);if(!daylight){drawMoon(drawing,frame,moon);drawStars(drawing,frame,stars,targetName,showNames,moon);}
      const inSight=sight||camera.sight||daylight;
      const poses=[staticPose,inSight?null:staticPose,inSight?null:pose(pivot,instrument?.az||0),
        inSight?null:pose(pivot,instrument?.az||0,instrument?.alt||0),daylight?staticPose:null,daylight?pose([0,0,-shadowReading]):null,daylight&&(!hardware||contextLost)?staticPose:null];
      if(hardware&&!contextLost){
        hardware.draw(frame,poses,pw,ph,daylight);drawing.drawImage(offscreen,0,0,width,height);
      }else{
        raster ||= new Raster();
        softwareDraw(drawing,frame,meshes,poses,raster,daylight);
      }
    }
    return {
      render,
      pickFixture:(x,y)=>pickFixture(frame,x,y),
      projectPoint:(x,y,z)=>projectVector(frame,sub([x,y,z],frame.eye)),
      projectDirection:(az,alt)=>projectVector(frame,direction(az,alt)),
      dispose(){
        offscreen.removeEventListener('webglcontextlost',onLost);offscreen.removeEventListener('webglcontextrestored',onRestored);
        if(hardware&&!contextLost)hardware.dispose();
      },
      get renderer(){return hardware&&!contextLost?'webgl':'canvas';}
    };
  }
  window.ObservatoryWorld={create,pivot:{x:pivot[0],y:pivot[1],z:pivot[2]}};
})();
