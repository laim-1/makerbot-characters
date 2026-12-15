import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {Spring,addDeform,clamp,damp,smooth} from './anim.js';
import {FX} from './fx.js';
import {MOVES,DEFAULT_MOVE,evalMove,loadPluginMoves} from './moves.js';

const params=new URLSearchParams(location.search);
const $=id=>document.getElementById(id);
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.toneMapping=THREE.NeutralToneMapping; renderer.toneMappingExposure=1.0;
renderer.setClearColor(0x000000,0);
const scene=new THREE.Scene();
const pmrem=new THREE.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(new RoomEnvironment(),0.04).texture; scene.environmentIntensity=0.55;
scene.add(new THREE.HemisphereLight(0xcfeeff,0x1b3a40,1.1));
const key=new THREE.DirectionalLight(0xfff1dd,2.4); key.position.set(2.5,4,3.5); scene.add(key);
const rim=new THREE.DirectionalLight(0x5ff0e0,1.8); rim.position.set(-3,2.5,-3.5); scene.add(rim);
const camera=new THREE.PerspectiveCamera(34,1,0.05,100);
const controls=new OrbitControls(camera,canvas);
Object.assign(controls,{enableDamping:true,dampingFactor:0.08,enablePan:false,minPolarAngle:0.35,maxPolarAngle:1.5,minDistance:1.2,maxDistance:16,autoRotate:false,rotateSpeed:0.7});
const fx=new FX(scene);

// ---------- pedestal ----------
const pedestal=new THREE.Group();
pedestal.position.y=-0.001;
const ped=new THREE.Mesh(new THREE.CylinderGeometry(1,1.03,0.14,96),new THREE.MeshStandardMaterial({color:0x17404a,roughness:0.55,metalness:0.15}));
ped.position.y=-0.071; pedestal.add(ped);
const ring=new THREE.Mesh(new THREE.TorusGeometry(1,0.012,8,128),new THREE.MeshBasicMaterial({color:0x6ff3e0}));
ring.rotation.x=Math.PI/2; ring.position.y=-0.004; pedestal.add(ring);
scene.add(pedestal);
const pedR=new Spring(0.8,{k:40,zeta:1});

// ---------- shadow blob ----------
const sc=document.createElement('canvas'); sc.width=sc.height=128; { const g=sc.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);
  gr.addColorStop(0,'rgba(0,0,0,.85)');gr.addColorStop(.5,'rgba(0,0,0,.45)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);}
const shadowTex=new THREE.CanvasTexture(sc); shadowTex.colorSpace=THREE.SRGBColorSpace;

// ---------- state ----------
const state={view:'hero',sel:0,time:0,frozen:false,camT:1,camFrom:null,camTo:null,shake:0,pointer:{x:0,y:0},hover:null};
const chars=[];
const loader=new GLTFLoader();
const CENTER_Y=0.4;

async function loadManifest(){
  const man=await (await fetch('characters.json')).json();
  let avail=null; try{avail=await (await fetch('assets/index.json')).json();}catch(e){}
  return man.characters.filter(c=>!avail||avail.includes(c.id));
}
async function loadChar(cfg,i){
  let gltf; try{gltf=await loader.loadAsync(cfg.file);}catch(e){console.warn('skip',cfg.id,e.message);return null;}
  // bake node transforms, then normalise: feet y=0, centred x/z, height 1
  gltf.scene.updateMatrixWorld(true);
  const model=new THREE.Group(); const meshes=[];
  gltf.scene.traverse(o=>{ if(o.isMesh){ const g=o.geometry.clone(); g.applyMatrix4(o.matrixWorld); o.geometry=g; o.matrix.identity();o.position.set(0,0,0);o.rotation.set(0,0,0);o.scale.set(1,1,1); meshes.push(o);} });
  meshes.forEach(m=>model.add(m));
  let box=new THREE.Box3().setFromObject(model), sz=box.getSize(new THREE.Vector3()), ctr=box.getCenter(new THREE.Vector3());
  const sk=1/sz.y; const nm=new THREE.Matrix4().makeScale(sk,sk,sk).multiply(new THREE.Matrix4().makeTranslation(-ctr.x,-box.min.y,-ctr.z));
  meshes.forEach(m=>{m.geometry.applyMatrix4(nm);m.geometry.computeBoundingBox();m.geometry.computeBoundingSphere();});
  box=new THREE.Box3().setFromObject(model); sz=box.getSize(new THREE.Vector3());
  const uni=[]; const mats=new Set();
  meshes.forEach(m=>{ m.castShadow=m.receiveShadow=false; m.frustumCulled=false;
    const mat=m.material; if(mats.has(mat)) return; mats.add(mat);
    if(mat.metalness>0.5) mat.metalness=0.1; mat.roughness=Math.max(mat.roughness??0.7,0.6);
    uni.push(addDeform(mat,cfg.appendages||[])); });
  const phase=i*2.399+0.7; uni.forEach(u=>u.uPhase.value=phase);
  const root=new THREE.Group(), lean=new THREE.Group(), flipG=new THREE.Group(), inner=new THREE.Group(), scaleG=new THREE.Group();
  lean.rotation.order='YXZ'; flipG.position.y=CENTER_Y; inner.position.y=-CENTER_Y;
  root.add(lean); lean.add(flipG); flipG.add(inner); inner.add(scaleG); scaleG.add(model); scene.add(root);
  // generous invisible click proxy (follows the model through the move)
  const proxy=new THREE.Mesh(new THREE.BoxGeometry(Math.max(sz.x,0.45),1,Math.max(sz.z,0.35)),new THREE.MeshBasicMaterial({visible:false}));
  proxy.position.y=0.5; scaleG.add(proxy);
  const radius=Math.max(0.3,Math.min(0.62,Math.max(sz.x,sz.z)*0.45));
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=0.003; shadow.renderOrder=1; scene.add(shadow);
  const ch={cfg,i,model,uni,root,lean,flipG,scaleG,proxy,shadow,radius,size:sz,phase,
    base:new THREE.Vector3(),pose:{y:0,sy:0,rx:0,ry:0,rz:0,flip:0,x:0,z:0},
    s:{y:new Spring(0,{k:140,zeta:.35}),rz:new Spring(0,{k:70,zeta:.3}),rx:new Spring(0,{k:70,zeta:.3}),ry:new Spring(0,{k:50,zeta:.4}),sy:new Spring(0,{k:160,zeta:.3}),
       look:new Spring(0,{k:30,zeta:.8}),hover:new Spring(0,{k:120,zeta:.5}),appear:new Spring(0,{k:30,zeta:.9}),lagx:new Spring(0,{k:55,zeta:.2}),lagz:new Spring(0,{k:55,zeta:.2}),tw:new Spring(0,{k:45,zeta:.15})},
    move:null,nextFidget:1.5+Math.random()*3,idle:idleOf(cfg),prev:{rz:0,rx:0,ry:0},prevW:{rz:0,rx:0,ry:0},wasShown:false,thumb:''};
  ch.s.appear.t=0; root.visible=false; shadow.visible=false;
  return ch;
}

function idleOf(cfg){
  const j=cfg.idle||{}; const g=(o,k,d)=>o&&typeof o[k]==='number'?o[k]:d;
  return {breath:g(j.breath,'amp',0.025),breathRate:g(j.breath,'rate',1.9),sway:g(j.sway,'amp',0.035),swayRate:g(j.sway,'rate',0.55),turn:g(j.turn,'amp',0.07),turnRate:g(j.turn,'rate',0.38),bob:g(j.bob,'amp',0.007),fidgetEvery:Array.isArray(j.fidgetEvery)&&j.fidgetEvery.length===2?j.fidgetEvery:[2,6]};
}

// ---------- layout / camera ----------
function layout(){
  const n=chars.length, shown=state.view==='swarm';
  const cols=Math.min(3,n), rows=Math.ceil(n/3), sx=2.3, sz=2.0;
  chars.forEach((c,k)=>{
    const r=Math.floor(k/3), inRow=Math.min(3,n-r*3), col=k%3;
    c.target=shown?new THREE.Vector3((col-(inRow-1)/2)*sx,0,(r-(rows-1)/2)*sz):new THREE.Vector3(0,0,0);
  });
  let R=0.75;
  if(shown){ R=0.9; chars.forEach(c=>{R=Math.max(R,Math.hypot(c.target.x,c.target.z)+0.85);}); }
  else if(chars[state.sel]){ const c=chars[state.sel]; R=Math.max(0.72,Math.min(1.05,Math.max(c.size.x,c.size.z)*0.55+0.2)); }
  pedR.t=R;
}
function frameTarget(){
  const aspect=camera.aspect, tanV=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)), tanH=tanV*aspect;
  let w,h,cy,dir;
  if(state.view==='swarm'){
    const n=chars.length, rows=Math.ceil(n/3), cols=Math.min(3,n);
    w=(cols-1)*2.3+1.9; h=1.3; cy=0.5; dir=new THREE.Vector3(0,0.62,1); 
    const depth=(rows-1)*2.0/2;
    const d=Math.max((h+0.15)/2/tanV,w/2/tanH)*1.1+depth*0.55;
    return {tgt:new THREE.Vector3(0,0.46,0),pos:new THREE.Vector3(0,0.46,0).add(dir.normalize().multiplyScalar(d))};
  }
  const c=chars[state.sel]; const W=c?Math.max(c.size.x,c.size.z,0.7):0.8;
  const hh=1.45, d=Math.max(hh/2/tanV,(W*0.75)/tanH)*1.18+W*0.15;
  dir=new THREE.Vector3(0.42,0.2,1).normalize();
  const t=new THREE.Vector3(0,0.40,0);
  // keep the model above the thumbnail strip on landscape/portrait
  return {tgt:t,pos:t.clone().add(dir.multiplyScalar(d))};
}
function goCamera(instant){
  const f=frameTarget();
  if(instant){camera.position.copy(f.pos);controls.target.copy(f.tgt);controls.update();state.camT=1;return;}
  state.camFrom={pos:camera.position.clone(),tgt:controls.target.clone()}; state.camTo=f; state.camT=0;
}
function resize(){
  const w=window.innerWidth,h=window.innerHeight; renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();
  fx.setScale(h*renderer.getPixelRatio()/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))));
  if(chars.length) goCamera(state.camT>=1&&!state.userMoved);
}
window.addEventListener('resize',resize);

// ---------- UI ----------
function buildStrip(){
  const strip=$('strip'); strip.innerHTML='';
  chars.forEach((c,i)=>{
    const b=document.createElement('button'); b.className='th'; b.type='button'; b.style.setProperty('--accent',c.cfg.accent||'#7ff'); b.title=c.cfg.name;
    b.innerHTML='<img alt="" src="'+c.thumb+'"><span>'+c.cfg.name+'</span>'; b.onclick=()=>{select(i,true);}; c.btn=b; strip.appendChild(b);
  });
}
function updateUI(){
  chars.forEach((c,i)=>c.btn&&c.btn.classList.toggle('on',i===state.sel));
  $('name').textContent=state.view==='hero'&&chars[state.sel]?chars[state.sel].cfg.name:'All characters';
  $('viewBtn').textContent=state.view==='hero'?'Swarm view':'Single view';
}
function select(i,toHero){
  state.sel=i; if(toHero) state.view='hero'; layout(); updateUI(); goCamera(false);
}
function setView(v){ state.view=v; layout(); updateUI(); goCamera(false); }
$('viewBtn').onclick=()=>setView(state.view==='hero'?'swarm':'hero');

// ---------- moves & fidgets ----------
function trigger(ch){
  if(!ch||ch.move) return false;
  const def=MOVES[ch.cfg.move]||DEFAULT_MOVE;
  ch.move={def,t:0,ev:def.events.map(e=>({u:e[0],fn:e[1],done:false}))}; ch.nextFidget=3; $('hint').classList.add('gone'); return true;
}
function ctxFor(ch){
  const px=()=>ch.base.x+ch.pose.x, pz=()=>ch.base.z+ch.pose.z;
  return {p:ch,spark:(c,yo,o)=>fx.sparkle(px(),yo,pz(),o),puff:(c,o)=>fx.puff(px(),0,pz(),o),shake:a=>{state.shake=Math.max(state.shake,a);}};
}
function fidget(ch){
  const r=Math.random(), s=ch.s, d=Math.random()<.5?-1:1;
  if(r<.34){ s.rz.kick(1.5*d); s.ry.kick(-.6*d); }               // head tilt
  else if(r<.62){ s.y.kick(.95); s.sy.kick(-.8); }                  // little hop
  else if(r<.85){ s.rx.kick(.9); s.ry.kick(1.6*d); }                // lean + glance
  else { s.sy.kick(-1.4); s.y.kick(.35); s.rz.kick(.7*d); }         // blink-like quick squish
}

// ---------- per-frame update ----------
function updateChar(ch,dt,t){
  const s=ch.s, shown=state.view==='swarm'||ch.i===state.sel;
  s.appear.t=shown?1:0; s.appear.step(dt); const ap=clamp(s.appear.x,0,1.2);
  const vis=ap>0.01||shown; ch.root.visible=vis; ch.shadow.visible=vis; if(!vis) return;
  ch.base.x=damp(ch.base.x,ch.target.x,5,dt); ch.base.z=damp(ch.base.z,ch.target.z,5,dt);
  // fidgets
  if(!ch.move){ ch.nextFidget-=dt; if(ch.nextFidget<=0){ fidget(ch); const fe=ch.idle.fidgetEvery; ch.nextFidget=fe[0]+Math.random()*(fe[1]-fe[0]); } }
  // pointer look
  s.look.t=clamp(state.pointer.x,-1,1)*(state.view==='hero'?0.2:0.12); s.look.step(dt);
  s.hover.t=state.hover===ch&&!ch.move?1:0; s.hover.step(dt);
  for(const k of ['y','rz','rx','ry','sy']) s[k].step(dt);
  // move pose
  const mp={y:0,sy:0,rx:0,ry:0,rz:0,flip:0,x:0,z:0};
  if(ch.move){ const m=ch.move; m.t+=dt; const u=m.t/m.def.dur; evalMove(m.def,Math.min(u,1),mp);
    ctxFor(ch); m.ev.forEach(e=>{ if(!e.done&&u>=e.u){e.done=true;e.fn(ctxFor(ch));} });
    if(u>=1) ch.move=null; }
  // idle (always running, per-character phase)
  const ph=ch.phase, I=ch.idle, br=Math.sin(t*I.breathRate+ph);
  const idle={sy:I.breath*br, rz:I.sway*Math.sin(t*I.swayRate+ph)+0.01*Math.sin(t*1.3+ph*2), ry:I.turn*Math.sin(t*I.turnRate+ph*1.3), y:I.bob*(0.5+0.5*Math.sin(t*I.breathRate+ph+0.6)), rx:0.012*Math.sin(t*0.7+ph*.5)};
  const P=ch.pose;
  P.y=Math.max(0,idle.y+Math.max(0,s.y.x)+mp.y);
  P.sy=idle.sy+s.sy.x+mp.sy+0.04*s.hover.x;
  P.rz=idle.rz+s.rz.x+mp.rz; P.rx=idle.rx+s.rx.x+mp.rx;
  P.ry=idle.ry+s.ry.x+mp.ry+s.look.x; P.flip=mp.flip; P.x=mp.x; P.z=mp.z;
  // secondary-motion springs: top of the model lags behind body acceleration
  const dti=1/Math.max(dt,1e-4), w={rz:(P.rz-ch.prev.rz)*dti,rx:(P.rx-ch.prev.rx)*dti,ry:(P.ry-ch.prev.ry)*dti};
  s.lagx.kick(clamp(-(w.rz-ch.prevW.rz)*0.05,-.6,.6)); s.lagz.kick(clamp(-(w.rx-ch.prevW.rx)*0.05,-.6,.6)); s.tw.kick(clamp(-(w.ry-ch.prevW.ry)*0.03,-1.2,1.2));
  ch.prev={rz:P.rz,rx:P.rx,ry:P.ry}; ch.prevW=w;
  s.lagx.step(dt);s.lagz.step(dt);s.tw.step(dt);
  const lx=clamp(s.lagx.x,-.2,.2), lz=clamp(s.lagz.x,-.2,.2), tw=clamp(s.tw.x,-.9,.9);
  ch.uni.forEach(u=>{u.uTime.value=t;u.uLag.value.set(lx,lz);u.uTwist.value=tw;});
  // transforms
  const sy=1+P.sy, sxz=1/Math.sqrt(Math.max(.3,sy)), pop=0.82+0.18*Math.min(ap,1.08);
  ch.root.position.set(ch.base.x+P.x,P.y,ch.base.z+P.z); ch.root.scale.setScalar(pop);
  ch.lean.rotation.set(P.rx,P.ry,P.rz); ch.flipG.rotation.x=P.flip;
  ch.scaleG.scale.set(sxz,sy,sxz);
  // fade-in
  const fading=ap<0.995; ch.model.traverse(o=>{ if(o.isMesh&&o.material){ if(o.material.transparent!==fading){o.material.transparent=fading;} o.material.opacity=Math.min(1,ap); }});
  // blob shadow squashes with the hop
  const hh=P.y, sh=ch.radius*2.3*(1/(1+hh*2.2))*(1-P.sy*0.35)*Math.min(ap,1);
  ch.shadow.position.set(ch.base.x+P.x,0.003,ch.base.z+P.z); ch.shadow.scale.set(sh,sh,sh); ch.shadow.material.opacity=0.55/(1+hh*3.5);
}
function update(dt){
  state.time+=dt; const t=state.time;
  chars.forEach(c=>updateChar(c,dt,t));
  pedR.step(dt); const R=Math.max(0.2,pedR.x); const RW=state.view==='swarm'?R*1.22:R, RD=state.view==='swarm'?R*0.98:R; ped.scale.set(RW,1,RD); ring.scale.set(R,R,R); pedestal.visible=true;
  fx.update(dt);
  if(state.camT<1){
    state.camT=Math.min(1,state.camT+dt/1.0); const e=smooth(0,1,state.camT), f=state.camFrom,g=state.camTo;
    camera.position.lerpVectors(f.pos,g.pos,e); controls.target.lerpVectors(f.tgt,g.tgt,e); controls.enabled=state.camT>=1;
    if(state.camT>=1) state.userMoved=false;
  }
  controls.update();
  state.shake*=Math.exp(-dt*5);
}
function render(){
  let off=null;
  if(state.shake>0.002){ const a=state.shake, t=state.time; off=new THREE.Vector3(Math.sin(t*61)*a,Math.sin(t*47+1)*a,Math.sin(t*53+2)*a*.5); camera.position.add(off); }
  renderer.render(scene,camera);
  if(off) camera.position.sub(off);
}

// ---------- input ----------
const ray=new THREE.Raycaster(), ndc=new THREE.Vector2();
function pick(ev){
  const r=canvas.getBoundingClientRect(); ndc.set(((ev.clientX-r.left)/r.width)*2-1,-((ev.clientY-r.top)/r.height)*2+1);
  ray.setFromCamera(ndc,camera);
  const cand=chars.filter(c=>c.root.visible&&c.s.appear.x>0.5);
  const hits=ray.intersectObjects(cand.map(c=>c.proxy),false); if(!hits.length) return null;
  return cand.find(c=>c.proxy===hits[0].object);
}
let down=null,lastHover=0;
canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,t:performance.now()};});
canvas.addEventListener('pointerup',e=>{
  if(!down) return; const moved=Math.hypot(e.clientX-down.x,e.clientY-down.y), dtm=performance.now()-down.t; down=null;
  if(moved>8||dtm>600) return; const c=pick(e); if(c){ if(state.view==='swarm'){state.sel=c.i;updateUI();} trigger(c); }
});
canvas.addEventListener('pointermove',e=>{
  state.pointer.x=(e.clientX/window.innerWidth)*2-1; state.pointer.y=(e.clientY/window.innerHeight)*2-1;
  if(e.pointerType==='touch'||e.buttons) return; const n=performance.now(); if(n-lastHover<60) return; lastHover=n;
  state.hover=pick(e); canvas.style.cursor=state.hover?'pointer':'grab';
});
canvas.addEventListener('pointerleave',()=>{state.hover=null;});
controls.addEventListener('start',()=>{state.userMoved=true;});
window.addEventListener('keydown',e=>{ if(e.key==='ArrowRight')select((state.sel+1)%chars.length,true); if(e.key==='ArrowLeft')select((state.sel+chars.length-1)%chars.length,true); if(e.key===' '){e.preventDefault();trigger(chars[state.sel]);} });

// ---------- thumbnails (rendered once through an offscreen target) ----------
function renderThumbs(){
  const S=192, rt=new THREE.WebGLRenderTarget(S,S,{samples:4}); rt.texture.colorSpace=THREE.SRGBColorSpace;
  const cam=new THREE.PerspectiveCamera(28,1,0.05,50), cv=document.createElement('canvas'); cv.width=cv.height=S; const g=cv.getContext('2d');
  const buf=new Uint8Array(S*S*4); const saved=chars.map(c=>[c.root.visible,c.shadow.visible]); const pv=pedestal.visible; pedestal.visible=false; fx.spark.points.visible=fx.smoke.points.visible=false;
  chars.forEach(c=>{ chars.forEach(o=>{o.root.visible=false;o.shadow.visible=false;});
    c.root.visible=true; c.root.position.set(0,0,0); c.root.scale.setScalar(1); c.lean.rotation.set(0,0.35,0); c.flipG.rotation.x=0; c.scaleG.scale.set(1,1,1);
    c.uni.forEach(u=>{u.uLag.value.set(0,0);u.uTwist.value=0;});
    c.model.traverse(o=>{if(o.isMesh){o.material.transparent=false;o.material.opacity=1;}});
    const h=1.04,w=Math.max(c.size.x,c.size.z,0.5), d=Math.max(h/2/Math.tan(THREE.MathUtils.degToRad(14)),w*0.55/Math.tan(THREE.MathUtils.degToRad(14)))*1.05;
    cam.position.set(0,0.5+0.1,d); cam.lookAt(0,0.5,0);
    renderer.setRenderTarget(rt); renderer.setClearColor(0,0); renderer.clear(); renderer.render(scene,cam); renderer.setRenderTarget(null);
    renderer.readRenderTargetPixels(rt,0,0,S,S,buf);
    const id=g.createImageData(S,S); for(let y=0;y<S;y++) id.data.set(buf.subarray((S-1-y)*S*4,(S-y)*S*4),y*S*4);
    g.putImageData(id,0,0); c.thumb=cv.toDataURL('image/png'); });
  chars.forEach((c,i)=>{c.root.visible=saved[i][0];c.shadow.visible=saved[i][1];}); pedestal.visible=pv; fx.spark.points.visible=fx.smoke.points.visible=true; rt.dispose();
}

// ---------- boot ----------
let last=performance.now();
function frame(now){
  requestAnimationFrame(frame); if(state.frozen) return;
  const dt=Math.min(0.05,(now-last)/1000); last=now; update(dt); render();
  if(!window.DONE&&chars.length&&state.time>1.3) window.DONE=true;
}
function step(sec){ for(let t=0;t<sec-1e-6;t+=1/60) update(Math.min(1/60,sec-t)); render(); }
Object.assign(window,{
  __trigger:id=>{const c=chars.find(c=>c.cfg.id===id);return trigger(c);},
  __select:id=>{const i=chars.findIndex(c=>c.cfg.id===id); if(i>=0) select(i,true);},
  __view:v=>setView(v), __freeze:()=>{state.frozen=true;}, __step:step, __chars:()=>chars.map(c=>c.cfg.id),
  __setTime:t=>{state.time=t;}
});
async function boot(){
  resize();
  const cfgs=await loadManifest();
  await loadPluginMoves(cfgs.map(c=>c.id));
  const loaded=(await Promise.all(cfgs.map((c,i)=>loadChar(c,i)))).filter(Boolean);
  loaded.forEach(c=>chars.push(c)); chars.forEach((c,i)=>c.i=i);
  if(!chars.length){ $('loading').querySelector('span').textContent='No models found — run node build_assets.mjs'; return; }
  const si=chars.findIndex(c=>c.cfg.id===params.get('sel')); state.sel=Math.max(0,si);
  renderThumbs(); buildStrip();
  chars.forEach(c=>{c.target=new THREE.Vector3();});
  if(params.get('view')==='swarm') state.view='swarm';
  layout(); chars.forEach(c=>{c.base.copy(c.target);}); pedR.x=pedR.t; goCamera(true); updateUI();
  $('loading').classList.add('gone');
  if(params.has('freeze')){
    state.frozen=true; step(1.6);
    if(params.get('trigger')){ chars.forEach(c=>{ if(params.get('trigger')==='all'||c.cfg.id===params.get('trigger')) trigger(c); }); step(parseFloat(params.get('at')||'0.6')); }
    window.DONE=true;
  }
}
boot().catch(e=>{console.error(e);});
requestAnimationFrame(frame);
