import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {CSS2DRenderer,CSS2DObject} from 'three/addons/renderers/CSS2DRenderer.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import {TextGeometry} from 'three/addons/geometries/TextGeometry.js';
window.__3d=true;

/* ---------- shared helpers ---------- */
const V3=THREE.Vector3,UP=new V3(0,1,0),PI=Math.PI;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse=matchMedia('(pointer:coarse)').matches;
const GREEN=0x2fbf8f,CORAL=0xff6a4d,AMBER=0xffb347;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t),easeIn=t=>t*t;
const lerpAngle=(a,b,t)=>{const d=((b-a+PI)%(2*PI)+2*PI)%(2*PI)-PI;return a+d*t;};
const $=s=>document.querySelector(s);
const _w=new V3(),_d=new V3();
const isDark=()=>{const t=document.documentElement.dataset.theme;return t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);};
const mc={};
function M(c,o={}){const k=c+'|'+JSON.stringify(o);return mc[k]||(mc[k]=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.75,metalness:0},o)));}
function mesh(g,m,p,x=0,y=0,z=0){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;if(p)p.add(o);return o;}
const rbg=(w,h,d,r)=>new RoundedBoxGeometry(w,h,d,3,Math.max(0.001,Math.min(r,w/2-0.002,h/2-0.002,d/2-0.002)));
const box=(w,h,d,m,p,x,y,z,r)=>mesh(r?rbg(w,h,d,r):new THREE.BoxGeometry(w,h,d),m,p,x,y,z);
const cyl=(a,b,h,m,p,x,y,z,s=24)=>mesh(new THREE.CylinderGeometry(a,b,h,s),m,p,x,y,z);
const sph=(r,m,p,x,y,z)=>mesh(new THREE.SphereGeometry(r,24,16),m,p,x,y,z);
const cap=(r,l,m,p,x,y,z)=>mesh(new THREE.CapsuleGeometry(r,l,6,16),m,p,x,y,z);
const grp=(p,x=0,y=0,z=0)=>{const g=new THREE.Group();g.position.set(x,y,z);if(p)p.add(g);return g;};
function tag(html,cls='lbl'){const d=document.createElement('div');d.className=cls;d.innerHTML=html;const o=new CSS2DObject(d);return o;}
function clearGroup(g){for(const c of [...g.children]){c.traverse(o=>{if(o.isCSS2DObject&&o.element.parentNode)o.element.parentNode.removeChild(o.element);if(o.geometry)o.geometry.dispose();});g.remove(c);}}
function orient(m,a,b){_d.subVectors(b,a);const L=_d.length();m.position.copy(a).addScaledVector(_d,0.5);m.scale.set(1,Math.max(L,1e-4),1);if(L>1e-5)m.quaternion.setFromUnitVectors(UP,_d.multiplyScalar(1/L));}
function mixPose(a,b,t){const o={};for(const k in a)o[k]=a[k];for(const k in b)o[k]=lerp(a[k]??0,b[k],t);for(const k in a)if(!(k in b))o[k]=lerp(a[k],0,t);return o;}

const views=[];
/* One WebGL context for the whole page. Browsers cap live contexts (about 16), and past the cap the
   oldest view goes blank, so every view draws through this renderer into its own 2D canvas. */
const DPR=Math.min(window.devicePixelRatio||1,2);let GL=null,GLenv=null,GLw=0,GLh=0;
function sharedGL(){if(GL)return GL;GL=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});GL.setPixelRatio(1);GL.setClearColor(0x000000,0);
  GL.shadowMap.enabled=true;GL.shadowMap.type=THREE.PCFSoftShadowMap;GL.toneMapping=THREE.ACESFilmicToneMapping;GL.localClippingEnabled=true;return GL;}
function sharedEnv(){if(!GLenv){const pm=new THREE.PMREMGenerator(sharedGL());GLenv=pm.fromScene(new RoomEnvironment(),0.04).texture;pm.dispose();}return GLenv;}
function viewRenderer(o){
  const gl=sharedGL(),cvs=document.createElement('canvas'),ctx=cvs.getContext('2d'),exp=o.exposure||1;
  const fit=(W,H)=>{if(W>GLw||H>GLh){GLw=Math.max(GLw,W);GLh=Math.max(GLh,H);gl.setSize(GLw,GLh,false);}};
  const R={domElement:cvs,shadowMap:gl.shadowMap,w:1,h:1,vp:null,cc:[0x000000,0],
    get localClippingEnabled(){return gl.localClippingEnabled;},set localClippingEnabled(x){gl.localClippingEnabled=x;},
    setPixelRatio(){},setClearColor(c,a=1){R.cc=[c,a];},clear(){},setScissorTest(){},setScissor(){},
    setViewport(x,y,w,h){R.vp=(x<=0&&y<=0&&w>=R.w&&h>=R.h)?null:{x,y,w,h};},
    setSize(w,h){R.w=w;R.h=h;const W=Math.max(1,Math.round(w*DPR)),H=Math.max(1,Math.round(h*DPR));if(cvs.width!==W)cvs.width=W;if(cvs.height!==H)cvs.height=H;},
    render(scene,cam){const W=cvs.width,H=cvs.height,v=R.vp;gl.toneMappingExposure=exp;
      if(!v){fit(W,H);gl.setClearColor(0x000000,0);gl.setViewport(0,0,W,H);gl.setScissor(0,0,W,H);gl.setScissorTest(true);gl.render(scene,cam);ctx.clearRect(0,0,W,H);ctx.drawImage(gl.domElement,0,GLh-H,W,H,0,0,W,H);return;}
      const iw=Math.max(1,Math.round(v.w*DPR)),ih=Math.max(1,Math.round(v.h*DPR)),ix=Math.round(v.x*DPR),iy=Math.round(v.y*DPR);fit(iw,ih);
      gl.setClearColor(R.cc[0],R.cc[1]);gl.setViewport(0,0,iw,ih);gl.setScissor(0,0,iw,ih);gl.setScissorTest(true);gl.render(scene,cam);gl.setClearColor(0x000000,0);
      ctx.drawImage(gl.domElement,0,GLh-ih,iw,ih,ix,H-iy-ih,iw,ih);}};
  return R;
}
function makeView(host,o={}){
  const renderer=viewRenderer(o);
  host.appendChild(renderer.domElement);
  const envTex=o.env?sharedEnv():null;
  const camera=new THREE.PerspectiveCamera(o.fov||35,1,0.05,300);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;controls.enableZoom=false;controls.enablePan=false;
  if(coarse)renderer.domElement.style.touchAction='pan-y';
  const v={host,renderer,camera,controls,envTex,visible:false,layers:{},layer:null,renderCam:null};
  v.use=name=>{for(const k in v.layers)v.layers[k].labels.domElement.style.display=k===name?'':'none';v.layer=v.layers[name];v.layerName=name;};
  v.addLayer=name=>{const scene=new THREE.Scene();const labels=new CSS2DRenderer();labels.domElement.className='l2d';host.appendChild(labels.domElement);v.layers[name]={scene,labels};if(!v.layer)v.use(name);else labels.domElement.style.display='none';v.fit();return v.layers[name];};
  v.fit=()=>{const w=host.clientWidth||1,h=host.clientHeight||1;renderer.setSize(w,h,false);for(const k in v.layers)v.layers[k].labels.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();v.onResize&&v.onResize(w,h);};
  new ResizeObserver(()=>v.fit()).observe(host);
  new IntersectionObserver(es=>{v.visible=es[0].isIntersecting;v.onVisible&&v.onVisible(v.visible);},{rootMargin:'120px'}).observe(host);
  views.push(v);return v;
}
const _hid=[];
function renderLabels(L,cam){_hid.length=0;L.scene.traverse(o=>{if(o.isCSS2DObject&&o.visible){let p=o.parent;while(p){if(!p.visible){_hid.push(o);o.visible=false;break;}p=p.parent;}}});L.labels.render(L.scene,cam);for(const o of _hid)o.visible=true;}
let last=performance.now();
function loop(now){
  requestAnimationFrame(loop);
  const dt=Math.min((now-last)/1000,0.05)*(window.__ts||1);last=now;const t=now/1000;
  for(const v of views){
    if(!v.visible||!v.layer)continue;
    try{v.update&&v.update(dt,t);if(v.controls.enabled)v.controls.update();const cam=v.renderCam||v.camera;v.renderer.render(v.layer.scene,cam);renderLabels(v.layer,cam);v.post&&v.post();}
    catch(e){console.error(e);v.visible=false;}
  }
}

/* ---------- person rig ---------- */
function makePerson(o={}){
  const mS=new THREE.MeshStandardMaterial({color:o.shirt||0x7d93b8,roughness:.85});
  const mP=M(o.pants||0x4b5159,{roughness:.9}),mK=M(0xdcae8c,{roughness:.6}),mH=M(o.hair||0xdadada,{roughness:.95}),mF=M(0x3a3431,{roughness:.7});
  const r={sh:[],el:[],wr:[],hip:[],kn:[],an:[],mS};
  r.root=grp();r.tilt=grp(r.root);r.pelvis=grp(r.tilt,0,0.92,0);
  const hm=cap(0.115,0.12,mP,r.pelvis,0,0,0);hm.rotation.z=PI/2;
  r.spine=grp(r.pelvis,0,0.04,0);
  const tor=cap(0.15,0.3,mS,r.spine,0,0.27,0);tor.scale.set(1.08,1,0.72);
  r.neck=grp(r.spine,0,0.53,0);cyl(0.045,0.05,0.08,mK,r.neck,0,0.03,0);
  r.head=grp(r.neck,0,0.15,0);
  sph(0.105,mK,r.head,0,0,0).scale.set(0.95,1.1,1);
  const hair=mesh(new THREE.SphereGeometry(0.113,20,12,0,PI*2,0,PI*0.56),mH,r.head,0,0.012,-0.014);hair.rotation.x=-0.38;
  const gl=M(0x2b2b2b,{metalness:.5,roughness:.3});
  for(const s of[-1,1])mesh(new THREE.TorusGeometry(0.026,0.005,6,16),gl,r.head,0.04*s,0.015,0.1);
  for(const s of[-1,1]){
    const sh=grp(r.spine,0.2*s,0.46,0);cap(0.05,0.2,mS,sh,0,-0.14,0);
    const el=grp(sh,0,-0.29,0);cap(0.042,0.19,mK,el,0,-0.13,0);
    const wr=grp(el,0,-0.27,0);sph(0.045,mK,wr,0,-0.02,0);
    const hip=grp(r.pelvis,0.095*s,-0.02,0);cap(0.072,0.28,mP,hip,0,-0.2,0);
    const kn=grp(hip,0,-0.42,0);cap(0.058,0.3,mP,kn,0,-0.2,0);
    const an=grp(kn,0,-0.42,0);box(0.1,0.07,0.24,mF,an,0,-0.03,0.05,0.03);
    r.sh.push(sh);r.el.push(el);r.wr.push(wr);r.hip.push(hip);r.kn.push(kn);r.an.push(an);
  }
  r.gripR=grp(r.wr[0],0,-0.07,0.03);
  r.kp=[r.head,r.neck,r.sh[0],r.sh[1],r.el[0],r.el[1],r.wr[0],r.wr[1],r.hip[0],r.hip[1],r.kn[0],r.kn[1],r.an[0],r.an[1]];
  return r;
}
const BONES=[[0,1],[1,2],[1,3],[2,4],[4,6],[3,5],[5,7],[2,8],[3,9],[8,9],[8,10],[10,12],[9,11],[11,13]];
const PSTAND={tx:0,tz:0,ox:0,oy:0,oz:0,ground:1,py:0.92,pz:0,sp:0.06,spz:0,nk:0,lsx:0,lsz:0.07,lex:-0.12,rsx:0,rsz:-0.07,rex:-0.12,lhx:0,lhz:0,lkx:0,rhx:0,rhz:0,rkx:0};
const P=o=>Object.assign({},PSTAND,o);
function applyPerson(r,p){
  r.tilt.rotation.set(p.tx,0,p.tz);r.tilt.position.set(p.ox,p.oy,p.oz);
  const lh=(h,k)=>0.42*Math.cos(h)+0.42*Math.cos(h+k)+0.085;
  const gy=Math.max(lh(p.lhx,p.lkx),lh(p.rhx,p.rkx));
  r.pelvis.position.set(0,lerp(p.py,gy,p.ground),p.pz);
  r.spine.rotation.set(p.sp,0,p.spz);r.neck.rotation.x=p.nk;
  r.sh[1].rotation.set(p.lsx,0,p.lsz);r.el[1].rotation.x=p.lex;
  r.sh[0].rotation.set(p.rsx,0,p.rsz);r.el[0].rotation.x=p.rex;
  r.hip[1].rotation.set(p.lhx,0,p.lhz);r.kn[1].rotation.x=p.lkx;
  r.hip[0].rotation.set(p.rhx,0,p.rhz);r.kn[0].rotation.x=p.rkx;
  r.an[1].rotation.x=-(p.lhx+p.lkx)*p.ground;r.an[0].rotation.x=-(p.rhx+p.rkx)*p.ground;
}
function personWalk(ph){const s=Math.sin(ph),c=Math.cos(ph);return P({lhx:0.3*s,rhx:-0.3*s,lkx:0.5*Math.max(0,-c)+0.05,rkx:0.5*Math.max(0,c)+0.05,lsx:-0.22*s,rsx:0.22*s,sp:0.1});}
const SIT=P({ground:0,py:0.5,pz:-0.38,lhx:-1.5,rhx:-1.5,lkx:1.45,rkx:1.45,sp:-0.08,lsx:-0.35,rsx:-0.35,lex:-0.7,rex:-0.7,lsz:0.12,rsz:-0.12});
const SIT_BED=Object.assign({},SIT,{py:0.53,pz:-0.36});
const SIT_REACH=Object.assign({},SIT,{rsx:-1.2,rex:-0.3,rsz:-0.05,sp:0.05});
const SIT_DRINK=Object.assign({},SIT,{rsx:-0.6,rex:-2.05,rsz:-0.3});
const STUMBLE=P({ground:0,py:0.88,tx:0.32,sp:0.35,lsx:-1.3,rsx:-1.1,lsz:0.3,rsz:-0.3,lhx:-0.45,lkx:0.55,rhx:0.2,rkx:0.2});
const PRONE=P({ground:0,py:0.92,tx:1.47,oy:0.1,sp:0.05,nk:-0.35,lsx:-2.7,rsx:-2.4,lsz:0.35,rsz:-0.5,lex:-0.25,rex:-0.4,lhx:-0.1,rhx:0.12,lkx:0.35,rkx:0.15});
const SIDE0=P({ground:0,py:0.84,tz:-0.25,lhx:-0.3,lkx:0.5,rhx:-0.3,rkx:0.5,sp:0.15,lsz:0.6,rsz:-0.5});
const SIDE=P({ground:0,py:0.92,tz:-1.45,oy:0.12,lsz:1.6,lex:-0.3,rsx:-0.6,rsz:-0.2,rex:-0.8,lhx:-0.35,lkx:0.6,rhx:-0.1,rkx:0.2,sp:0.1,spz:0.15});
const SIT_MID=P({ground:0,py:0.75,pz:-0.2,lhx:-0.8,rhx:-0.8,lkx:0.8,rkx:0.8,sp:0.35,lsx:-0.5,rsx:-0.5});
const SIT_CHAIR=Object.assign({},SIT,{py:0.5,pz:-0.4});
const LOWER=P({ground:0,py:0.8,tz:0.25,ox:-0.05,sp:0.2,lhx:-0.5,rhx:-0.5,lkx:0.6,rkx:0.6});
const LIE_BED=P({ground:0,py:0.92,tz:1.5708,ox:-0.1,oy:0.56,lsz:0.12,rsz:-0.12,lkx:0.15,rkx:0.1});
const BEND=P({ground:1,pz:-0.12,sp:1.25,nk:0.3,lhx:-0.35,rhx:-0.35,lkx:0.45,rkx:0.45,lsx:-0.55,rsx:-0.55,lex:-0.2,rex:-0.2});

class Skel{
  constructor(parent){
    this.g=new THREE.Group();parent.add(this.g);
    this.mat=new THREE.MeshBasicMaterial({color:GREEN,depthTest:false,transparent:true,opacity:.95});
    this.jm=new THREE.MeshBasicMaterial({color:0xffffff,depthTest:false,transparent:true});
    const cg=new THREE.CylinderGeometry(0.02,0.02,1,8),sg=new THREE.SphereGeometry(0.036,12,8);
    this.bones=BONES.map(()=>{const m=new THREE.Mesh(cg,this.mat);m.renderOrder=20;this.g.add(m);return m;});
    this.joints=Array.from({length:14},()=>{const m=new THREE.Mesh(sg,this.jm);m.renderOrder=21;this.g.add(m);return m;});
    this.p=Array.from({length:14},()=>new V3());
  }
  update(r){r.root.updateMatrixWorld(true);r.kp.forEach((o,i)=>o.getWorldPosition(this.p[i]));this.joints.forEach((j,i)=>j.position.copy(this.p[i]));BONES.forEach(([a,b],i)=>orient(this.bones[i],this.p[a],this.p[b]));}
  color(c){this.mat.color.setHex(c);}
}
function staticSkel(pts,color,parent){
  const g=new THREE.Group();parent.add(g);
  const m=new THREE.MeshBasicMaterial({color}),j=new THREE.MeshBasicMaterial({color:0xffffff});
  BONES.forEach(([a,b])=>{const c=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,1,8),m);orient(c,pts[a],pts[b]);g.add(c);});
  pts.forEach(p=>{const s=new THREE.Mesh(new THREE.SphereGeometry(0.045,12,8),j);s.position.copy(p);g.add(s);});
  return g;
}

/* ---------- G1-class humanoid (stylized) ---------- */
function makeG1(env){
  const shell=new THREE.MeshStandardMaterial({color:0xe3e6e9,roughness:.3,metalness:.15,envMap:env});
  const joint=new THREE.MeshStandardMaterial({color:0x2c3238,roughness:.38,metalness:.7,envMap:env});
  const black=new THREE.MeshStandardMaterial({color:0x07090b,roughness:.12,metalness:.5,envMap:env});
  const glow=new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:1.6});
  const lensM=new THREE.MeshStandardMaterial({color:0x163447,emissive:0x2a7fb0,emissiveIntensity:.8,roughness:.1});
  const r={sh:[],el:[],wr:[],hip:[],kn:[],an:[],hand:[],dex:[],tools:{},mats:[shell,joint,black],glow};
  r.root=grp();r.pelvis=grp(r.root,0,0.735,0);
  box(0.26,0.12,0.15,joint,r.pelvis,0,-0.01,0,0.04);
  r.waist=grp(r.pelvis,0,0.06,0);cyl(0.075,0.085,0.07,joint,r.waist,0,0.02,0,28);
  r.chest=grp(r.waist,0,0.07,0);
  box(0.3,0.31,0.17,shell,r.chest,0,0.17,0.005,0.06);
  box(0.21,0.13,0.02,black,r.chest,0,0.2,0.089,0.01);
  r.light=box(0.12,0.012,0.01,glow,r.chest,0,0.245,0.1);
  box(0.24,0.22,0.08,joint,r.chest,0,0.16,-0.115,0.03);
  r.carry=grp(r.chest,0,0.07,0.28);
  r.neck=grp(r.chest,0,0.33,0);cyl(0.032,0.04,0.06,joint,r.neck,0,0.02,0);
  r.head=grp(r.neck,0,0.05,0);
  box(0.16,0.19,0.17,shell,r.head,0,0.1,0,0.07);
  box(0.135,0.085,0.03,black,r.head,0,0.105,0.075,0.015);
  for(const s of[-1,1]){
    const i=s<0?0:1;
    const sh=grp(r.chest,0.19*s,0.27,0);
    const sj=cyl(0.045,0.045,0.07,joint,sh,0.01*s,0,0);sj.rotation.z=PI/2;
    box(0.075,0.2,0.08,shell,sh,0.01*s,-0.12,0,0.03);
    const el=grp(sh,0.01*s,-0.23,0);
    const ej=cyl(0.035,0.035,0.07,joint,el,0,0,0);ej.rotation.z=PI/2;
    box(0.065,0.18,0.065,shell,el,0,-0.1,0,0.025);
    const wr=grp(el,0,-0.21,0);
    const mitt=box(0.055,0.08,0.035,joint,wr,0,-0.04,0,0.015);
    const dex=grp(wr);dex.visible=false;
    box(0.06,0.05,0.042,joint,dex,0,-0.03,0,0.015);
    for(const [fx,fz] of [[-0.018,0.014],[0.018,0.014],[0,-0.02]])cap(0.009,0.045,joint,dex,fx,-0.085,fz);
    r.sh[i]=sh;r.el[i]=el;r.wr[i]=wr;r.hand[i]=mitt;r.dex[i]=dex;
    const hip=grp(r.pelvis,0.1*s,-0.04,0);
    const hj=cyl(0.055,0.055,0.08,joint,hip,0,0,0);hj.rotation.z=PI/2;
    box(0.1,0.24,0.11,shell,hip,0,-0.15,0,0.04);
    const kn=grp(hip,0,-0.31,0);
    const kj=cyl(0.048,0.048,0.09,joint,kn,0,0,0);kj.rotation.z=PI/2;
    box(0.085,0.25,0.09,shell,kn,0,-0.15,-0.005,0.035);
    const an=grp(kn,0,-0.31,0);sph(0.03,joint,an,0,0,0);
    box(0.09,0.04,0.2,joint,an,0,-0.055,0.03,0.015);
    r.hip[i]=hip;r.kn[i]=kn;r.an[i]=an;
  }
  r.gripR=grp(r.wr[0],0,-0.1,0.03);
  const lid=grp(r.head,0,0.2,0);cyl(0.05,0.055,0.035,joint,lid,0,0,0,32);cyl(0.052,0.052,0.012,glow,lid,0,0,0,32);
  r.tools.lidar={anchor:lid,objs:[lid]};
  const lens=[];for(const s of[-1,1]){const l=cyl(0.014,0.014,0.012,lensM,r.head,0.032*s,0.12,0.092);l.rotation.x=PI/2;lens.push(l);}
  r.tools.depth={anchor:lens[1],objs:lens};
  const mic=grp(r.head,0,0.195,0.06);for(let i=0;i<4;i++)sph(0.007,black,mic,(i-1.5)*0.025,0,0);
  const spk=cyl(0.03,0.03,0.006,black,r.chest,0,0.11,0.088,24);spk.rotation.x=PI/2;
  r.tools.mic={anchor:mic,objs:[mic,spk]};
  r.tools.hands={anchor:r.wr[0],objs:r.dex};
  const orin=grp(r.chest,0,0.17,-0.17);box(0.2,0.15,0.04,joint,orin,0,0,0,0.01);
  for(let i=0;i<6;i++)box(0.006,0.13,0.03,M(0x8a949c,{metalness:.8,roughness:.3}),orin,-0.08+i*0.032,0,-0.03);
  box(0.05,0.008,0.01,glow,orin,0.06,0.06,0.022);orin.visible=false;
  r.tools.orin={anchor:orin,objs:[orin]};
  const wc=grp(r.el[0],0,-0.13,0.045);box(0.042,0.03,0.035,joint,wc,0,0,0,0.008);const wl=cyl(0.009,0.009,0.01,lensM,wc,0,0,0.021);wl.rotation.x=PI/2;wc.visible=false;
  r.tools.wrist={anchor:wc,objs:[wc]};
  r.root.traverse(o=>{if(o.isMesh){o.castShadow=true;}});
  return r;
}
const GSTAND={cr:0.1,lean:0,lsx:0,lsz:0.12,lex:-0.2,rsx:0,rsz:-0.12,rex:-0.2,nk:0,ny:0,swing:1};
const G=o=>Object.assign({},GSTAND,o);
const G1CROUCH=G({cr:0.85,lean:0.45,lsx:-1.0,rsx:-1.0,lex:-0.25,rex:-0.25,lsz:0.05,rsz:-0.05,nk:0.35,swing:0});
const G1CARRY=G({cr:0.15,lsx:-0.75,rsx:-0.75,lex:-0.95,rex:-0.95,lsz:0.2,rsz:-0.2,swing:0});
const G1REACH=G({cr:0.12,lean:0.12,rsx:-1.3,rex:-0.25,rsz:-0.05,swing:0});
const G1HOLD=G({rsx:-0.45,rex:-1.05,rsz:-0.08,swing:0});
const G1HAND=G({cr:0.15,lean:0.1,rsx:-1.15,rex:-0.35,swing:0});
const G1KNEEL=G({cr:0.75,lean:0.35,nk:0.45,rsx:-0.7,rex:-0.5,rsz:-0.1,swing:0});
function applyG1(r,p,ph,g){
  const s=Math.sin(ph),c=Math.cos(ph),cr=p.cr;
  const lh=-cr+0.34*s*g,rh=-cr-0.34*s*g,lk=2*cr+0.55*Math.max(0,-c)*g,rk=2*cr+0.55*Math.max(0,c)*g;
  r.hip[1].rotation.x=lh;r.kn[1].rotation.x=lk;r.an[1].rotation.x=-(lh+lk);
  r.hip[0].rotation.x=rh;r.kn[0].rotation.x=rk;r.an[0].rotation.x=-(rh+rk);
  const hg=(h,k)=>0.31*Math.cos(h)+0.31*Math.cos(h+k);
  r.pelvis.position.y=0.115+Math.max(hg(lh,lk),hg(rh,rk));
  r.waist.rotation.x=p.lean+cr*0.5;
  const sw=p.swing*g;
  r.sh[1].rotation.set(p.lsx-0.28*s*sw,0,p.lsz);r.el[1].rotation.x=p.lex;
  r.sh[0].rotation.set(p.rsx+0.28*s*sw,0,p.rsz);r.el[0].rotation.x=p.rex;
  r.neck.rotation.set(p.nk,p.ny,0);
}

/* ---------- quadruped (stylized) ---------- */
function makeQuad(env){
  const shell=new THREE.MeshStandardMaterial({color:0xd9dde1,roughness:.3,metalness:.2,envMap:env});
  const joint=new THREE.MeshStandardMaterial({color:0x262b31,roughness:.4,metalness:.7,envMap:env});
  const black=new THREE.MeshStandardMaterial({color:0x07090b,roughness:.12,metalness:.5,envMap:env});
  const glow=new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:1.6});
  const r={legs:[],tools:{},mats:[shell,joint,black],glow};
  r.root=grp();r.body=grp(r.root,0,0.365,0);
  box(0.26,0.13,0.56,shell,r.body,0,0,0,0.05);
  box(0.19,0.035,0.4,joint,r.body,0,0.075,-0.02,0.012);
  r.head=grp(r.body,0,0.02,0.3);
  box(0.2,0.11,0.12,shell,r.head,0,0,0.03,0.04);
  box(0.17,0.07,0.02,black,r.head,0,0.005,0.09,0.01);
  r.eyes=box(0.1,0.012,0.01,glow,r.head,0,0.012,0.101);
  [[0.13,0.22],[-0.13,0.22],[0.13,-0.22],[-0.13,-0.22]].forEach(([x,z])=>{
    const hip=grp(r.body,x,-0.02,z);const hm=cyl(0.045,0.045,0.06,joint,hip,x>0?0.025:-0.025,0,0);hm.rotation.z=PI/2;
    const thigh=grp(hip,x>0?0.05:-0.05,0,0);box(0.05,0.2,0.065,shell,thigh,0,-0.1,0,0.02);
    const knee=grp(thigh,0,-0.21,0);sph(0.026,joint,knee,0,0,0);cyl(0.017,0.012,0.21,joint,knee,0,-0.105,0,12);sph(0.024,black,knee,0,-0.21,0);
    r.legs.push({thigh,knee});
  });
  const ql=mesh(new THREE.SphereGeometry(0.042,20,12,0,PI*2,0,PI/2),black,r.head,0,-0.055,0.05);ql.rotation.x=PI;
  r.tools.qlidar={anchor:ql,objs:[ql]};
  const strips=[];for(const s of[-1,1])strips.push(box(0.008,0.018,0.34,glow,r.body,0.131*s,0.01,0));
  r.tools.qlight={anchor:strips[0],objs:strips};
  const arm=grp(r.body,0,0.095,-0.06);cyl(0.045,0.05,0.04,joint,arm,0,0.02,0);
  const a1=grp(arm,0,0.04,0);a1.rotation.x=-0.35;box(0.045,0.2,0.05,shell,a1,0,0.1,0,0.015);
  const a2=grp(a1,0,0.2,0);a2.rotation.x=1.7;const aj=cyl(0.028,0.028,0.06,joint,a2,0,0,0);aj.rotation.z=PI/2;box(0.04,0.2,0.04,shell,a2,0,0.1,0,0.012);
  const a3=grp(a2,0,0.2,0);a3.rotation.x=0.9;box(0.05,0.05,0.05,joint,a3,0,0.02,0,0.01);cap(0.008,0.04,joint,a3,0.016,0.07,0);cap(0.008,0.04,joint,a3,-0.016,0.07,0);
  arm.visible=false;r.tools.qarm={anchor:a3,objs:[arm]};r.arm={a1,a2,a3};
  return r;
}
const QSTAND={ground:1,by:0.365,th:0.7,ca:-1.4,hn:0};
const QLIE={ground:0,by:0.13,th:1.45,ca:-2.75,hn:0.12};
function applyQuad(r,p,ph,g,t,talk){
  const off=[0,PI,PI,0];let mh=0;
  r.legs.forEach((L,i)=>{const s=Math.sin(ph+off[i]),c=Math.cos(ph+off[i]);const th=p.th+0.32*s*g,ca=p.ca-0.55*Math.max(0,-c)*g;L.thigh.rotation.x=th;L.knee.rotation.x=ca;mh=Math.max(mh,0.21*Math.cos(th)+0.21*Math.cos(th+ca)+0.024);});
  r.body.position.y=lerp(p.by,mh+0.02,p.ground);
  r.head.rotation.x=p.hn+(talk?0.1*Math.sin(t*7):0);
  r.glow.emissiveIntensity=talk?1.2+0.8*Math.sin(t*9):1.6;
}

/* ---------- phone with live screen ---------- */
function makePhone(){
  const c=document.createElement('canvas');c.width=360;c.height=720;
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const g=new THREE.Group();
  box(0.62,1.22,0.07,M(0x1a1f24,{roughness:.3,metalness:.5}),g,0,0,0,0.08);
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(0.56,1.12),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));scr.position.z=0.037;g.add(scr);
  let st=null;
  const rr=(x,X,Y,W,H,R)=>{x.beginPath();if(x.roundRect)x.roundRect(X,Y,W,H,R);else x.rect(X,Y,W,H);};
  const draw=s=>{st=s||st;if(!st)return;const x=c.getContext('2d');const W=c.width,H=c.height;
    x.fillStyle='#0d1216';x.fillRect(0,0,W,H);
    x.fillStyle='#e8eef0';x.font='600 22px Manrope, system-ui, sans-serif';x.textAlign='left';x.fillText(st.time||'',26,44);x.textAlign='right';x.fillText('Care app',W-26,44);x.textAlign='left';
    x.fillStyle='#18212a';rr(x,18,78,W-36,430,28);x.fill();
    x.fillStyle=st.c;rr(x,18,78,W-36,16,8);x.fill();
    x.beginPath();x.arc(54,142,16,0,7);x.fill();
    x.fillStyle='#ffffff';x.font='800 34px Manrope, system-ui, sans-serif';
    const words=st.t.split(' ');let line='',y=208;for(const w of words){const tl=line?line+' '+w:w;if(x.measureText(tl).width>W-80){x.fillText(line,38,y);y+=40;line=w;}else line=tl;}x.fillText(line,38,y);
    x.fillStyle='#b8c6cc';x.font='500 24px Manrope, system-ui, sans-serif';y+=48;for(const l of st.l){x.fillText(l,38,y);y+=36;}
    if(st.b){let bx=38;for(const b of st.b){x.font='800 22px Manrope, system-ui, sans-serif';const bw=x.measureText(b).width+40;x.fillStyle=st.c;rr(x,bx,440,bw,48,24);x.fill();x.fillStyle='#0d1216';x.fillText(b,bx+20,472);bx+=bw+12;}}
    x.fillStyle='#55636b';x.font='500 18px Manrope, system-ui, sans-serif';x.fillText(st.foot||'Event only. Video stays home.',26,H-40);
    tex.needsUpdate=true;};
  return {g,draw};
}

function makeLaptop(env){
  const g=new THREE.Group();
  const al=new THREE.MeshStandardMaterial({color:0xb9c1c8,roughness:.35,metalness:.7,envMap:env});
  box(1.0,0.035,0.66,al,g,0,0.0175,0,0.02);
  box(0.86,0.004,0.34,M(0x1b2127,{roughness:.6}),g,0,0.037,-0.07,0.01);
  box(0.3,0.003,0.15,M(0x9aa3ab,{roughness:.4,metalness:.5}),g,0,0.037,0.2,0.01);
  const lid=grp(g,0,0.035,-0.32);lid.rotation.x=-0.26;
  box(1.0,0.64,0.02,al,lid,0,0.32,-0.012,0.02);
  const c=document.createElement('canvas');c.width=1024;c.height=640;
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(0.94,0.588),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));scr.position.set(0,0.32,0.0005);lid.add(scr);
  const rr=(x,X,Y,W,H,R)=>{x.beginPath();if(x.roundRect)x.roundRect(X,Y,W,H,R);else x.rect(X,Y,W,H);};
  let st={fall:false,url:'localhost'};
  const draw=s=>{Object.assign(st,s||{});const x=c.getContext('2d'),W=c.width,H=c.height,F='Manrope, system-ui, sans-serif';
    x.fillStyle='#f3f6f5';x.fillRect(0,0,W,H);
    x.fillStyle='#dfe5e8';x.fillRect(0,0,W,64);
    ['#ff6a4d','#f2b544','#2fbf8f'].forEach((col,i)=>{x.fillStyle=col;x.beginPath();x.arc(30+i*28,32,9,0,7);x.fill();});
    x.fillStyle='#ffffff';rr(x,130,14,W-160,36,18);x.fill();
    x.fillStyle='#46545c';x.font='600 22px '+F;x.textAlign='left';x.fillText(st.url,152,40);
    x.fillStyle='#101418';x.font='800 40px '+F;x.fillText('Fall alerts',40,124);
    x.fillStyle='#6a7880';x.font='500 22px '+F;x.fillText('Living room · UR5e camera',40,158);
    x.fillStyle=st.fall?'#ff3b30':'#e3f6ee';rr(x,40,186,W-80,216,24);x.fill();
    x.fillStyle=st.fall?'#ffffff':'#1f9e74';x.font='800 64px '+F;x.fillText(st.fall?'FALL DETECTED':'All clear',72,270);
    x.font='600 26px '+F;x.fillStyle=st.fall?'#ffe3de':'#3c6f5e';x.fillText(st.fall?'Track #52 · rapid descent, down 1.6 s':'Following person #52',72,316);
    if(st.fall){x.fillStyle='#ffffff';rr(x,72,336,220,48,24);x.fill();x.fillStyle='#ff3b30';x.font='800 24px '+F;x.fillText('Acknowledge',104,368);}
    x.fillStyle='#6a7880';x.font='600 20px '+F;x.fillText('RECENT',40,446);
    const rows=[['16:30:44','FALL #52','rapid descent'],['16:31:00','RECOVERED #52','upright again']];
    rows.forEach((r,i)=>{const y=482+i*46;x.fillStyle='#ffffff';rr(x,40,y-30,W-80,40,10);x.fill();x.fillStyle='#46545c';x.font='600 20px '+F;x.fillText(r[0],56,y-3);x.fillStyle=r[1].startsWith('FALL')?'#ff3b30':'#1f9e74';x.font='800 20px '+F;x.fillText(r[1],170,y-3);x.fillStyle='#6a7880';x.font='500 20px '+F;x.fillText(r[2],360,y-3);});
    tex.needsUpdate=true;};
  return {g,draw};
}

/* ================= HERO ================= */
const TOOLS=[
 {k:'lidar',n:'3D LiDAR',tag:'Stock on G1',d:'Maps the home and keeps the costmap fresh, so the robot plans around boxes and furniture.',bot:'g1',off:[-0.62,0.2]},
 {k:'depth',n:'Depth camera',tag:'Stock on G1',d:'Finds the floor plane and objects in 3D. I have used depth this way with an Intel RealSense.',bot:'g1',off:[-0.62,0.02]},
 {k:'mic',n:'4-mic array + 5 W speaker',tag:'Stock on G1',d:'Hears a request across the room. Wake word and speech to text run on the robot.',bot:'g1',off:[-0.62,0.32]},
 {k:'hands',n:'Dex3-1 hands',tag:'EDU option',add:1,d:'Three fingers, 7 DOF, force control. This is what holds a cup without crushing it.',bot:'g1',off:[-0.6,-0.12]},
 {k:'orin',n:'Orin compute module',tag:'EDU option',add:1,d:'Runs pose, speech and policies on the robot, so video never has to leave the home.',bot:'g1',off:[-0.62,0.1]},
 {k:'wrist',n:'Wrist camera',tag:'My add-on',add:1,d:'A close view for grasping. I would mount it, calibrate it and feed it to the pick policy.',bot:'g1',off:[-0.6,-0.05]},
 {k:'qlidar',n:'Quadruped LiDAR',tag:'Stock',d:'A wide view for following someone and meeting them before they reach a door.',bot:'q',off:[0.55,0.25]},
 {k:'qlight',n:'Voice + lights',tag:'Stock voice',d:'A calm voice and a soft light, for redirecting someone at night.',bot:'q',off:[0.55,0.32]},
 {k:'qarm',n:'Robot arm',tag:'Add-on',add:1,d:'I run an arm on my own quadruped. It can pick light things off the floor.',bot:'q',off:[0.5,0.4]}
];
function initHero(){
  const host=$('#heroCv');
  const v=makeView(host,{env:true,fov:28,exposure:1.0});
  const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa39f,0.4));
  const key=new THREE.DirectionalLight(0xffffff,1.7);key.position.set(3,6,4);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:0.5,far:20});key.shadow.bias=-0.0003;key.shadow.normalBias=0.02;sc.add(key);
  const rim=new THREE.DirectionalLight(0xbfefff,1.1);rim.position.set(-4,3,-4);sc.add(rim);
  const sh=mesh(new THREE.PlaneGeometry(20,20),new THREE.ShadowMaterial({opacity:.2}),sc);sh.rotation.x=-PI/2;sh.castShadow=false;
  const disc=cyl(2.1,2.15,0.06,M(isDark()?0x26313a:0xdfe7e3,{roughness:.55,metalness:.1}),sc,0.25,0.03,0.15,72);disc.castShadow=false;
  const ring=mesh(new THREE.TorusGeometry(2.13,0.012,8,128),M(GREEN,{emissive:GREEN,emissiveIntensity:1.2}),sc,0.25,0.06,0.15);ring.rotation.x=PI/2;
  const g1=makeG1(v.envTex);g1.root.position.set(-0.3,0.06,0);g1.root.scale.setScalar(0.92);sc.add(g1.root);
  const q=makeQuad(v.envTex);q.root.position.set(0.85,0.06,0.3);q.root.rotation.y=-1.0;sc.add(q.root);
  const t1=tag('G1 humanoid · stylized model','lbl sm');t1.position.set(-0.3,0.09,0.55);sc.add(t1);
  const t2=tag('Quadruped · stylized','lbl sm');t2.position.set(0.95,0.09,0.85);sc.add(t2);
  const tgt=new V3(0.3,0.66,0.2);
  v.controls.target.copy(tgt);v.controls.minPolarAngle=0.9;v.controls.maxPolarAngle=1.5;
  v.controls.autoRotate=!reduce;v.controls.autoRotateSpeed=0.55;
  let idle=null;v.controls.addEventListener('start',()=>{v.controls.autoRotate=false;clearTimeout(idle);});
  v.controls.addEventListener('end',()=>{clearTimeout(idle);if(!reduce)idle=setTimeout(()=>v.controls.autoRotate=true,7000);});
  v.onResize=(w,h)=>{const k=Math.max(1,1.25/v.camera.aspect);const dir=new V3(0.95,0.5,4.0).multiplyScalar(k);v.camera.position.copy(tgt).add(dir);v.controls.update();if(w>=760)v.camera.setViewOffset(w,h,-w*0.19,0,w,h);else v.camera.clearViewOffset();};
  v.fit();
  // tool label, leader line, scan ring
  const lead=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(),new V3()]),new THREE.LineBasicMaterial({color:GREEN,depthTest:false,transparent:true}));lead.renderOrder=30;lead.frustumCulled=false;lead.visible=false;sc.add(lead);
  const dot=new THREE.Mesh(new THREE.SphereGeometry(0.02,12,8),new THREE.MeshBasicMaterial({color:GREEN,depthTest:false}));dot.renderOrder=31;dot.visible=false;sc.add(dot);
  const tl=tag('','lbl tool');tl.visible=false;sc.add(tl);
  const scan=new THREE.Mesh(new THREE.RingGeometry(0.1,0.12,64),new THREE.MeshBasicMaterial({color:GREEN,transparent:true,side:THREE.DoubleSide,depthWrite:false}));scan.rotation.x=-PI/2;scan.visible=false;sc.add(scan);
  const on={};let active=null;
  const toolsEl=$('#tools'),info=$('#toolInfo');
  toolsEl.innerHTML=TOOLS.map(T=>`<button class="chip" type="button" data-k="${T.k}" aria-pressed="false">${T.n}${T.add?' <span class="p">+</span>':''}</button>`).join('');
  const bot=T=>T.bot==='g1'?g1:q;
  function apply(){
    TOOLS.forEach(T=>{const b=toolsEl.querySelector(`[data-k="${T.k}"]`);b.setAttribute('aria-pressed',(T.add?!!on[T.k]:active===T.k)?'true':'false');});
    g1.dex.forEach(d=>d.visible=!!on.hands);g1.hand.forEach(h=>h.visible=!on.hands);
    g1.tools.orin.objs[0].visible=!!on.orin;g1.tools.wrist.objs[0].visible=!!on.wrist;q.tools.qarm.objs[0].visible=!!on.qarm;
    const T=TOOLS.find(x=>x.k===active);
    lead.visible=dot.visible=tl.visible=!!T;
    if(T){tl.element.textContent=T.n;info.innerHTML=`<em>${T.tag}</em><b>${T.n}</b>${T.d}`;}
    else info.innerHTML='<b>Tools on the robot</b>Stock sensors, EDU options and the add-ons I would fit for home care. Drag the robots to turn them.';
  }
  toolsEl.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;const T=TOOLS.find(x=>x.k===b.dataset.k);
    if(T.add){if(on[T.k]&&active===T.k){on[T.k]=false;active=null;}else{on[T.k]=true;active=T.k;}}else active=active===T.k?null:T.k;apply();});
  apply();
  const cr=new V3(),cu=new V3(),lp=new V3();
  v.update=(dt,t)=>{
    let pose=G({ny:reduce?0:0.35*Math.sin(t*0.45),nk:reduce?0:0.04*Math.sin(t*0.7)});
    if(!reduce){const ph=t%10;if(ph<2.8){const w=Math.sin(ph/2.8*PI);pose=mixPose(pose,G({rsx:-0.2,rsz:-2.55,rex:-0.6+0.35*Math.sin(t*10),ny:0.25}),w);}}
    applyG1(g1,pose,0,0);g1.glow.emissiveIntensity=1.2+0.5*Math.sin(t*2);
    applyQuad(q,QSTAND,0,0,t,0);q.head.rotation.y=reduce?0:0.35*Math.sin(t*0.6+1);
    if(on.qarm&&!reduce){q.arm.a1.rotation.x=-0.35+0.25*Math.sin(t*0.8);q.arm.a2.rotation.x=1.7+0.3*Math.sin(t*0.8+1);}
    const T=TOOLS.find(x=>x.k===active);
    if(T){const a=bot(T).tools[T.k].anchor;a.getWorldPosition(_w);dot.position.copy(_w);
      cr.setFromMatrixColumn(v.camera.matrixWorld,0);cu.setFromMatrixColumn(v.camera.matrixWorld,1);
      lp.copy(_w).addScaledVector(cr,T.off[0]).addScaledVector(cu,T.off[1]);tl.position.copy(lp);
      const pa=lead.geometry.attributes.position;pa.setXYZ(0,_w.x,_w.y,_w.z);pa.setXYZ(1,lp.x,lp.y,lp.z);pa.needsUpdate=true;
      scan.visible=(T.k==='lidar'||T.k==='qlidar')&&!reduce;
      if(scan.visible){const p=(t*0.6)%1;scan.position.set(_w.x,T.k==='lidar'?_w.y:0.08,_w.z);scan.scale.setScalar(1+p*14);scan.material.opacity=0.7*(1-p);}
    }else scan.visible=false;
  };
}

/* ================= SCENARIOS ================= */
const SCN={
 fall:{t:'Detect a fall',q:'How would you detect a fall with cameras?',
  a:'A pose model turns each camera frame into 17 body keypoints. A small temporal model watches 2 seconds of them and calls a fall when the head drops fast and stays low. Video never leaves the home; only the event does. The G1 walks over, checks in by voice, and the caregiver gets a push alert.',
  steps:['Pose model turns each frame into 17 keypoints','Head drops fast and stays low for 2 s: fall','Only the event leaves the room, never video','G1 plans 3D waypoints with A* and walks over','Voice check-in: it asks before it acts','Caregiver phone gets the alert'],
  stack:[['Sense','Corner camera, RGB + IR; G1 depth camera'],['Models','YOLO person detector, RTMPose (17 keypoints), ST-GCN on 2 s windows'],['Edge','ONNX to TensorRT FP16 on Jetson Orin, 15 fps'],['Robot','Nav2: A* global plan, MPPI local control, G1 walking policy'],['App','Event API, then FCM and APNs push'],['Built on','Real-time vision on Vuzix glasses at 90 FPS; MRI model stress-tested on unseen scanners']],
  weeks:6,proc:[['Wk 2 to 3','Collect public fall clips and render synthetic falls with 3D characters in every light.'],['Wk 4 to 5','Pose to keypoints, train the temporal classifier, test recall per lighting condition.'],['Wk 6 to 7','Run on Jetson with TensorRT, send events to the platform and the app, test in a practice room.']]},
 prevent:{t:'Prevent falls',q:'How would you prevent falls, not just detect them?',
  a:'Most falls start small: a box in the walkway, a dark hallway, a slower step. The G1 finds clutter with its depth camera, plans around it and moves it to a safe zone. Path lights come on at night, and walking speed from the cameras is tracked weekly, so the care team sees risk rising before a fall. Click the floor to drop more boxes.',
  steps:['Depth scan finds objects on the floor','Costmap marks them; A* plans 3D waypoints','Pick with a policy trained from VR teleop demos','Carry to the safe zone and place','Walkway clear; path lights on at night','Walking speed trend goes to the care team'],
  stack:[['Sense','Head depth camera + 3D LiDAR'],['Models','YOLO-World or Grounding DINO for open-vocabulary objects, SAM 2 masks, depth to 3D boxes'],['Plan','Nav2 costmap with 0.3 m inflation, A* plus MPPI'],['Skill','ACT policy (LeRobot) from 100 to 200 VR teleop demos, force limits'],['Platform','Gait speed from pose tracks, weekly trend'],['Built on','MindHome VR teleop, where teleop data trained a robot task']],
  weeks:8,proc:[['Wk 10 to 11','Open-vocabulary detector for floor objects, 3D boxes from depth.'],['Wk 12 to 13','Record pick-and-place demos with VR teleoperation.'],['Wk 14 to 15','Train the pick policy; costmap and waypoints in Nav2.'],['Wk 16 to 17','Test in a mock home with real clutter; add gait trends.']]},
 wander:{t:'Wandering guard',q:"Someone with Alzheimer's heads for the front door at night. What does the robot do?",
  a:'The robot never blocks or holds anyone. A bed radar and a door sensor show she is up, and the tracker predicts where she is heading. The hall camera turns on the lights and redirects her with a calm, familiar line, and the G1 walks back with her. The caregiver gets a quiet note, and an urgent alert only if the door opens.',
  steps:['Bed radar: she is up at 2 AM','Tracker predicts her path: exit zone in 6 s','Camera speaker redirects her; lights on','G1 walks over. It never blocks her','Walks back to bed with her','Quiet note to the caregiver, no alarm'],
  stack:[['Sense','mmWave bed radar, door contact sensor, hall camera (keypoints only)'],['Models','ByteTrack plus a Kalman filter, predicting 5 s ahead'],['Rules','Exit and stove zones and night hours, set with care staff'],['Robot','Camera speaker and lights; G1 escort on Nav2'],['App','Info note or urgent alert'],['Built on','z/R Map LoRaWAN sensors into Azure; Marco voice pipeline']],
  weeks:5,proc:[['Wk 8','Door and bed sensors into the event API.'],['Wk 9 to 10','Tracking and path prediction; zone rules with care staff.'],['Wk 11 to 12','Quadruped intercept, and redirect lines written with families.']]},
 water:{t:'Glass of water',q:'How would the G1 bring someone a glass of water?',
  a:'She asks out loud. Speech to text turns it into words, and the LLM turns the words into a plan of tool calls. Each tool is a tested skill: walk, pick, carry, hand over. The LLM plans; it never drives the motors.',
  steps:['She asks out loud: speech to text','LLM turns words into 4 tool calls','Walk to the kitchen on A* waypoints','Grasp: cup pose plus a learned policy','Carry level; let go only when she grips','Hydration logged for the family'],
  stack:[['Speech','Silero VAD and faster-whisper on the robot; Piper TTS'],['Planner','LLM with tool calling: local Qwen2.5 on vLLM, or a cloud model'],['Vision','FoundationPose 6D cup pose from the wrist camera'],['Skill','ACT or diffusion policy from teleop demos; Dex3 force control'],['Safety','Speed and force limits near people; release on grip'],['Built on','Marco (speech to text, LLM, TTS); vLLM serving; MindHome teleop']],
  weeks:10,proc:[['Wk 14 to 16','Teleop demos for grasp, carry and hand-over.'],['Wk 17 to 19','Train the policy; wire LLM tool calls to tested skills.'],['Wk 20 to 21','Hand-over safety: wait for grip force, slow near people.'],['Wk 22 to 23','Test with staff before any resident.']]},
 companion:{t:'Companion',q:'How would a robot companion talk with an older adult?',
  a:'Short, warm, one idea at a time. It hears its name, checks its confidence, looks things up in her memory, calendar and med log, and hands anything medical to a person. Pick what she says and watch it answer.',
  steps:['Hears her: wake word or its name','Speech to text, with a confidence check','LLM picks a tool: memory, calendar, med log','Answers short and warm, in a slow voice','Anything medical goes to a person, right away'],
  stack:[['Listen','openWakeWord, 4-mic array, faster-whisper'],['Think','LLM with memory tools: calendar, med log, family'],['Guard','No medical advice; escalate to a person'],['Speak','Piper TTS, slower rate, short sentences'],['Store','Mood trends and summaries, not raw audio'],['Built on','Marco: confirm or repeat under 60% confidence']],
  weeks:5,proc:[['Wk 5 to 6','Wake word, speech to text and text to speech on the robot.'],['Wk 7 to 8','LLM with memory tools and guardrails; voice tuned with care staff.'],['Wk 9','Test with staff, then a small resident group with consent.']]}
};
const ORDER=['fall','prevent','wander','water','companion'];
const LINES={
 maria:{c:'Where is Maria?',p:'Where is Maria?',conf:0.92,tools:['memory.get("Maria") -> daughter','calendar.next("Maria") -> 6:00 PM'],r:'Maria is at work. She is coming tonight at 6. Want me to call her at lunch?'},
 pills:{c:'Did I take my pills?',p:'Did I take my pills today?',conf:0.9,tools:['med_log.today() -> taken 9:02 AM'],r:'Yes. You took them at 9:02 this morning. The next ones are at 9 tonight, and I will remind you.'},
 home:{c:'I want to go home.',p:'I want to go home.',conf:0.88,tools:['mood.log("unsettled")','memory.get("home") -> garden, roses'],r:'You miss home. Tell me about your garden. Were the roses red or yellow?'},
 dizzy:{c:'I feel dizzy.',p:'I feel dizzy.',conf:0.94,alert:1,tools:['guardrail: medical','notify_caregiver(priority="high")'],r:'Please stay seated. I am letting Maria and the nurse know right now.'},
 mumble:{c:'(mumbles)',p:'I want some... wa...',conf:0.48,r:'Sorry, did you say you want water?',f:{p:'Yes.',tools:['plan: bring_water()'],r:'Okay. I will bring you a glass.'}}
};
const PH={
 idle:{c:'#2fbf8f',t:'All calm',l:['3 sensors online','G1 docked, 86%','Hall camera online'],time:'2:12 PM'},
 night:{c:'#2fbf8f',t:'All calm',l:['Night mode','Bed radar: in bed'],time:'2:03 AM'},
 fall:{c:'#ff6a4d',t:'Fall detected',l:['Living room, 2:14 PM','Robert says: hip hurts','G1 is staying with him'],b:['Call','Skeleton'],time:'2:14 PM'},
 prevent:{c:'#2fbf8f',t:'Walkway cleared',l:['Boxes moved to safe zone','Path lights on at night','Walking speed: trending down'],b:['Trend'],time:'4:30 PM',foot:'Sample data for the demo.'},
 wander:{c:'#ffb347',t:'Night walk',l:['2:04 AM, hallway','Redirected to bed','Door stayed closed'],b:['Log'],time:'2:07 AM'},
 water:{c:'#2fbf8f',t:'Hydration',l:['2:20 PM, 1 glass','Asked by voice','Delivered by G1'],b:['Today'],time:'2:20 PM'},
 dizzy:{c:'#ff6a4d',t:'Robert feels dizzy',l:['Living room, 3:05 PM','Seated, G1 is with him','Nurse notified'],b:['Call','Talk'],time:'3:05 PM'}
};
const ARCH={
 fall:{n:[['cam',0,'Room camera','RGB + IR, 15 fps','cam'],['depth',0,'G1 depth camera','floor plane, 3D','cam'],['det',1,'Person detector','YOLO, TensorRT','chip'],['pose',1,'Pose model','RTMPose, 17 keypoints','brain'],['cls',2,'Fall classifier','ST-GCN, 2 s window','brain'],['rule',2,'Confirm rule','head under 0.5 m for 2 s','rules'],['nav',3,'Walk over','Nav2 + A* waypoints','robot'],['talk',3,'Voice check-in','Whisper + Piper TTS','voice'],['api',4,'Event API','event only, never video','cloud'],['app',5,'Caregiver app','push alert + call','phone']],
  e:[['cam','det'],['det','pose'],['pose','cls'],['cls','rule'],['rule','api'],['rule','nav'],['depth','nav'],['nav','talk'],['talk','api'],['api','app']]},
 prevent:{n:[['depth',0,'Depth camera','RGB-D in the head','cam'],['lidar',0,'3D LiDAR','maps the home','radar'],['hall',0,'Hall camera','keypoints for gait','cam'],['ovd',1,'Object finder','YOLO-World: box, bag, shoe','brain'],['seg',1,'3D boxes','SAM 2 masks + depth','chip'],['cost',2,'Costmap','0.3 m inflation','rules'],['astar',2,'Path planner','A* global, MPPI local','path'],['pick',3,'Pick and place','ACT policy from VR demos','hand'],['trend',4,'Gait trends','walking speed per week','cloud'],['app',5,'Care team view','risk rising: PT check','phone']],
  e:[['depth','ovd'],['ovd','seg'],['seg','cost'],['lidar','cost'],['cost','astar'],['astar','pick'],['pick','trend'],['hall','trend'],['trend','app']]},
 wander:{n:[['radar',0,'Bed radar','mmWave, no camera','radar'],['door',0,'Door sensor','IoT contact','door'],['hall',0,'Hall camera','keypoints only','cam'],['track',1,'Tracker','ByteTrack + Kalman','chip'],['zone',2,'Zone rules','exit, stove, night hours','rules'],['icpt',2,'Redirect policy','voice first, robot second','path'],['quad',3,'Camera speaker + G1','lights, voice, walks with her','robot'],['api',4,'Event API','info or urgent','cloud'],['app',5,'Caregiver app','quiet note, or alert','phone']],
  e:[['radar','track'],['hall','track'],['track','zone'],['zone','icpt'],['icpt','quad'],['door','api'],['quad','api'],['zone','api'],['api','app']]},
 water:{n:[['mic',0,'Mic array','4 mics, VAD','mic'],['wcam',0,'Wrist camera','close-up for grasp','cam'],['stt',1,'Speech to text','faster-whisper on device','brain'],['p6',1,'Cup pose','FoundationPose 6D','chip'],['llm',2,'LLM planner','tool calls, never motors','brain'],['nav',3,'navigate_to','Nav2 + A*','robot'],['hand',3,'pick, hand_over','ACT policy, force limits','hand'],['log',4,'Hydration log','cups per day','cloud'],['app',5,'Family app','daily summary','phone']],
  e:[['mic','stt'],['stt','llm'],['llm','nav'],['llm','hand'],['wcam','p6'],['p6','hand'],['hand','log'],['log','app']]},
 companion:{n:[['mic',0,'Mic array','far-field, 4 mics','mic'],['wake',0,'Wake word','openWakeWord','voice'],['stt',1,'Speech to text','under 0.6: ask again','brain'],['llm',2,'LLM + memory','calendar, med log, family','brain'],['guard',2,'Guardrails','medical: a person','rules'],['tts',3,'Voice','Piper TTS, slow, warm','voice'],['body',3,'Body language','head tilt, chest light','robot'],['log',4,'Mood log','trends, not transcripts','cloud'],['app',5,'Family app','alerts + weekly summary','phone']],
  e:[['mic','wake'],['wake','stt'],['stt','llm'],['llm','guard'],['guard','tts'],['guard','body'],['guard','log'],['log','app']]}
};
const ROAD=[
 {k:'base',n:'Foundation',ph:[[1,1,'Home digital twin'],[2,2,'G1 SDK + ROS 2'],[3,3,'Event API']]},
 {k:'fall',n:'Detect a fall',ph:[[2,3,'Real + synthetic data'],[4,5,'Train, test per light'],[6,7,'Jetson + alerts']]},
 {k:'app',n:'Caregiver app',ph:[[4,4,'Design with staff'],[5,6,'Build'],[7,7,'Test']]},
 {k:'companion',n:'Companion',ph:[[5,6,'Speech on device'],[7,8,'LLM + guardrails'],[9,9,'Staff test']]},
 {k:'wander',n:'Wandering guard',ph:[[8,8,'Sensors'],[9,10,'Tracking + zones'],[11,12,'Voice redirect + G1']]},
 {k:'prevent',n:'Prevent falls',ph:[[10,11,'Object finder'],[12,13,'VR teleop demos'],[14,15,'Pick policy + Nav2'],[16,17,'Mock home test']]},
 {k:'water',n:'Glass of water',ph:[[14,16,'Teleop demos'],[17,19,'Policy + LLM tools'],[20,21,'Hand-over safety'],[22,23,'Staff test']]},
 {k:'pilot',n:'Home pilot',ph:[[20,20,'Safety review'],[21,24,'Pilot with consent']]}
];
const PHC=[0xa8e3cf,0x2fbf8f,0x0b7a58];

function icon(kind){
  const g=new THREE.Group();const dk=M(0x1d242b,{roughness:.4,metalness:.3}),gl=M(GREEN,{emissive:GREEN,emissiveIntensity:.8}),wh=M(0xf2f4f5,{roughness:.4});
  if(kind==='cam'){box(.34,.2,.22,dk,g,0,.12,0,.04);const l=cyl(.07,.07,.08,gl,g,0,.12,.14);l.rotation.x=PI/2;}
  else if(kind==='mic'){cap(.06,.16,dk,g,0,.18,0);cyl(.12,.12,.02,gl,g,0,.02,0,32);}
  else if(kind==='radar'){cyl(.16,.16,.06,wh,g,0,.04,0,32);sph(.06,gl,g,0,.09,0);}
  else if(kind==='door'){box(.24,.38,.04,M(0x8a6a4a),g,0,.19,0);box(.06,.1,.05,gl,g,.15,.26,0);}
  else if(kind==='chip'){box(.42,.06,.42,dk,g,0,.04,0,.02);box(.2,.03,.2,gl,g,0,.085,0);}
  else if(kind==='brain'){mesh(new THREE.IcosahedronGeometry(.17,1),M(GREEN,{flatShading:true,emissive:GREEN,emissiveIntensity:.35}),g,0,.2,0);}
  else if(kind==='rules'){for(let i=0;i<3;i++)box(.36,.04,.24,i===1?gl:wh,g,0,.04+i*.07,0,.01);}
  else if(kind==='path'){[[-.14,.1],[0,-.08],[.14,.08]].forEach(([x,z])=>{cyl(.006,.006,.2,dk,g,x,.1,z);sph(.035,gl,g,x,.21,z);});}
  else if(kind==='robot'){cap(.08,.16,wh,g,0,.17,0);sph(.07,wh,g,0,.38,0);box(.08,.025,.02,gl,g,0,.39,.065);}
  else if(kind==='quad'){box(.16,.08,.3,wh,g,0,.17,0,.03);for(const[x,z]of[[.06,.1],[-.06,.1],[.06,-.1],[-.06,-.1]])cyl(.015,.015,.13,dk,g,x,.065,z,8);box(.08,.012,.01,gl,g,0,.19,.155);}
  else if(kind==='voice'){for(let i=0;i<3;i++){const t=mesh(new THREE.TorusGeometry(.06+i*.05,.012,8,24,PI*0.8),i===0?gl:wh,g,0,.18,0);t.rotation.z=-PI*0.4;}}
  else if(kind==='cloud'){sph(.12,wh,g,0,.16,0);sph(.09,wh,g,.13,.11,0);sph(.09,wh,g,-.13,.11,0);}
  else if(kind==='phone'){box(.2,.36,.03,dk,g,0,.2,0,.03);box(.17,.3,.005,gl,g,0,.2,.018);}
  else if(kind==='hand'){box(.12,.1,.07,wh,g,0,.08,0,.02);for(const x of[-.035,0,.035])cap(.017,.07,wh,g,x,.19,0);}
  return g;
}

function initSim(){
  const host=$('#simCv'),stage=$('#simStage');
  const v=makeView(host,{env:true,fov:30});
  const SL=v.addLayer('sim'),AL=v.addLayer('arch'),TL=v.addLayer('time');
  const sc=SL.scene,env=v.envTex;
  const hemi=new THREE.HemisphereLight(0xffffff,0xb3a58e,1.5);sc.add(hemi);
  const sun=new THREE.DirectionalLight(0xfff6ea,2.3);sun.position.set(7,13,9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-12,right:12,top:10,bottom:-10,near:1,far:40});sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.03;sc.add(sun);
  const moon=new THREE.DirectionalLight(0x9db4ff,0);moon.position.set(-5,9,6);sc.add(moon);

  /* house */
  const wood=M(0xdcc9ab,{roughness:.8}),carpet=M(0xd3cde0,{roughness:.95}),tileM=M(0xe6e9e5,{roughness:.5}),wallM=M(0xf4f0ea,{roughness:.9}),partM=M(0xe9e2d7,{roughness:.9});
  box(14.4,0.22,10.4,M(0xcbc2b4,{roughness:.9}),sc,0,-0.13,0,0.05);
  box(14,0.04,10,wood,sc,0,-0.02,0);
  box(4.4,0.012,3.8,carpet,sc,-4.8,0.0,-3.1);box(4.8,0.012,3.4,tileM,sc,4.6,0.0,-3.3);
  box(14.3,2.5,0.15,wallM,sc,0,1.25,-5.075);
  box(0.15,2.5,6.4,wallM,sc,-7.075,1.25,-1.8);box(0.15,2.5,2.2,wallM,sc,-7.075,1.25,3.9);box(0.15,0.4,1.4,wallM,sc,-7.075,2.3,2.1);
  box(0.06,2.08,1.36,M(0x8a6a4a,{roughness:.6}),sc,-7.02,1.04,2.1);sph(0.035,M(0xd4b36a,{metalness:.8,roughness:.3}),sc,-6.97,1.0,2.6);
  const doorS=box(0.05,0.1,0.06,M(0xffffff),sc,-6.98,2.15,1.5);
  box(0.9,0.012,0.6,M(0x7a6f62),sc,-6.4,0.0,2.1);
  box(1.6,1.0,0.04,new THREE.MeshStandardMaterial({color:0xbfe2f2,emissive:0x9fd4ee,emissiveIntensity:.35}),sc,1.9,1.6,-4.99);
  box(2.4,1.05,0.12,partM,sc,-5.8,0.525,-1.2);box(0.9,1.05,0.12,partM,sc,-3.05,0.525,-1.2);box(0.12,1.05,3.8,partM,sc,-2.6,0.525,-3.1);
  // bed + nightstand + lamp
  box(1.6,0.32,2.1,M(0x9a7b5c),sc,-5.3,0.16,-3.75,0.03);box(1.5,0.18,2.0,M(0xffffff,{roughness:.9}),sc,-5.3,0.41,-3.7,0.06);
  box(1.54,0.06,1.3,M(0x7fa8c9,{roughness:.9}),sc,-5.3,0.52,-3.25,0.03);box(1.0,0.12,0.4,M(0xf6f6f6),sc,-5.3,0.55,-4.45,0.05);box(1.7,1.0,0.1,M(0x8a6a4a),sc,-5.3,0.5,-4.85,0.03);
  box(0.5,0.55,0.45,M(0x9a7b5c),sc,-4.1,0.275,-4.5,0.03);cyl(0.012,0.012,0.35,M(0x333333),sc,-4.1,0.72,-4.5);
  const shadeM=new THREE.MeshStandardMaterial({color:0xfff1c9,emissive:0xffd98a,emissiveIntensity:.2,side:THREE.DoubleSide});
  mesh(new THREE.ConeGeometry(0.2,0.24,20,1,true),shadeM,sc,-4.1,0.96,-4.5);
  const lampL=new THREE.PointLight(0xffc77a,0,7,2);lampL.position.set(-4.1,1.0,-4.4);sc.add(lampL);
  const radar=cyl(0.09,0.09,0.04,M(0xffffff),sc,-5.3,1.75,-4.97,24);radar.rotation.x=PI/2;
  // kitchen
  box(3.4,0.88,0.65,M(0xeceae6),sc,4.3,0.44,-4.675,0.02);box(3.5,0.05,0.7,M(0x3d4650,{roughness:.35}),sc,4.3,0.905,-4.675);
  box(0.6,0.03,0.4,M(0x9aa3aa,{metalness:.6,roughness:.3}),sc,5.4,0.92,-4.65);
  box(0.62,0.012,0.5,M(0x15191d,{roughness:.2}),sc,4.4,0.935,-4.67);
  for(const[x,z]of[[4.25,-4.55],[4.55,-4.55],[4.25,-4.8],[4.55,-4.8]]){const rg=mesh(new THREE.TorusGeometry(0.07,0.008,6,24),M(0x5a6168),sc,x,0.943,z);rg.rotation.x=PI/2;}
  box(3.4,0.7,0.35,M(0xe3ded6),sc,4.3,1.95,-4.82,0.02);
  box(0.85,1.9,0.75,M(0xd5dade,{metalness:.3,roughness:.35}),sc,6.55,0.95,-4.6,0.04);
  // living
  const sofa=M(0x6d8a7e,{roughness:.9});
  box(1.0,0.3,2.6,sofa,sc,6.1,0.15,1.9,0.05);box(0.92,0.16,1.24,M(0x7b998c,{roughness:.95}),sc,6.05,0.38,1.28,0.06);box(0.92,0.16,1.24,M(0x7b998c,{roughness:.95}),sc,6.05,0.38,2.52,0.06);
  box(0.24,0.6,2.6,sofa,sc,6.55,0.6,1.9,0.08);box(1.0,0.55,0.2,sofa,sc,6.1,0.4,0.6,0.06);box(1.0,0.55,0.2,sofa,sc,6.1,0.4,3.2,0.06);
  cyl(1.7,1.7,0.012,M(0xc9d8cf,{roughness:1}),sc,4.4,0.006,2.0,48);
  box(0.7,0.05,1.4,M(0x9a7b5c),sc,4.25,0.42,2.1,0.02);for(const[x,z]of[[3.95,1.45],[4.55,1.45],[3.95,2.75],[4.55,2.75]])cyl(0.025,0.025,0.4,M(0x333333),sc,x,0.2,z,8);
  // plants
  for(const[x,z]of[[-6.4,4.4],[6.5,-0.7]]){cyl(0.22,0.17,0.4,M(0xb0745a),sc,x,0.2,z);const lf=sph(0.42,M(0x4f8f5f,{roughness:.9}),sc,x,0.75,z);lf.scale.set(1,1.2,1);}
  // shelf + safe zone
  box(1.6,1.0,0.5,M(0xc8ab88),sc,-1.1,0.5,-4.75,0.02);box(1.5,0.04,0.45,M(0xb39370),sc,-1.1,0.55,-4.73);
  const zoneM=M(GREEN,{emissive:GREEN,emissiveIntensity:.6});
  box(1.6,0.012,0.04,zoneM,sc,-1.1,0.01,-4.45);box(1.6,0.012,0.04,zoneM,sc,-1.1,0.01,-3.75);box(0.04,0.012,0.7,zoneM,sc,-1.9,0.01,-4.1);box(0.04,0.012,0.7,zoneM,sc,-0.3,0.01,-4.1);
  // docks
  for(const[x,z]of[[0.6,-4.05]]){cyl(0.45,0.45,0.02,M(0x2a3138),sc,x,0.01,z,40);const dr=mesh(new THREE.TorusGeometry(0.42,0.012,6,48),zoneM,sc,x,0.022,z);dr.rotation.x=PI/2;}
  // cameras + cones
  const camDefs=[{p:new V3(-6.88,2.35,4.4),t:new V3(-3.6,0,0.6)},{p:new V3(1.3,2.35,-4.88),t:new V3(3.0,0,0.6)}];
  const cones=[],camRigs=[];
  camDefs.forEach(c=>{const g=grp(sc);g.position.copy(c.p);g.lookAt(c.t);const vc=makeVisionCam(env);vc.root.scale.setScalar(0.85);g.add(vc.root);camRigs.push(vc);
    const len=c.p.distanceTo(c.t);const cg=new THREE.ConeGeometry(len*0.48,len,32,1,true);cg.translate(0,-len/2,0);
    const cm=new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.07,side:THREE.DoubleSide,depthWrite:false});
    const cone=new THREE.Mesh(cg,cm);cone.position.copy(c.p);cone.quaternion.setFromUnitVectors(new V3(0,-1,0),c.t.clone().sub(c.p).normalize());sc.add(cone);cones.push(cone);});
  // path lights
  const pathM=new THREE.MeshStandardMaterial({color:0xf6fff9,emissive:0xbfffe6,emissiveIntensity:0});
  const plPts=[[-4.1,-0.8],[-4.3,0.2],[-3.4,0.9],[-2.2,1.0],[-1.0,0.6],[0.2,0.1],[1.4,-0.6],[2.4,-1.6],[3.2,-2.6]];
  plPts.forEach(([x,z])=>cyl(0.06,0.06,0.02,pathM,sc,x,0.012,z,16));
  const hallL=new THREE.PointLight(0xffe3b0,0,9,2);hallL.position.set(-4.8,2.2,1.2);sc.add(hallL);
  // geofence zones
  const zones=grp(sc);zones.visible=false;
  const zf=new THREE.MeshBasicMaterial({color:CORAL,transparent:true,opacity:.18,depthWrite:false});
  const ez=box(1.35,0.012,2.0,zf,zones,-6.27,0.015,2.1);ez.castShadow=false;
  const sz=box(1.0,0.012,0.8,zf,zones,4.4,0.015,-3.9);sz.castShadow=false;
  const ezl=tag('Exit zone','lbl c');ezl.position.set(-6.2,0.35,2.1);zones.add(ezl);
  const szl=tag('Stove zone','lbl c');szl.position.set(4.4,0.35,-3.85);zones.add(szl);
  const predict=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:CORAL,transparent:true,opacity:.85,depthWrite:false}));predict.visible=false;sc.add(predict);
  // hub + phone + data lines
  const hub=new V3(8.5,0,-1.6);
  cyl(0.75,0.85,0.14,M(0x1b2228),sc,hub.x,0.07,hub.z,40);cyl(0.3,0.3,2.6,M(0x1b2228,{roughness:.4,metalness:.3}),sc,hub.x,1.4,hub.z,32);
  const hubM=new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:.8});
  [0.8,1.6,2.4].forEach(y=>{const t=mesh(new THREE.TorusGeometry(0.4,0.04,10,40),hubM,sc,hub.x,y,hub.z);t.rotation.x=PI/2;});
  const hubTop=new V3(hub.x,2.95,hub.z);sph(0.28,hubM,sc,hubTop.x,hubTop.y,hubTop.z);
  const phone=makePhone();phone.g.position.set(8.7,1.25,1.2);phone.g.scale.setScalar(1.25);sc.add(phone.g);
  cyl(0.25,0.3,0.06,M(0x1b2228),sc,8.7,0.03,1.2,24);cyl(0.03,0.03,0.5,M(0x1b2228),sc,8.7,0.3,1.2,8);
  const srcs=[camDefs[0].p,camDefs[1].p,new V3(-5.3,1.75,-4.95),new V3(-6.98,2.15,1.5)];
  const curves=srcs.map(a=>{const c=a.clone().add(hubTop).multiplyScalar(.5);c.y+=2.6;return new THREE.QuadraticBezierCurve3(a.clone(),c,hubTop.clone());});
  const lineM=new THREE.LineBasicMaterial({color:GREEN,transparent:true,opacity:.35});
  const dotM=new THREE.MeshBasicMaterial({color:GREEN});
  const packets=curves.map((cv,i)=>{sc.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(cv.getPoints(48)),lineM));const d=new THREE.Mesh(new THREE.SphereGeometry(0.06,12,10),dotM);d.userData.o=i*0.23;sc.add(d);return d;});
  const evt=new THREE.Mesh(new THREE.SphereGeometry(0.13,16,12),new THREE.MeshBasicMaterial({color:CORAL}));evt.visible=false;sc.add(evt);
  let evtC=null,evtT=0,hubFlashT=0,hubFlashC=GREEN;
  // static labels
  const L=(txt,p,cls='lbl sm dev')=>{const o=tag(txt,cls);o.position.copy(p);sc.add(o);return o;};
  L('Camera · keypoints only',new V3(-6.6,2.75,4.4));L('Camera · keypoints only',new V3(1.3,2.75,-4.75));L('Bed radar · no camera here',new V3(-5.3,2.15,-4.8));L('Door sensor',new V3(-6.9,2.55,1.5));L('Safe zone',new V3(-1.1,0.3,-3.6),'lbl sm g dev');L('Care platform',new V3(hub.x,3.55,hub.z),'lbl g');L('Caregiver app',new V3(8.7,2.25,1.2),'lbl sm');

  /* agents */
  class Agent{
    constructor(rig,apply,stride){this.rig=rig;this.applyFn=apply;this.stride=stride;this.pos=new V3();this.head=0;this.th=0;this.nav=null;this.follow=null;this.ph=0;this.gait=0;this.cur={};this.tw=null;this.talk=0;sc.add(rig.root);}
    place(x,z,h,pose){this.pos.set(x,0,z);this.head=this.th=h;this.nav=null;this.follow=null;this.tw=null;this.cur=Object.assign({},pose);this.gait=0;this.talk=0;}
    toPose(p,d=0.6,e=ease){this.tw={a:Object.assign({},this.cur),b:p,t:0,d,e};}
    walk(pts,speed){const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));const len=cum[cum.length-1];this.nav={pts,cum,len,s:0,speed,done:len<0.02};this.follow=null;}
    face(x,z){this.th=Math.atan2(x-this.pos.x,z-this.pos.z);}
    update(dt,t){
      let moving=false;const n=this.nav;
      if(n&&!n.done){n.s=Math.min(n.len,n.s+n.speed*dt);let i=1;while(i<n.cum.length-1&&n.cum[i]<n.s)i++;const a=n.pts[i-1],b=n.pts[i];const k=clamp((n.s-n.cum[i-1])/((n.cum[i]-n.cum[i-1])||1),0,1);const x=lerp(a.x,b.x,k),z=lerp(a.z,b.z,k);const dd=Math.hypot(x-this.pos.x,z-this.pos.z);if(dd>1e-4)this.th=Math.atan2(x-this.pos.x,z-this.pos.z);this.pos.set(x,0,z);this.ph+=dd*this.stride;moving=true;if(n.s>=n.len)n.done=true;}
      else if(this.follow){const f=this.follow,tp=f.target.pos;_d.copy(f.off).applyAxisAngle(UP,f.target.head);const gx=tp.x+_d.x,gz=tp.z+_d.z;const dx=gx-this.pos.x,dz=gz-this.pos.z,d=Math.hypot(dx,dz);if(d>0.06){const st=Math.min(d,f.speed*dt);this.pos.x+=dx/d*st;this.pos.z+=dz/d*st;this.ph+=st*this.stride;moving=d>0.12;this.th=Math.atan2(dx,dz);}}
      this.head=lerpAngle(this.head,this.th,1-Math.exp(-dt*7));
      this.gait+=((moving?1:0)-this.gait)*(1-Math.exp(-dt*8));
      if(this.tw){this.tw.t+=dt;const k=this.tw.e(clamp(this.tw.t/this.tw.d,0,1));this.cur=mixPose(this.tw.a,this.tw.b,k);if(this.tw.t>=this.tw.d){this.cur=Object.assign({},this.tw.b);this.tw=null;}}
      this.applyFn(this.rig,this.cur,reduce?0:this.ph,this.gait,t,this);
      this.rig.root.position.copy(this.pos);this.rig.root.rotation.y=this.head;
    }
  }
  const person=new Agent(makePerson(),(r,p,ph,g)=>applyPerson(r,g>0.01?mixPose(p,personWalk(ph),g):p),5.7);
  const g1r=makeG1(env);g1r.root.scale.setScalar(0.92);g1r.dex.forEach(d=>d.visible=true);g1r.hand.forEach(h=>h.visible=false);g1r.tools.orin.objs[0].visible=true;g1r.tools.wrist.objs[0].visible=true;
  const g1=new Agent(g1r,(r,p,ph,g,t,a)=>{applyG1(r,p,ph,g);r.glow.emissiveIntensity=a.talk?1.2+0.8*Math.sin(t*9):1.5;},7.8);
  const skel=new Skel(sc);let skelOn=false;
  const bubble=(agent,obj,y,bot)=>{const b=tag('',bot?'bub bot':'bub');b.position.set(0,y,0);b.visible=false;obj.add(b);agent.bub=b;};
  bubble(person,person.rig.head,0.5,false);bubble(g1,g1.rig.head,0.62,true);
  const nt=(agent,obj,txt,y)=>{const o=tag(txt,'lbl sm');o.position.set(0,y,0);obj.add(o);};
  nt(person,person.rig.head,'Robert',0.26);nt(g1,g1.rig.head,'G1 · tap me',0.36);
  const camSpk={talk:0};{const b=tag('','bub bot');b.position.copy(camDefs[0].p).add(new V3(0.9,0.5,-0.4));b.visible=false;sc.add(b);camSpk.bub=b;}
  const say=(a,txt)=>{a.bub.element.textContent=txt;a.bub.visible=true;a.talk=1;};
  const hush=a=>{a.bub.visible=false;a.talk=0;};
  // movable objects
  const movables=[];
  const cup=grp(sc);mesh(new THREE.CylinderGeometry(0.042,0.036,0.12,20,1,true),new THREE.MeshStandardMaterial({color:0xdff3ff,transparent:true,opacity:.45,roughness:.05,side:THREE.DoubleSide}),cup);cyl(0.036,0.032,0.07,new THREE.MeshStandardMaterial({color:0x5fb7e8,transparent:true,opacity:.75,roughness:.1}),cup,0,-0.02,0,20);movables.push(cup);
  const boxMat=M(0xc8a06a,{roughness:.85}),tapeM=M(0xa57f4c);
  let boxes=[];
  function addBox(x,z){const b=grp(sc,x,0.15,z);box(0.42,0.3,0.4,boxMat,b,0,0,0,0.02);box(0.43,0.005,0.08,tapeM,b,0,0.151,0);
    const bb=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.5,0.38,0.48)),new THREE.LineBasicMaterial({color:GREEN}));bb.visible=false;b.add(bb);
    const id='box_'+(boxes.length+1);const bl=tag(`${id} · ${(0.86+((boxes.length*7)%10)/100).toFixed(2)}`,'lbl sm g');bl.position.set(0,0.36,0);bl.visible=false;b.add(bl);
    b.userData={id,bb,bl,state:'floor'};boxes.push(b);movables.push(b);}
  function attach(o,anchor,d=0.4){o.userData.hold={anchor,from:o.position.clone(),t:0,d};o.userData.mv=null;}
  function moveTo(o,to,d=0.4){o.userData.hold=null;o.userData.mv={from:o.position.clone(),to:to.clone(),t:0,d};}
  // scan cone on G1 head
  const scan=grp(g1.rig.head,0,0.1,0.08);scan.visible=false;
  {const cg=new THREE.ConeGeometry(0.9,2.2,24,1,true);cg.translate(0,-1.1,0);const cm=new THREE.Mesh(cg,new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.12,side:THREE.DoubleSide,depthWrite:false}));cm.rotation.x=-PI/2-0.55;scan.add(cm);}
  // gait chart
  const gait=grp(sc,8.4,0,3.6);gait.visible=false;const gbars=[];
  [1.0,0.99,0.97,0.97,0.95,0.93,0.92,0.9].forEach((h,i)=>{const b=box(0.16,1,0.16,M(i<5?GREEN:AMBER,{emissive:i<5?GREEN:AMBER,emissiveIntensity:.25}),gait,(i-3.5)*0.22,0,0,0.03);b.userData.h=h*1.3;gbars.push(b);});
  const gl=tag('Walking speed, 8 weeks · sample','lbl sm');gl.position.set(0,1.75,0);gait.add(gl);

  /* planning */
  const GR={x0:-7,z0:-5,cs:0.2,nx:70,nz:50};
  const RECTS=[[-6.15,-4.95,-4.45,-2.65],[-4.38,-4.75,-3.82,-4.25],[-7,-1.27,-4.6,-1.13],[-3.5,-1.27,-2.6,-1.13],[-2.67,-5,-2.53,-1.13],[2.55,-5,6.05,-4.33],[6.1,-5,7,-4.2],[5.6,0.6,6.7,3.2],[3.9,1.4,4.6,2.8],[-1.9,-5,-0.3,-4.5],[-6.7,4.1,-6.1,4.7],[6.2,-1.0,6.8,-0.4]];
  function grid(infl=0.3){const rects=RECTS.concat(boxes.filter(b=>b.userData.state!=='held').map(b=>[b.position.x-0.21,b.position.z-0.2,b.position.x+0.21,b.position.z+0.2]));
    const g=new Uint8Array(GR.nx*GR.nz);
    for(let j=0;j<GR.nz;j++)for(let i=0;i<GR.nx;i++){const x=GR.x0+(i+.5)*GR.cs,z=GR.z0+(j+.5)*GR.cs;let b=(x<-6.85||x>6.85||z<-4.85||z>4.85)?2:0;
      if(!b)for(const r of rects){if(x>r[0]-infl&&x<r[2]+infl&&z>r[1]-infl&&z<r[3]+infl){if(x>r[0]&&x<r[2]&&z>r[1]&&z<r[3]){b=2;break;}b=1;}}g[j*GR.nx+i]=b;}return g;}
  const cellOf=(x,z)=>[clamp(Math.floor((x-GR.x0)/GR.cs),0,GR.nx-1),clamp(Math.floor((z-GR.z0)/GR.cs),0,GR.nz-1)];
  function los(g,a,b){const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(d/0.08);for(let k=1;k<n;k++){const[i,j]=cellOf(lerp(a.x,b.x,k/n),lerp(a.z,b.z,k/n));if(g[j*GR.nx+i])return false;}return true;}
  function astar(g,s,e){
    const free=(i,j)=>i>=0&&j>=0&&i<GR.nx&&j<GR.nz&&g[j*GR.nx+i]===0;
    const snap=([i,j])=>{if(free(i,j))return[i,j];for(let r=1;r<14;r++)for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){if(Math.max(Math.abs(di),Math.abs(dj))!==r)continue;if(free(i+di,j+dj))return[i+di,j+dj];}return[i,j];};
    const[si,sj]=snap(cellOf(s.x,s.z)),[gi,gj]=snap(cellOf(e.x,e.z));
    const N=GR.nx*GR.nz,gs=new Float32Array(N).fill(1e9),came=new Int32Array(N).fill(-1),closed=new Uint8Array(N);
    const heap=[];const push=(f,id)=>{heap.push([f,id]);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}};
    const pop=()=>{const top=heap[0],lastE=heap.pop();if(heap.length){heap[0]=lastE;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m;}}return top[1];};
    const h=(i,j)=>{const dx=Math.abs(i-gi),dz=Math.abs(j-gj);return(dx+dz)+(1.4142-2)*Math.min(dx,dz);};
    const sid=sj*GR.nx+si,gid=gj*GR.nx+gi;gs[sid]=0;push(h(si,sj),sid);
    const NB=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.4142],[1,-1,1.4142],[-1,1,1.4142],[-1,-1,1.4142]];
    while(heap.length){const cur=pop();if(cur===gid)break;if(closed[cur])continue;closed[cur]=1;const ci=cur%GR.nx,cj=(cur/GR.nx)|0;
      for(const[di,dj,c]of NB){const ni=ci+di,nj=cj+dj;if(!free(ni,nj))continue;if(di&&dj&&(!free(ci+di,cj)||!free(ci,cj+dj)))continue;const nid=nj*GR.nx+ni,ng=gs[cur]+c;if(ng<gs[nid]){gs[nid]=ng;came[nid]=cur;push(ng+h(ni,nj),nid);}}}
    if(gid!==sid&&came[gid]===-1)return null;
    const cells=[];for(let c=gid;c!==-1;c=came[c]){cells.push(c);if(c===sid)break;}cells.reverse();
    return cells.map(c=>({x:GR.x0+((c%GR.nx)+.5)*GR.cs,z:GR.z0+(((c/GR.nx)|0)+.5)*GR.cs}));
  }
  function plan(from,to){const g=grid();let pts=astar(g,from,to);if(!pts)pts=[];pts=[{x:from.x,z:from.z}].concat(pts,[{x:to.x,z:to.z}]);
    const out=[pts[0]];let i=0;while(i<pts.length-1){let j=pts.length-1;while(j>i+1&&!los(g,pts[i],pts[j]))j--;out.push(pts[j]);i=j;}
    return out.filter((p,k)=>k===0||Math.hypot(p.x-out[k-1].x,p.z-out[k-1].z)>0.05);}
  const pathLen=pts=>pts.reduce((s,p,i)=>i?s+Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z):0,0);
  // path drawing
  const pathG=grp(sc);let pathAnim=null;
  const pathMat=new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:.7});
  function clearPath(){clearGroup(pathG);pathAnim=null;}
  function drawPath(pts,color){clearPath();if(pts.length<2)return;
    const cp=new THREE.CurvePath();for(let i=1;i<pts.length;i++)cp.add(new THREE.LineCurve3(new V3(pts[i-1].x,0.05,pts[i-1].z),new V3(pts[i].x,0.05,pts[i].z)));
    const mat=color?new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.7}):pathMat;
    const tube=new THREE.Mesh(new THREE.TubeGeometry(cp,Math.max(16,pts.length*30),0.032,8,false),mat);pathG.add(tube);
    const marks=[];
    pts.forEach((p,i)=>{if(!i)return;const m=grp(pathG,p.x,0,p.z);const rg=mesh(new THREE.TorusGeometry(0.15,0.016,8,32),mat,m,0,0.03,0);rg.rotation.x=PI/2;cyl(0.008,0.008,0.55,mat,m,0,0.3,0,6);sph(0.045,mat,m,0,0.58,0);
      const last=i===pts.length-1;const lb=tag(`${last?'Goal':'W'+i} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`,'lbl sm g');lb.position.set(0,0.76,0);m.add(lb);m.visible=false;marks.push(m);});
    pathAnim={tube,marks,t:0,n:tube.geometry.index.count};tube.geometry.setDrawRange(0,0);}
  // costmap
  const cmC=document.createElement('canvas');cmC.width=700;cmC.height=500;const cmT=new THREE.CanvasTexture(cmC);cmT.magFilter=THREE.NearestFilter;cmT.colorSpace=THREE.SRGBColorSpace;
  const costPlane=new THREE.Mesh(new THREE.PlaneGeometry(14,10),new THREE.MeshBasicMaterial({map:cmT,transparent:true,depthWrite:false}));costPlane.rotation.x=-PI/2;costPlane.position.y=0.014;costPlane.visible=false;sc.add(costPlane);
  function refreshCost(){const g=grid();const x=cmC.getContext('2d');x.clearRect(0,0,700,500);
    for(let j=0;j<GR.nz;j++)for(let i=0;i<GR.nx;i++){const b=g[j*GR.nx+i];if(!b)continue;x.fillStyle=b===2?'rgba(255,106,77,.55)':'rgba(255,179,71,.28)';x.fillRect(i*10,j*10,10,10);}
    x.strokeStyle='rgba(16,20,24,.07)';x.lineWidth=1;for(let i=0;i<=70;i++){x.beginPath();x.moveTo(i*10+.5,0);x.lineTo(i*10+.5,500);x.stroke();}for(let j=0;j<=50;j++){x.beginPath();x.moveTo(0,j*10+.5);x.lineTo(700,j*10+.5);x.stroke();}
    cmT.needsUpdate=true;}

  const titleG=grp(sc,-1.6,3.3,-5.05),stepG=grp(sc,-1.6,2.8,-4.95);titleG.rotation.y=stepG.rotation.y=0.38;
  function title3d(k){clearGroup(titleG);titleG.add(text3d(`${ORDER.indexOf(k)+1}  ${SCN[k].t.toUpperCase()}`,{size:0.5,depth:0.12}));}
  function stepText3d(n){clearGroup(stepG);if(!n)return;const S=SCN[cur];stepG.add(text3d(`${n}/${S.steps.length}  ${S.steps[n-1]}`,{size:0.2,depth:0.04,color:cur==='wander'?0xffffff:0x15212b,side:GREEN}));}
  /* state + UI */
  const capEl=$('#cap'),cardEl=$('#card'),playBtn=$('#play'),tabsEl=$('#tabs');
  let cur='fall',mode='sim',beats=[],bi=0,bt=0,running=false,nightT=0,nightK=0,lightsT=0,lightsK=0,consoleLines=[],radarT=0,gaitT=0,step=0,autoPlayed=false;
  tabsEl.innerHTML=ORDER.map((k,i)=>`<button class="tab" role="tab" type="button" data-k="${k}" aria-selected="${k===cur}"><i>${i+1}</i>${SCN[k].t}</button>`).join('');
  function log(k,txt,w){consoleLines.push([k,txt,w]);if(consoleLines.length>10)consoleLines.shift();const c=cardEl.querySelector('.console');if(c)c.innerHTML=consoleLines.map(([k,t,w])=>`<div${w?' class="w"':''}><span class="k">${k}</span> ${t.replace(/</g,'&lt;')}</div>`).join('');}
  function setStep(n){step=n;stepText3d(n);const S=SCN[cur];cardEl.querySelectorAll('.steps li').forEach((li,i)=>{li.classList.toggle('done',i<n-1);li.classList.toggle('now',i===n-1);});
    capEl.innerHTML=n?`<span>${n}/${S.steps.length}</span>${S.steps[n-1]}`:(cur==='prevent'?'<span>Try it</span>Click the floor to drop boxes, then press Play.':cur==='companion'?'<span>Try it</span>Pick what Robert says, or press Play.':'<span>Ready</span>Press Play. Drag to orbit the home.');}
  function renderCard(){const S=SCN[cur];
    let body='';
    if(mode==='sim'){
      if(cur==='companion')body+=`<div class="say" role="group" aria-label="What Robert says">${Object.entries(LINES).map(([k,l])=>`<button class="chip" type="button" data-line="${k}">${l.c}</button>`).join('')}</div>`;
      body+=`<ol class="steps">${S.steps.map((s,i)=>`<li><i>${i+1}</i><span>${s}</span></li>`).join('')}</ol><div class="console" aria-label="Robot console"></div>`;
    }else if(mode==='arch'){body+=`<dl class="kv">${S.stack.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><p class="note">Drag the diagram to turn it. Packets show data moving through the system.</p>`;}
    else{body+=`<p class="big">${S.weeks} weeks</p><p class="note" style="margin:2px 0 10px">for this feature, inside about 24 weeks to a first home pilot</p><dl class="kv">${S.proc.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><div class="legend"><span style="--c:#a8e3cf">Sim and data</span><span style="--c:#2fbf8f">Model and code</span><span style="--c:#0b7a58">Robot test</span></div><p class="note">Estimates for a first working version, assuming the team's robot and platform are in place. Click any bar to jump to that scenario.</p>`;}
    cardEl.innerHTML=`<p class="q">${mode==='sim'?'The question':mode==='arch'?'How I would build it':'How long it would take'}</p><p class="qt">${S.q}</p>${mode==='sim'?`<p class="a">${S.a}</p>`:''}${body}`;
    if(mode==='sim'){setStep(step);log('ready',cur==='companion'?'listening for "Pip"':'scenario loaded');consoleLines=consoleLines.slice(-1);}
  }
  cardEl.addEventListener('click',e=>{if(e.target.closest('[data-goarch]')){setMode('arch');return;}const b=e.target.closest('[data-line]');if(b)play(b.dataset.line);});
  function setup(k){
    running=false;beats=[];clearPath();evt.visible=false;skelOn=false;costPlane.visible=false;zones.visible=false;predict.visible=false;gait.visible=false;scan.visible=false;
    [person,g1,camSpk].forEach(hush);consoleLines=[];
    boxes.forEach(b=>{clearGroup(b);sc.remove(b);const i=movables.indexOf(b);if(i>=0)movables.splice(i,1);});boxes=[];
    cup.userData={};cup.position.set(3.3,0.985,-4.45);
    nightT=k==='wander'?1:0;lightsT=0;
    g1.place(0.6,-4.05,0,GSTAND);
    if(k==='fall')person.place(5.2,0.9,-1.9,PSTAND);
    else if(k==='wander')person.place(-4.35,-3.3,PI/2,SIT_BED);
    else person.place(5.45,2.2,-PI/2,SIT);
    if(k==='companion'){g1.place(4.85,3.75,0,GSTAND);g1.face(5.6,2.2);g1.head=g1.th;}
    if(k==='prevent'){[[-3.3,0.7],[-0.5,1.7],[1.9,-1.5]].forEach(([x,z])=>addBox(x,z));costPlane.visible=true;refreshCost();}
    if(k==='wander')zones.visible=true;
    phone.draw(k==='wander'?PH.night:PH.idle);
    stage.classList.toggle('night',k==='wander');
    setStep(0);playBtn.textContent='Play';
  }
  const faceTo=(a,obj)=>{obj.getWorldPosition(_w);a.face(_w.x,_w.z);};
  const flash=c=>{hubFlashT=1.2;hubFlashC=c;};
  const send=(curve)=>{evtC=curve;evtT=0;evt.visible=true;};
  const SLOTS=[[-1.55,0.15],[-1.05,0.15],[-0.55,0.15],[-1.3,0.45],[-0.8,0.45],[-1.05,0.75]];
  const nearestBox=()=>boxes.filter(b=>b.userData.state==='floor').sort((a,b)=>a.position.distanceTo(g1.pos)-b.position.distanceTo(g1.pos))[0];
  function approachFor(b){const g=grid();const dirs=[];const base=Math.atan2(g1.pos.x-b.position.x,g1.pos.z-b.position.z);for(let k=0;k<8;k++)dirs.push(base+(k%2?1:-1)*Math.ceil(k/2)*PI/4);
    for(const a of dirs){const x=b.position.x+Math.sin(a)*0.62,z=b.position.z+Math.cos(a)*0.62;const[i,j]=cellOf(x,z);if(g[j*GR.nx+i]===0)return{x,z};}return{x:b.position.x+0.62,z:b.position.z};}
  const P3=a=>a.map(([x,z])=>({x,z}));
  function wanderBeats(){return[
      {st:1,d:1.6,s:()=>{radarT=2;log('sensor','mmWave: out of bed 02:04');person.toPose(PSTAND,1.3);}},
      {st:1,s:()=>person.walk(P3([[-4.35,-3.3],[-4.1,-2.0],[-4.1,-0.75]]),0.5),until:()=>person.nav.done},
      {st:2,d:1.6,s:()=>{skelOn=true;skel.color(AMBER);person.walk(P3([[-4.1,-0.75],[-5.0,0.65],[-6.15,2.0]]),0.42);showPredict();log('track','ByteTrack id 1; Kalman: exit zone in 6 s','w');}},
      {st:3,d:4.4,s:()=>{person.nav=null;predict.visible=false;lightsT=1;person.face(camDefs[0].p.x,camDefs[0].p.z);person.toPose(PSTAND,0.4);say(camSpk,'Hi Robert. It is 2 AM, and Maria visits in the morning. Let us get some rest.');log('tts','camera speaker: line written with family');log('home','hall lights on, warm and dim');},e:()=>hush(camSpk)},
      {st:4,s:()=>{say(person,'Oh. Is it night already?');const pts=plan(g1.pos,{x:person.pos.x+0.9,z:person.pos.z-0.5});drawPath(pts);g1.walk(pts,0.8);log('tool','g1.navigate_to("Robert")');},until:()=>g1.nav.done,e:()=>{hush(person);g1.face(person.pos.x,person.pos.z);}},
      {st:4,d:2.2,s:()=>say(g1,'It is. I will walk with you.'),e:()=>hush(g1)},
      {st:5,s:()=>{clearPath();person.walk([{x:person.pos.x,z:person.pos.z}].concat(P3([[-4.1,-0.75],[-4.1,-2.0],[-4.35,-3.3]])),0.8);g1.follow={target:person,off:new V3(0,0,-0.85),speed:1.3};log('sim','time-lapse, 2x');},until:()=>person.nav.done},
      {st:6,d:3,s:()=>{person.face(-3.0,-3.3);person.toPose(SIT_BED,1.2);g1.follow=null;g1.face(person.pos.x,person.pos.z);skelOn=false;log('tool','notify_caregiver(priority="info")');phone.draw(PH.wander);flash(AMBER);send(curves[0]);}}];}
  function chatBeats(line){const Lx=LINES[line||'maria'];const L=[
      {st:1,d:2.4,s:()=>{g1.face(person.pos.x,person.pos.z);say(person,Lx.p);log('vad','voice activity, facing the robot');},e:()=>hush(person)},
      {st:2,d:1.3,s:()=>log('stt',`"${Lx.p.toLowerCase()}"  conf ${Lx.conf.toFixed(2)}`,Lx.conf<0.6)}];
    if(Lx.f){L.push({st:2,d:2.6,s:()=>{say(g1,Lx.r);log('policy','conf under 0.60: confirm before acting','w');},e:()=>hush(g1)});
      L.push({st:2,d:1.6,s:()=>{say(person,Lx.f.p);log('stt','"yes"  conf 0.97');},e:()=>hush(person)});
      L.push({st:3,d:1.2,s:()=>Lx.f.tools.forEach(x=>log('tool',x))});
      L.push({st:4,d:2.8,s:()=>say(g1,Lx.f.r),e:()=>hush(g1)});}
    else{L.push({st:3,d:1.3,s:()=>Lx.tools.forEach(x=>log('tool',x,Lx.alert))});L.push({st:4,d:Math.max(2.8,Lx.r.length*0.055),s:()=>say(g1,Lx.r),e:()=>hush(g1)});}
    L.push(Lx.alert?{st:5,d:3,s:()=>{phone.draw(PH.dizzy);flash(CORAL);send(curves[1]);log('guard','medical: caregiver now; G1 stays close','w');}}:{st:5,d:1.2,s:()=>log('store','mood: calm; chat kept as a summary')});
    return L;}
  function beatsFor(k,line){
    if(k==='wander')return wanderBeats();
    if(k==='companion')return chatBeats(line);
    if(k==='fall'){let alarm=false;return[
      {st:1,s:()=>{skelOn=true;skel.color(GREEN);log('cam','camera 2: person 1 tracked, 17 keypoints @ 15 fps');person.walk(P3([[5.2,0.9],[4.2,0.45],[3.2,0.3]]),0.55);},until:()=>person.nav.done},
      {st:2,d:0.3,s:()=>person.toPose(STUMBLE,0.3,easeIn)},
      {st:2,d:1.7,s:()=>person.toPose(PRONE,0.55,easeIn),u:t=>{if(t>0.5&&!alarm){alarm=true;skel.color(CORAL);log('model','ST-GCN, 2 s window: fall 0.94','w');log('rule','head 0.21 m, down 2.0 s: confirmed','w');}}},
      {st:3,d:1.4,s:()=>{send(curves[1]);log('event','{"type":"fall","room":"living","conf":0.94}');log('privacy','frames never leave the device');}},
      {st:4,s:()=>{const pts=plan(g1.pos,{x:2.25,z:-0.6});drawPath(pts);g1.walk(pts,0.6);log('tool','navigate_to("Robert")');log('plan',`A*: ${pts.length-1} waypoints, ${pathLen(pts).toFixed(1)} m`);},until:()=>g1.nav.done},
      {st:5,d:0.9,s:()=>{faceTo(g1,person.rig.spine);g1.toPose(G1KNEEL,0.8);}},
      {st:5,d:3.4,s:()=>{say(g1,'I saw you fall. Are you hurt? Please do not try to get up yet.');log('tts','check-in, slow and clear');},e:()=>hush(g1)},
      {st:5,d:2.3,s:()=>{say(person,'My hip hurts.');log('stt','"my hip hurts"  conf 0.91');},e:()=>hush(person)},
      {st:6,d:3.6,s:()=>{say(g1,'I am calling Maria now. I will stay right here with you.');log('tool','notify_caregiver(priority="urgent")','w');phone.draw(PH.fall);flash(CORAL);send(curves[1]);},e:()=>hush(g1)}];}
    if(k==='prevent'){const L=[
      {st:1,d:2.2,s:()=>{scan.visible=true;log('vision','depth scan; floor plane by RANSAC');},u:t=>{scan.rotation.y=0.7*Math.sin(t*3.2);},e:()=>{scan.visible=false;boxes.forEach(b=>{if(b.userData.state==='floor'){b.userData.bb.visible=true;b.userData.bl.visible=true;}});log('vision',`YOLO-World "box": ${boxes.filter(b=>b.userData.state==='floor').length} found, SAM 2 masks, 3D boxes`);}},
      {st:2,d:1.2,s:()=>{costPlane.visible=true;refreshCost();log('nav','costmap: obstacles + 0.30 m inflation');}}];
      let tg=null,slot=0;const n=boxes.filter(b=>b.userData.state==='floor').length;
      for(let i=0;i<n;i++){
        L.push({st:2,s:()=>{tg=nearestBox();tg.userData.state='target';const ap=approachFor(tg);const pts=plan(g1.pos,ap);drawPath(pts);g1.walk(pts,0.7);log('tool',`navigate_to("${tg.userData.id}")`);log('plan',`A*: ${pts.length-1} waypoints, ${pathLen(pts).toFixed(1)} m`);},until:()=>g1.nav.done});
        L.push({st:3,d:1.9,s:()=>{g1.face(tg.position.x,tg.position.z);g1.toPose(G1CROUCH,0.7);},u:t=>{if(t>0.75&&!tg.userData.hold){attach(tg,g1.rig.carry,0.45);tg.userData.bb.visible=false;tg.userData.bl.visible=false;tg.userData.state='held';refreshCost();log('tool',`pick("${tg.userData.id}")  ACT policy, grip 12 N`);}if(t>1.2&&!g1.tw&&g1.cur.cr>0.5)g1.toPose(G1CARRY,0.6);}});
        L.push({st:4,s:()=>{const s=SLOTS[slot%6];const pts=plan(g1.pos,{x:s[0],z:-3.45});drawPath(pts);g1.walk(pts,0.55);log('tool','navigate_to("safe_zone")');},until:()=>g1.nav.done});
        L.push({st:4,d:1.7,s:()=>{const s=SLOTS[slot%6];g1.face(s[0],-4.3);g1.toPose(G1CROUCH,0.6);},u:t=>{const s=SLOTS[slot%6];if(t>0.6&&tg.userData.hold){moveTo(tg,new V3(s[0],s[1],-4.1),0.45);tg.rotation.y=0;tg.userData.state='placed';log('tool',`place("${tg.userData.id}", "safe_zone")`);}if(t>1.1&&!g1.tw&&g1.cur.cr>0.5)g1.toPose(GSTAND,0.5);},e:()=>{slot++;refreshCost();}});
      }
      L.push({st:5,d:2.6,s:()=>{clearPath();lightsT=1;log('home','walkway clear; path lights on 9 PM to 7 AM');}});
      L.push({st:6,d:3.6,s:()=>{gait.visible=true;gaitT=0;log('platform','walking speed from pose tracks, weekly');phone.draw(PH.prevent);flash(GREEN);}});
      return L;}
    if(k==='wander')return[
      {st:1,d:1.6,s:()=>{radarT=2;log('sensor','mmWave: out of bed 02:04');person.toPose(PSTAND,1.3);}},
      {st:1,s:()=>person.walk(P3([[-4.35,-3.3],[-4.1,-2.0],[-4.1,-0.75]]),0.5),until:()=>person.nav.done},
      {st:2,d:1.4,s:()=>{skelOn=true;skel.color(AMBER);person.walk(P3([[-4.1,-0.75],[-5.0,0.65],[-6.15,2.0]]),0.42);showPredict();log('track','ByteTrack id 1; Kalman: exit zone in 6 s','w');quad.toPose(QSTAND,0.8);}},
      {st:3,s:()=>{const pts=plan(quad.pos,{x:-5.45,z:1.45});drawPath(pts);quad.walk(pts,1.35);lightsT=1;log('tool','quadruped.navigate_to(intercept)');log('home','hall lights on, warm and dim');},until:()=>quad.nav.done||Math.hypot(person.pos.x+6.15,person.pos.z-2.0)<0.9},
      {st:4,d:4.6,s:()=>{person.nav=null;predict.visible=false;quad.face(person.pos.x,person.pos.z);person.face(quad.pos.x,quad.pos.z);person.toPose(PSTAND,0.4);say(quad,'Hi Robert. It is 2 AM, and Maria visits in the morning. Let us get some rest.');log('tts','redirect line, written with family');},e:()=>hush(quad)},
      {st:4,d:2.2,s:()=>say(person,'Oh. Is it night already?'),e:()=>hush(person)},
      {st:5,d:2.0,s:()=>say(quad,'It is. I will walk with you.'),e:()=>hush(quad)},
      {st:5,s:()=>{person.walk([{x:person.pos.x,z:person.pos.z}].concat(P3([[-4.1,-0.75],[-4.1,-2.0],[-4.35,-3.3]])),0.8);quad.follow={target:person,off:new V3(0,0,-0.8),speed:1.3};log('sim','time-lapse, 2x');},until:()=>person.nav.done},
      {st:6,d:3,s:()=>{person.face(-3.0,-3.3);person.toPose(SIT_BED,1.2);quad.follow=null;quad.face(person.pos.x,person.pos.z);quad.toPose(QLIE,1.0);skelOn=false;log('tool','notify_caregiver(priority="info")');phone.draw(PH.wander);flash(AMBER);send(curves[0]);}}];
    if(k==='water')return[
      {st:1,d:2.6,s:()=>{say(person,'Could I get some water, please?');log('stt','"could i get some water please"  conf 0.93');},e:()=>hush(person)},
      {st:2,d:2.2,s:()=>{g1.talk=1;log('llm','plan:');['navigate_to("kitchen")','pick("cup")','navigate_to("Robert")','hand_over("cup")'].forEach(x=>log('llm','  '+x));},e:()=>{g1.talk=0;}},
      {st:3,s:()=>{const pts=plan(g1.pos,{x:3.3,z:-3.72});pts.push({x:3.3,z:-3.98});drawPath(pts);g1.walk(pts,0.65);log('tool','navigate_to("kitchen")');},until:()=>g1.nav.done},
      {st:4,d:2.0,s:()=>{g1.face(3.3,-4.6);g1.toPose(G1REACH,0.7);log('vision','FoundationPose: cup 6D pose');},u:t=>{if(t>0.75&&!cup.userData.hold){attach(cup,g1.rig.gripR,0.35);log('tool','pick("cup")  ACT policy, Dex3 force 4 N');}if(t>1.3&&!g1.tw&&g1.cur.rsx<-1)g1.toPose(G1HOLD,0.6);}},
      {st:5,s:()=>{const pts=plan(g1.pos,{x:5.02,z:1.15});drawPath(pts);g1.walk(pts,0.45);log('tool','navigate_to("Robert")  carry level, 0.45 m/s');},until:()=>g1.nav.done},
      {st:5,d:2.6,s:()=>{faceTo(g1,person.rig.spine);g1.toPose(G1HAND,0.8);person.toPose(SIT_REACH,0.9);},u:t=>{if(t>1.3&&cup.userData.hold&&cup.userData.hold.anchor===g1.rig.gripR){attach(cup,person.rig.gripR,0.4);log('tool','hand_over("cup")  release when her grip > 2 N');}}},
      {st:5,d:2.0,s:()=>{g1.toPose(GSTAND,0.7);person.toPose(SIT_DRINK,1.0);say(person,'Thank you.');},e:()=>hush(person)},
      {st:6,d:3.2,s:()=>{say(g1,'You are welcome. I will check on you in an hour.');log('platform','hydration log: +1 glass, 2:20 PM');phone.draw(PH.water);flash(GREEN);},e:()=>hush(g1)}];
    if(k==='companion'){const Lx=LINES[line||'maria'];const L=[
      {st:1,d:2.4,s:()=>{quad.face(person.pos.x,person.pos.z);say(person,Lx.p);log('wake','heard "Pip"');},e:()=>hush(person)},
      {st:2,d:1.3,s:()=>log('stt',`"${Lx.p.toLowerCase()}"  conf ${Lx.conf.toFixed(2)}`,Lx.conf<0.6)}];
      if(Lx.f){L.push({st:2,d:2.6,s:()=>{say(quad,Lx.r);log('policy','conf under 0.60: confirm before acting','w');},e:()=>hush(quad)});
        L.push({st:2,d:1.6,s:()=>{say(person,Lx.f.p);log('stt','"yes"  conf 0.97');},e:()=>hush(person)});
        L.push({st:3,d:1.2,s:()=>Lx.f.tools.forEach(x=>log('tool',x))});
        L.push({st:4,d:2.8,s:()=>say(quad,Lx.f.r),e:()=>hush(quad)});}
      else{L.push({st:3,d:1.3,s:()=>Lx.tools.forEach(x=>log('tool',x,Lx.alert))});L.push({st:4,d:Math.max(2.8,Lx.r.length*0.055),s:()=>say(quad,Lx.r),e:()=>hush(quad)});}
      L.push(Lx.alert?{st:5,d:3,s:()=>{phone.draw(PH.dizzy);flash(CORAL);send(curves[1]);log('guard','medical: caregiver now; Pip stays close','w');}}:{st:5,d:1.2,s:()=>log('store','mood: calm; chat kept as a summary')});
      return L;}
  }
  function showPredict(){const pts=[new V3(-4.1,0.04,-0.75),new V3(-5.0,0.04,0.65),new V3(-6.15,0.04,2.0)];predict.geometry.dispose();predict.geometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),40,0.025,6,false);predict.visible=true;}
  function play(line){if(mode!=='sim')setMode('sim');setup(cur);beats=beatsFor(cur,line);bi=0;bt=0;running=true;playBtn.textContent='Replay';beats[0].s&&beats[0].s();setStep(beats[0].st);}
  playBtn.addEventListener('click',()=>play());

  /* architecture layer */
  const AS=AL.scene;AS.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,1.3));{const d=new THREE.DirectionalLight(0xffffff,2);d.position.set(4,10,6);d.castShadow=true;d.shadow.mapSize.set(2048,2048);Object.assign(d.shadow.camera,{left:-11,right:11,top:7,bottom:-7});AS.add(d);}
  AS.environment=env;
  const archG=grp(AS);const archPk=[];
  const COLC=[0x6fa8dc,0x2fbf8f,0xf2c14e,0xff7a5f,0x9b8cff,0x3a4550];
  function buildArch(k){clearGroup(archG);archPk.length=0;const D=ARCH[k];const cols=[[],[],[],[],[],[]];D.n.forEach(n=>cols[n[1]].push(n));const pos={};const X=c=>-7.4+c*2.96;
    box(18.4,0.1,7.8,M(isDark()?0x1a2329:0xe4ebe8,{roughness:.9}),archG,0,-0.05,0,0.25);
    ['Sense','On the robot','Decide','Act','Platform','Phone'].forEach((h,c)=>{const o=tag(h,'colh');o.position.set(X(c),0.05,-3.5);archG.add(o);});
    const nodeM=M(isDark()?0x2a353e:0xffffff,{roughness:.55});
    cols.forEach((arr,c)=>arr.forEach((n,i)=>{const z=(i-(arr.length-1)/2)*1.9;const x=X(c);pos[n[0]]=new V3(x,0,z);
      box(2.4,0.24,1.2,nodeM,archG,x,0.12,z,0.09);box(2.4,0.05,0.12,M(COLC[c],{emissive:COLC[c],emissiveIntensity:.5}),archG,x,0.25,z+0.55,0.02);
      const ic=icon(n[4]);ic.position.set(x-0.72,0.24,z-0.05);ic.userData.spin=true;archG.add(ic);
      const lb=tag(`${n[2]}<small>${n[3]}</small>`,'node');lb.position.set(x+0.3,0.62,z);archG.add(lb);}));
    const lm=new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.55});
    D.e.forEach(([a,b],i)=>{const A=pos[a].clone().add(new V3(1.2,0.2,0)),B=pos[b].clone().add(new V3(-1.2,0.2,0));const C=A.clone().add(B).multiplyScalar(.5);C.y+=1.1+0.12*Math.abs(A.z-B.z)+0.1*Math.abs(A.x-B.x);
      const cv=new THREE.QuadraticBezierCurve3(A,C,B);archG.add(new THREE.Mesh(new THREE.TubeGeometry(cv,40,0.02,6,false),lm));
      for(let j=0;j<2;j++){const p=new THREE.Mesh(new THREE.SphereGeometry(0.07,12,8),new THREE.MeshBasicMaterial({color:j?GREEN:0xffffff}));archG.add(p);archPk.push({cv,p,o:(i*0.17+j*0.5)%1});}});}

  /* timeline layer */
  const TS=TL.scene;TS.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,1.3));{const d=new THREE.DirectionalLight(0xffffff,2);d.position.set(3,10,7);d.castShadow=true;d.shadow.mapSize.set(2048,2048);Object.assign(d.shadow.camera,{left:-11,right:11,top:7,bottom:-7});TS.add(d);}
  const timeG=grp(TS);const bars=[];const W0=-6.6,WK=0.66,XW=w=>W0+(w-1)*WK;
  box(17.6,0.1,8.6,M(isDark()?0x1a2329:0xe4ebe8,{roughness:.9}),timeG,0.4,-0.05,0.3,0.25);
  for(let w=1;w<=25;w++){const tk=box(0.012,0.006,7.2,M(isDark()?0x33414b:0xc9d3cf),timeG,XW(w),0.003,0.0);tk.castShadow=false;if(w%4===1&&w<25){const o=tag('Wk '+w,'colh');o.position.set(XW(w)+WK/2,0.05,3.75);timeG.add(o);}}
  const rowLs=[],rowW=[];
  ROAD.forEach((r,i)=>{const z=-3.1+i*0.88;const rl=tag(`<span>${r.n}</span>`,'rowl');rl.position.set(XW(1)-0.1,0.2,z);timeG.add(rl);rowLs.push([r.k,rl]);
    r.ph.forEach((p,j)=>{const type=j===0?0:(j===r.ph.length-1?2:1);const len=(p[1]-p[0]+1)*WK-0.08;const m=box(len,0.3,0.56,new THREE.MeshStandardMaterial({color:PHC[type],roughness:.5,transparent:true}),timeG,XW(p[0])+0.04+len/2,0.15,z,0.08);
      m.userData={k:r.k,y:0.15};bars.push(m);});
    const wl=tag(`${r.ph[r.ph.length-1][1]-r.ph[0][0]+1} weeks`,'lbl g');wl.position.set(XW(r.ph[r.ph.length-1][1]+1)+0.75,0.3,z);wl.visible=false;timeG.add(wl);rowW.push([r.k,wl]);});
  const tot=tag('About 24 weeks to a first home pilot','lbl big');tot.position.set(XW(13),0.1,-4.0);timeG.add(tot);
  const playhead=box(0.05,0.9,7.4,new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.35,depthWrite:false}),timeG,XW(1),0.45,0);playhead.castShadow=false;
  const phl=tag('Week 1','lbl sm g');phl.position.set(0,0.62,3.8);playhead.add(phl);
  function highlightRow(k){bars.forEach(b=>{const on=b.userData.k===k;b.material.opacity=on?1:0.32;b.userData.y=on?0.3:0.15;});rowW.forEach(([rk,wl])=>wl.visible=rk===k);rowLs.forEach(([rk,rl])=>rl.element.classList.toggle('dim',rk!==k));}

  /* camera + modes */
  const CAMS={sim:{p:[12.6,12.8,15.8],t:[0.8,-0.3,0.5],az:[-0.55,1.5],pol:[0.35,1.22]},arch:{p:[0,13,15],t:[0,-0.2,0.5],az:[-0.75,0.75],pol:[0.3,1.25]},time:{p:[0.3,15.5,17.5],t:[0.3,-0.3,0.8],az:[-0.75,0.75],pol:[0.3,1.25]}};
  function setCam(m){const c=CAMS[m];const W=v.host.clientWidth,Hh=v.host.clientHeight;if(m!=='sim'&&W>=760)v.camera.setViewOffset(W,Hh,-W*0.08,0,W,Hh);else v.camera.clearViewOffset();const k=Math.max(1,(m==='sim'?(v.camera.aspect<1?1.25:1.55):1.95)/v.camera.aspect);const t=new V3(...c.t);v.camera.position.copy(t).add(new V3(...c.p).sub(t).multiplyScalar(k));v.controls.target.copy(t);v.controls.minAzimuthAngle=c.az[0];v.controls.maxAzimuthAngle=c.az[1];v.controls.minPolarAngle=c.pol[0];v.controls.maxPolarAngle=c.pol[1];v.controls.update();}
  v.onResize=()=>setCam(mode);
  function setMode(m){mode=m;v.use(m);setCam(m);document.querySelectorAll('#simStage .views button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===m?'true':'false'));
    $('#simTtl').textContent=m==='sim'?'Simulation':m==='arch'?'3D architecture':'Build timeline';playBtn.style.display=m==='sim'?'':'none';renderCard();cardEl.style.display=m==='sim'?'':'none';capEl.style.display=m==='sim'?'':'block';if(m!=='sim'){const S=SCN[cur];capEl.innerHTML=m==='arch'?`<span>${S.t}</span>Data flows left to right: sense, on the robot, decide, act, platform, phone. Drag to turn it.`:`<span>${S.weeks} weeks</span>for ${S.t.toLowerCase()}, inside about 24 weeks to a first home pilot. Tap a bar to switch.`;}}
  document.querySelectorAll('#simStage .views button').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.v)));
  function select(k){cur=k;title3d(k);tabsEl.querySelectorAll('.tab').forEach(t=>t.setAttribute('aria-selected',t.dataset.k===k?'true':'false'));setup(k);archBuild(archG,archPk,ARCH[k],['Sense','On the robot','Decide','Act','Platform','Phone']);highlightRow(k);renderCard();if(mode!=='sim')setMode(mode);}
  tabsEl.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b)select(b.dataset.k);});
  // clicks in the 3D view: drop boxes, pick timeline rows
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();let down=null;
  v.renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  v.renderer.domElement.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;const r=v.renderer.domElement.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,v.camera);
    if(mode==='time'){const h=ray.intersectObjects(bars,false)[0];if(h&&ORDER.includes(h.object.userData.k))select(h.object.userData.k);return;}
    if(mode==='sim'&&ray.intersectObject(g1.rig.root,true).length){play();return;}
    if(mode==='sim'&&cur==='prevent'&&!running){const pt=new V3();if(!ray.ray.intersectPlane(new THREE.Plane(UP,0),pt))return;if(Math.abs(pt.x)>6.5||Math.abs(pt.z)>4.6||boxes.length>=6)return;const g=grid(0.25);const[i,j]=cellOf(pt.x,pt.z);if(g[j*GR.nx+i]||pt.distanceTo(g1.pos)<0.9)return;addBox(pt.x,pt.z);refreshCost();capEl.innerHTML=`<span>${boxes.length} boxes</span>Press Play to clear them.`;}});

  /* frame update */
  v.update=(dt,t)=>{
    if(v.layerName==='sim'){
      if(running){const b=beats[bi];bt+=dt;b.u&&b.u(bt,dt);const done=b.until?(bt>0.15&&b.until()):bt>=(b.d||0);
        if(done){b.e&&b.e();bi++;bt=0;if(bi>=beats.length){running=false;cardEl.insertAdjacentHTML('afterbegin','<button class="chip go" type="button" data-goarch="1">See how it is built, in 3D</button>');capEl.innerHTML=`<span>Done</span>${SCN[cur].steps[SCN[cur].steps.length-1]}. Press Replay, or try another scenario.`;}else{const nb=beats[bi];nb.s&&nb.s();if(nb.st!==step)setStep(nb.st);}}}
      person.update(dt,t);g1.update(dt,t);
      for(const o of movables){const h=o.userData.hold;if(h){h.t+=dt;h.anchor.getWorldPosition(_w);o.position.lerpVectors(h.from,_w,ease(clamp(h.t/h.d,0,1)));if(o.userData.id)o.rotation.y=g1.head;}const m=o.userData.mv;if(m){m.t+=dt;o.position.lerpVectors(m.from,m.to,ease(clamp(m.t/m.d,0,1)));if(m.t>=m.d)o.userData.mv=null;}}
      skel.g.visible=skelOn&&(cur!=='wander'||person.pos.z>-1.2);if(skel.g.visible)skel.update(person.rig);
      nightK+=(nightT-nightK)*(1-Math.exp(-dt*2));lightsK+=(lightsT-lightsK)*(1-Math.exp(-dt*3));
      hemi.intensity=lerp(1.5,0.14,nightK);sun.intensity=lerp(2.3,0,nightK);moon.intensity=lerp(0,0.5,nightK);lampL.intensity=lerp(0,2.2,nightK);shadeM.emissiveIntensity=lerp(.2,1.4,nightK);
      pathM.emissiveIntensity=lerp(0,2.4,lightsK);hallL.intensity=lerp(0,6,lightsK*nightK);
      [g1.rig].forEach(r=>r.mats.forEach(m=>m.envMapIntensity=lerp(1,0.2,nightK)));
      const alarm=skelOn&&skel.mat.color.getHex()===CORAL;cones.forEach((c,i)=>{c.material.color.setHex(alarm&&i===1?CORAL:GREEN);c.material.opacity=alarm&&i===1?0.13+0.06*Math.sin(t*8):0.07;});
      packets.forEach((d,i)=>d.position.copy(curves[i].getPoint(reduce?0.5:(t*0.18+d.userData.o)%1)));
      if(evt.visible){evtT+=dt/1.2;if(evtT>=1)evt.visible=false;else evt.position.copy(evtC.getPoint(ease(evtT)));}
      hubFlashT=Math.max(0,hubFlashT-dt);hubM.color.setHex(hubFlashT>0?hubFlashC:GREEN);hubM.emissive.setHex(hubFlashT>0?hubFlashC:GREEN);
      radarT=Math.max(0,radarT-dt);radar.material.emissive?.setHex(radarT>0?GREEN:0);
      phone.g.rotation.y=Math.atan2(v.camera.position.x-phone.g.position.x,v.camera.position.z-phone.g.position.z);
      if(pathAnim){pathAnim.t+=dt;const k=clamp(pathAnim.t/0.7,0,1);pathAnim.tube.geometry.setDrawRange(0,Math.floor(pathAnim.n*k/3)*3);pathAnim.marks.forEach((m,i)=>m.visible=k>=(i+1)/pathAnim.marks.length-0.02);}
      if(gait.visible){gaitT+=dt;gbars.forEach((b,i)=>{const k=ease(clamp((gaitT-i*0.08)/0.6,0,1));const h=Math.max(0.01,b.userData.h*k);b.scale.y=h;b.position.y=h/2;});}
    }else if(v.layerName==='arch'){
      archG.children.forEach(c=>{if(c.userData.spin&&!reduce)c.rotation.y+=dt*0.8;});
      archPk.forEach(p=>p.p.position.copy(p.cv.getPoint(reduce?p.o:(t*0.3+p.o)%1)));
    }else{
      bars.forEach(b=>{b.position.y+=(b.userData.y-b.position.y)*(1-Math.exp(-dt*8));});
      const w=reduce?12:1+((t*2.4)%24);playhead.position.x=XW(w);phl.element.textContent='Week '+Math.floor(w);
    }
  };
  v.onVisible=vis=>{if(vis&&!autoPlayed&&!reduce){autoPlayed=true;setTimeout(()=>{if(!running&&mode==='sim'&&cur==='fall')play();},700);}};
  select('fall');setMode('sim');
}

/* ================= TRAINING STUDIO ================= */
const ACTS={
 fallFwd:{n:'Fall forward',fall:1,s:0.96,keys:[[0,PSTAND],[0.28,STUMBLE,easeIn],[0.85,PRONE,easeIn]]},
 fallSide:{n:'Fall sideways',fall:1,s:0.93,keys:[[0,PSTAND],[0.3,SIDE0,ease],[0.85,SIDE,easeIn]]},
 sit:{n:'Sit down',fall:0,s:0.04,cls:'sitting',prop:'chair',keys:[[0,PSTAND],[0.7,SIT_MID,ease],[1.6,SIT_CHAIR,ease]]},
 bed:{n:'Lie on bed',fall:0,s:0.08,cls:'lying on bed',prop:'bed',keys:[[0,PSTAND],[0.9,LOWER,ease],[2.2,LIE_BED,ease]]},
 bend:{n:'Bend to pick up',fall:0,s:0.06,cls:'bending',prop:'box',keys:[[0,PSTAND],[1.0,BEND,ease]]}
};
function samplePose(A,t){const k=A.keys;if(t<=0)return k[0][1];for(let i=1;i<k.length;i++){if(t<=k[i][0]){const a=k[i-1],b=k[i];return mixPose(a[1],b[1],(b[2]||ease)((t-a[0])/(b[0]-a[0])));}}return k[k.length-1][1];}
const LIGHTS={day:'Daylight',lamp:'Evening lamp',ir:'Night IR',back:'Backlit window'};
function initStudio(){
  const host=$('#stuCv'),stage=$('#stuStage');
  const v=makeView(host,{fov:34});const sc=v.addLayer('main').scene;
  const hemi=new THREE.HemisphereLight(0xffffff,0xa89f90,1.3);sc.add(hemi);
  const sun=new THREE.DirectionalLight(0xfff4e6,2.4);sun.position.set(4,7,5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5});sun.shadow.bias=-0.0004;sc.add(sun);
  const back=new THREE.DirectionalLight(0xffffff,0);back.position.set(1.6,2.2,-4);back.castShadow=true;back.shadow.mapSize.set(1024,1024);Object.assign(back.shadow.camera,{left:-5,right:5,top:5,bottom:-5});sc.add(back);
  const lamp=new THREE.PointLight(0xffbf73,0,9,2);lamp.position.set(-2.7,1.55,-1.7);lamp.castShadow=true;sc.add(lamp);
  const irL=new THREE.PointLight(0xffffff,0,12,2);sc.add(irL);
  box(7,0.06,5.4,M(0xd6c3a5,{roughness:.85}),sc,0,-0.03,0.1);
  box(7,2.6,0.12,M(0xefe9e1,{roughness:.9}),sc,0,1.3,-2.6);box(0.12,2.6,5.4,M(0xe9e2d8,{roughness:.9}),sc,-3.5,1.3,0.1);
  const winM=new THREE.MeshStandardMaterial({color:0xcfe9f7,emissive:0xbfe3f7,emissiveIntensity:1});box(1.5,1.15,0.03,winM,sc,1.6,1.5,-2.53);
  box(1.6,0.06,0.08,M(0xffffff),sc,1.6,0.9,-2.5);
  cyl(1.4,1.4,0.01,M(0xc7d6ce,{roughness:1}),sc,0.2,0.005,0.4,48);
  cyl(0.02,0.02,1.4,M(0x333333),sc,-2.7,0.7,-1.7,8);mesh(new THREE.ConeGeometry(0.22,0.26,20,1,true),new THREE.MeshStandardMaterial({color:0xfff1c9,emissive:0xffd98a,emissiveIntensity:.3,side:THREE.DoubleSide}),sc,-2.7,1.5,-1.7);
  cyl(0.2,0.16,0.38,M(0xb0745a),sc,-3.0,0.19,1.9);sph(0.38,M(0x4f8f5f,{roughness:.9}),sc,-3.0,0.72,1.9).scale.set(1,1.2,1);
  const chair=grp(sc,0,0,-0.42);box(0.5,0.06,0.48,M(0x8a6a4a),chair,0,0.41,0,0.02);box(0.5,0.5,0.05,M(0x8a6a4a),chair,0,0.69,-0.23,0.02);for(const[x,z]of[[-0.22,-0.2],[0.22,-0.2],[-0.22,0.2],[0.22,0.2]])cyl(0.02,0.02,0.4,M(0x5a4632),chair,x,0.2,z,8);
  const bed=grp(sc,-0.98,0,0);box(1.95,0.32,0.95,M(0x9a7b5c),bed,0,0.16,0,0.03);box(1.9,0.14,0.9,M(0xffffff,{roughness:.9}),bed,0,0.38,0,0.05);box(0.35,0.1,0.6,M(0xf3f3f3),bed,-0.75,0.49,0,0.04);
  const pbox=grp(sc,0,0,0.5);box(0.3,0.22,0.28,M(0xc8a06a),pbox,0,0.11,0,0.02);
  const person=makePerson();sc.add(person.root);
  const ghost=makePerson();ghost.root.visible=false;sc.add(ghost.root);
  const skel=new Skel(sc);
  const verdict=tag('','lbl big');verdict.position.set(-0.2,2.25,0);verdict.visible=false;sc.add(verdict);
  const phone=makePhone();phone.g.position.set(2.55,1.1,1.0);phone.g.scale.setScalar(0.9);sc.add(phone.g);cyl(0.2,0.24,0.05,M(0x1b2228),sc,2.55,0.025,1.0,20);cyl(0.025,0.025,0.5,M(0x1b2228),sc,2.55,0.28,1.0,8);
  phone.draw({c:'#2fbf8f',t:'Watching',l:['Studio camera 1','Keypoints only'],time:'now'});
  // virtual camera
  const VC=[{p:new V3(2.7,2.4,2.4),n:'corner, 2.4 m'},{p:new V3(-2.9,1.6,2.6),n:'shelf, 1.6 m'},{p:new V3(0.4,2.6,3.0),n:'front, 2.6 m'}];
  const vcam=new THREE.PerspectiveCamera(60,16/9,0.05,50);sc.add(vcam);
  const camG=grp(sc);const camBody=grp(camG);box(0.24,0.14,0.18,M(0x22292f,{roughness:.4}),camBody,0,0,0,0.03);const cl=cyl(0.04,0.04,0.05,M(0x0b0e11),camBody,0,0,-0.11);cl.rotation.x=PI/2;
  const fr=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:GREEN,transparent:true,opacity:.7}));camG.add(fr);
  const look=new V3(-0.35,0.7,0);
  const st={act:'fallFwd',light:'day',view:'orbit',rand:false,ph:'pre',pt:0,vc:0};
  function setVcam(i){st.vc=i;const p=VC[i].p;vcam.position.copy(p);vcam.lookAt(look);vcam.updateMatrixWorld();camBody.position.copy(p);camBody.quaternion.copy(vcam.quaternion);
    const tH=Math.tan(30*PI/180),a=16/9,d=1.1,c=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sy])=>new V3(sx*tH*a*d,sy*tH*d,-d).applyMatrix4(vcam.matrixWorld));
    const arr=[];c.forEach((q,i)=>{arr.push(p.x,p.y,p.z,q.x,q.y,q.z);const n=c[(i+1)%4];arr.push(q.x,q.y,q.z,n.x,n.y,n.z);});fr.geometry.dispose();fr.geometry=new THREE.BufferGeometry();fr.geometry.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));
    irL.position.copy(p);updFrame();}
  function setLight(k){st.light=k;lightVals(k);updFrame();chipsSync();}
  function lightVals(k){const L={day:[1.3,2.4,0,0,0,1.0],lamp:[0.06,0,0,5,0,0.04],ir:[0.3,0,0,0,10,0.02],back:[0.12,0,4.5,0,0,3]}[k];
    hemi.intensity=L[0];sun.intensity=L[1];back.intensity=L[2];lamp.intensity=L[3];irL.intensity=L[4];winM.emissiveIntensity=L[5];winM.emissive.setHex(k==='lamp'||k==='ir'?0x1a2a44:0xbfe3f7);
    stage.style.background=k==='day'?'':k==='lamp'?'#17110b':k==='ir'?'#0e0e0e':'#2b343b';host.classList.toggle('ir',k==='ir');}
  function setAct(k){st.act=k;const A=ACTS[k];chair.visible=A.prop==='chair';bed.visible=A.prop==='bed';pbox.visible=A.prop==='box';st.ph='pre';st.pt=0;verdict.visible=false;if(st.view==='time')buildTime();chipsSync();}
  function updFrame(){$('#camtxt').textContent=`CAM ${st.vc+1} · ${VC[st.vc].n} · ${LIGHTS[st.light]}`;}
  const timeG=grp(sc,0,0,30);
  function buildTime(){clearGroup(timeG);const A=ACTS[st.act];const T=A.keys[A.keys.length-1][0]+0.3;const N=7,SP=1.75;
    for(let i=0;i<N;i++){const tt=T*i/(N-1);applyPerson(ghost,samplePose(A,tt));ghost.root.updateMatrixWorld(true);const x=(i-(N-1)/2)*SP;const pts=ghost.kp.map(o=>o.getWorldPosition(new V3()).add(new V3(x,0,0)));
      const col=new THREE.Color(GREEN).lerp(new THREE.Color(A.fall?CORAL:GREEN),i/(N-1));staticSkel(pts,col,timeG);const tl=tag(`${tt.toFixed(1)} s`,'lbl sm');tl.position.set(x,-0.05,0.95);timeG.add(tl);}
    const S=[];let peak=0,prev=null;for(let tt=0;tt<=T+1e-6;tt+=1/30){applyPerson(ghost,samplePose(A,tt));ghost.root.updateMatrixWorld(true);const y=ghost.head.getWorldPosition(_w).y;if(prev!==null)peak=Math.max(peak,(prev-y)*30);prev=y;S.push([tt,y]);}
    const x0=-((N-1)/2)*SP,x1=-x0;
    box(x1-x0+1.6,0.05,3.4,M(isDark()?0x1d262d:0xe8eeeb,{roughness:.9}),timeG,0,-0.03,0);
    box(x1-x0+0.9,2.1,0.03,M(isDark()?0x1a2228:0xf7f9f8,{roughness:.9}),timeG,0,1.05,-1.45);
    const cpts=S.map(([tt,y])=>new V3(lerp(x0,x1,tt/T),y,-1.35));timeG.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cpts),120,0.03,6,false),new THREE.MeshBasicMaterial({color:A.fall?CORAL:GREEN})));
    box(x1-x0,0.015,0.015,new THREE.MeshBasicMaterial({color:AMBER}),timeG,0,0.5,-1.34);
    const a=tag('Head height over time','lbl sm');a.position.set(x0+0.6,2.0,-1.35);timeG.add(a);
    const b=tag('0.5 m line','lbl sm');b.position.set(x1+0.2,0.5,-1.35);timeG.add(b);
    const c=tag(`Peak head drop ${peak.toFixed(1)} m/s · ${A.fall?'FALL':'NOT FALL'}`,A.fall?'lbl big c':'lbl big g');c.position.set(0,2.35,-1.35);timeG.add(c);
    const d=tag('Model input: 2 s window, 15 fps, 17 joints','lbl sm g');d.position.set(0,-0.38,0.95);timeG.add(d);}
  function setView(k){st.view=k;const cam=k==='cam';$('#camframe').classList.toggle('on',cam);v.renderCam=cam?vcam:null;v.controls.enabled=!cam;camG.visible=!cam&&k!=='time';
    const live=k!=='time';person.root.visible=live;skel.g.visible=live;timeG.visible=!live;verdict.visible=false;phone.g.visible=live&&!cam;lightVals(live?st.light:'day');
    if(k==='time'){chair.visible=bed.visible=pbox.visible=false;buildTime();}else setAct(st.act);
    if(cam){vcam.aspect=v.camera.aspect;vcam.updateProjectionMatrix();}
    placeCam();chipsSync();}
  function placeCam(){const k=Math.max(1,1.4/v.camera.aspect);const tv=st.view==='time';const t=tv?new V3(0,0.85,29.7):new V3(-0.3,0.75,0);const off=tv?new V3(0,3.0,14.5):new V3(4.9,3.2,7.2);v.camera.position.copy(t).add(off.multiplyScalar(k));v.controls.target.copy(t);v.controls.update();}
  v.onResize=()=>{placeCam();vcam.aspect=v.camera.aspect;vcam.updateProjectionMatrix();};
  v.controls.minPolarAngle=0.5;v.controls.maxPolarAngle=1.45;v.controls.minAzimuthAngle=-0.9;v.controls.maxAzimuthAngle=1.2;
  // chips
  const mk=(el,obj,key,fn)=>{$(el).innerHTML=Object.entries(obj).map(([k,n])=>`<button class="chip" type="button" data-${key}="${k}" aria-pressed="false">${typeof n==='string'?n:n.n}</button>`).join('');$(el).addEventListener('click',e=>{const b=e.target.closest(`[data-${key}]`);if(b)fn(b.dataset[key]);});};
  mk('#stuAct',ACTS,'act',k=>{st.rand=false;setAct(k);});mk('#stuLight',LIGHTS,'light',k=>{st.rand=false;setLight(k);});mk('#stuView',{orbit:'Orbit',cam:'Camera view',time:'Over time'},'view',setView);
  $('#stuRand').addEventListener('click',()=>{st.rand=!st.rand;if(st.view==='time')setView('orbit');chipsSync();});
  function chipsSync(){document.querySelectorAll('#stuAct [data-act]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.act===st.act?'true':'false'));document.querySelectorAll('#stuLight [data-light]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.light===st.light?'true':'false'));document.querySelectorAll('#stuView [data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===st.view?'true':'false'));$('#stuRand').setAttribute('aria-pressed',st.rand?'true':'false');
    $('#stuTtl').textContent=st.view==='time'?'What the temporal model sees':st.view==='cam'?'Camera view':'Synthetic data studio';}
  const shirts=[0x7d93b8,0xb8607d,0x6a9a6f,0xc9a14a,0x5d6670,0xe0e0e0];
  function randomize(){const ks=Object.keys(ACTS);setAct(ks[Math.floor(Math.random()*ks.length)]);setLight(Object.keys(LIGHTS)[Math.floor(Math.random()*4)]);setVcam(Math.floor(Math.random()*3));person.mS.color.setHex(shirts[Math.floor(Math.random()*shirts.length)]);}
  setVcam(0);setLight('day');setAct('fallFwd');setView('orbit');
  v.update=(dt,t)=>{
    if(st.view==='time')return;
    const A=ACTS[st.act],dur=A.keys[A.keys.length-1][0],fin=A.keys[A.keys.length-1][1];st.pt+=dt;let pose=PSTAND;
    if(st.ph==='pre'){if(st.pt>0.7){st.ph='act';st.pt=0;}}
    else if(st.ph==='act'){pose=samplePose(A,st.pt);if(st.pt>=dur){st.ph='hold';st.pt=0;verdict.element.textContent=A.fall?`FALL · ${A.s.toFixed(2)}`:`NOT FALL · ${A.cls} · ${A.s.toFixed(2)}`;verdict.element.className=A.fall?'lbl big c':'lbl big g';verdict.visible=true;
      phone.draw(A.fall?{c:'#ff6a4d',t:'Fall detected',l:[`Studio, ${LIGHTS[st.light]}`,`Score ${A.s.toFixed(2)}`,'Event sent to the app'],b:['Call','Skeleton'],time:'now'}:{c:'#2fbf8f',t:'No alert',l:[`Pose: ${A.cls}`,`Score ${A.s.toFixed(2)}`,LIGHTS[st.light]],time:'now'});}}
    else if(st.ph==='hold'){pose=fin;if(st.pt>2.0){st.ph='back';st.pt=0;}}
    else{pose=mixPose(fin,PSTAND,ease(clamp(st.pt/0.7,0,1)));if(st.pt>0.7){verdict.visible=false;st.ph='pre';st.pt=0;if(st.rand)randomize();}}
    if(st.ph==='pre')pose=PSTAND;
    applyPerson(person,pose);skel.update(person);skel.color(st.ph==='hold'&&A.fall?CORAL:GREEN);
    phone.g.rotation.y=Math.atan2(v.camera.position.x-phone.g.position.x,v.camera.position.z-phone.g.position.z);
  };
}

/* ================= TELEOP STATIONS ================= */
const TP=[
 {k:'droyd',t:'Data center teleop',q:'Droyd: one operator, four robot arms',a:'A teleop simulator I built as a demo for Droyd Robotics. One operator drives four mobile robot arms through cabling work orders, plugging connectors into labeled ports in a data center. Unity, WebGL and Meta Quest 3.',kv:[['Stack','Unity, C#, WebGL, Meta Quest 3'],['Skill','Multi-robot teleop, IK, task work orders'],['Home care','The same loop lets a remote caregiver take over the G1 when a policy is unsure']],link:['mzaidk.com/droyd','https://www.mzaidk.com/droyd']},
 {k:'surg',t:'Surgical robot sim',q:'A surgical console in VR',a:'A Da Vinci style surgical console I rebuilt in VR from a merged robot mesh into separately controllable parts. IK arms follow grabbable targets with a two-stage remote center of motion solve, with lever and knob controls and a green, yellow and red proximity panel near the patient.',kv:[['Stack','Unity, Blender rigging, FABRIK IK, XR Interaction Toolkit'],['Skill','IK, remote center of motion, rate and position control, collision zones'],['Home care','Proximity zones are how a robot slows down near a person']],link:null},
 {k:'mind',t:'VR teleop, real robots',q:'MindHome: hands drive real robots',a:'At MindHome I built VR teleoperation that drove Universal Robots arms and a Unitree quadruped over ROS, with ESP32 haptic gloves for vibration feedback. Input to display stayed under 30 ms, it shipped in two weeks against a three-week deadline, and the teleop data trained the robot on a task.',kv:[['Stack','ROS, native C++ (P/Invoke), C#, Unity, ESP32'],['Result','Under 30 ms input to display; 85% test coverage across 5 VR setups'],['Home care','Teleop demos are how the G1 learns pick and hand-over']],link:null}
];
function makeArm(mat,dark,L1=0.5,L2=0.45){const r={};r.root=grp();cyl(0.12,0.14,0.12,dark,r.root,0,0.06,0,28);r.yaw=grp(r.root,0,0.12,0);cyl(0.08,0.08,0.16,mat,r.yaw,0,0.08,0,24);
  r.sh=grp(r.yaw,0,0.18,0);const sj=cyl(0.07,0.07,0.16,dark,r.sh,0,0,0);sj.rotation.z=PI/2;box(0.09,L1,0.09,mat,r.sh,0,L1/2,0,0.03);
  r.el=grp(r.sh,0,L1,0);const ej=cyl(0.055,0.055,0.13,dark,r.el,0,0,0);ej.rotation.z=PI/2;box(0.07,L2,0.07,mat,r.el,0,L2/2,0,0.025);
  r.wr=grp(r.el,0,L2,0);sph(0.045,dark,r.wr,0,0,0);box(0.08,0.06,0.05,dark,r.wr,0,0.05,0,0.01);cap(0.01,0.05,dark,r.wr,0.025,0.11,0);cap(0.01,0.05,dark,r.wr,-0.025,0.11,0);
  r.tip=grp(r.wr,0,0.14,0);r.L1=L1;r.L2=L2;return r;}
const _ik=new V3();
function ikArm(r,target){r.sh.updateWorldMatrix(true,false);const base=new V3().setFromMatrixPosition(r.sh.matrixWorld);r.root.updateWorldMatrix(true,false);
  _ik.copy(target).sub(base);const inv=new THREE.Quaternion();r.root.getWorldQuaternion(inv).invert();_ik.applyQuaternion(inv);
  r.yaw.rotation.y=Math.atan2(_ik.x,_ik.z);const hor=Math.hypot(_ik.x,_ik.z),h=_ik.y;const D=clamp(Math.hypot(hor,h),0.05,r.L1+r.L2-0.01);
  const phi=Math.atan2(hor,h),al=Math.acos(clamp((r.L1*r.L1+D*D-r.L2*r.L2)/(2*r.L1*D),-1,1)),be=Math.acos(clamp((r.L1*r.L1+r.L2*r.L2-D*D)/(2*r.L1*r.L2),-1,1));
  r.sh.rotation.x=phi-al;r.el.rotation.x=PI-be;r.wr.rotation.x=PI-(phi-al)-(PI-be);}
function initTeleop(){
  const host=$('#tpCv');const v=makeView(host,{env:true,fov:32});const sc=v.addLayer('main').scene;
  sc.add(new THREE.HemisphereLight(0xffffff,0xa0a8a4,0.9));const d=new THREE.DirectionalLight(0xffffff,2);d.position.set(4,9,6);d.castShadow=true;d.shadow.mapSize.set(2048,2048);Object.assign(d.shadow.camera,{left:-12,right:12,top:6,bottom:-6});sc.add(d);
  const env=v.envTex;const shell=new THREE.MeshStandardMaterial({color:0xe3e6e9,roughness:.3,metalness:.15,envMap:env}),dark=new THREE.MeshStandardMaterial({color:0x2c3238,roughness:.38,metalness:.7,envMap:env});
  const SX=[-7,0,7];
  SX.forEach(x=>{box(5.6,0.1,4.2,M(isDark()?0x1d262d:0xe8eeeb,{roughness:.9}),sc,x,-0.05,0,0.2);});
  // station A: data center rack + mobile arm + cable
  const A=grp(sc,SX[0],0,0);
  const rack=grp(A,0.9,0,-0.7);box(1.0,2.0,0.7,M(0x343d46,{roughness:.5,metalness:.4}),rack,0,1.0,0,0.03);
  const ports=[];for(let r=0;r<6;r++)for(let c=0;c<8;c++){const pm=new THREE.MeshStandardMaterial({color:0xaab4bc,emissive:0x000000,roughness:.4});const p=box(0.07,0.05,0.02,pm,rack,-0.33+c*0.095,0.55+r*0.22,0.36);ports.push(p);}
  box(0.9,2.0,0.7,M(0x1d232a,{roughness:.5,metalness:.4}),A,-0.25,1.0,-1.3,0.03);
  const base=grp(A,-0.3,0,0.35);box(0.7,0.25,0.6,shell,base,0,0.2,0,0.06);for(const[x,z]of[[0.3,0.25],[-0.3,0.25],[0.3,-0.25],[-0.3,-0.25]]){const w=cyl(0.09,0.09,0.06,dark,base,x,0.09,z);w.rotation.z=PI/2;}
  const armA=makeArm(shell,dark,0.55,0.5);armA.root.position.set(0,0.32,0);base.add(armA.root);
  const spool=cyl(0.18,0.18,0.12,M(0x2f6fd0),A,-1.3,0.3,0.6);spool.rotation.z=PI/2;
  const tray=box(0.4,0.04,0.3,M(0x3a4550),A,-1.0,0.6,-0.2);
  const cableM=new THREE.MeshStandardMaterial({color:0x2f6fd0,roughness:.5});const cable=new THREE.Mesh(new THREE.BufferGeometry(),cableM);A.add(cable);
  const op=grp(A,-1.9,0,1.3);box(0.5,0.05,0.4,M(0x3a4550),op,0,0.75,0);cyl(0.03,0.03,0.75,dark,op,0,0.37,0);const scr=box(0.55,0.32,0.03,new THREE.MeshStandardMaterial({color:0x0b1014,emissive:GREEN,emissiveIntensity:.25}),op,0,1.05,-0.15);scr.rotation.x=-0.25;
  const al=tag('Port C12 · RJ45','lbl sm g');al.position.set(0.9,2.25,-0.35);A.add(al);
  const a2=tag('Robot 2 of 4','lbl sm');a2.position.set(-0.3,1.45,0.35);A.add(a2);
  // station B: surgical sim
  const B=grp(sc,SX[1],0,0);
  const table=grp(B,0,0,0.3);box(0.7,0.08,2.0,M(0x5d6a75,{roughness:.4,metalness:.3}),table,0,0.85,0,0.03);cyl(0.08,0.1,0.8,dark,table,0,0.4,0);
  const pat=makePerson({shirt:0x9fc3d8});applyPerson(pat,P({ground:0,tx:-PI/2,oy:1.0,oz:0.95,lsz:0.1,rsz:-0.1}));pat.root.position.set(0,0,0.3);B.add(pat.root);
  const cart=grp(B,0,0,-1.25);box(0.8,0.2,0.7,M(0x2a3138),cart,0,0.1,0,0.05);cyl(0.1,0.1,1.9,shell,cart,0,1.15,0);box(1.5,0.12,0.16,shell,cart,0,2.05,0.1,0.04);
  const sArms=[-0.55,0,0.55].map((x,i)=>{const r=makeArm(shell,dark,0.5,0.5);r.root.position.set(x,2.0,0.25);r.root.rotation.x=PI;r.root.rotation.y=PI;cart.add(r.root);const tm=new THREE.MeshBasicMaterial({color:GREEN});const tb=sph(0.045,tm,B,0,1.2,0);return {r,tb,tm,i};});
  const prox=tag('Proximity: green','lbl sm g');prox.position.set(0,2.55,0.3);B.add(prox);
  // station C: VR operator + arm
  const C=grp(sc,SX[2],0,0);
  const opP=makePerson({shirt:0x2f3d4a,pants:0x2a2f35,hair:0x1d1a18});opP.root.position.set(-1.2,0,0.6);opP.root.rotation.y=PI/2;C.add(opP.root);
  box(0.2,0.1,0.16,M(0x111418,{roughness:.3}),opP.head,0,0.03,0.07,0.03);
  const glove=sph(0.06,new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:.5}),opP.wr[0],0,-0.03,0);
  const tbl=box(1.0,0.06,0.8,M(0x8a949c,{metalness:.5,roughness:.4}),C,1.0,0.75,0);cyl(0.05,0.05,0.75,dark,C,1.0,0.375,0);
  const armC=makeArm(shell,dark,0.45,0.4);armC.root.position.set(1.0,0.78,0);C.add(armC.root);
  const tgtBall=sph(0.03,new THREE.MeshBasicMaterial({color:GREEN}),C,1,1,0);
  const link=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(),new V3()]),new THREE.LineDashedMaterial({color:GREEN,dashSize:0.08,gapSize:0.06}));link.frustumCulled=false;C.add(link);
  const ll=tag('Hand to robot: under 30 ms','lbl sm g');ll.position.set(0,2.2,0.2);C.add(ll);
  const hq=makeQuad(env);hq.root.position.set(1.2,0,1.2);hq.root.rotation.y=-PI/2;C.add(hq.root);applyQuad(hq,QSTAND,0,0,0,0);
  // ui
  let cur=0;const tabs=$('#tpTabs'),card=$('#tpCard');
  tabs.innerHTML=TP.map((s,i)=>`<button class="tab" role="tab" type="button" data-i="${i}" aria-selected="${i===0}"><i>${i+1}</i>${s.t}</button>`).join('');
  const camFor=i=>{const k=Math.max(1,1.45/v.camera.aspect);return{t:new V3(SX[i],0.9,0.1),p:new V3(SX[i],0.9,0.1).add(new V3(3.4,2.4,6.2).multiplyScalar(k))};};
  let camTw=null;
  function sel(i,instant){cur=i;tabs.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-selected',+b.dataset.i===i?'true':'false'));const s=TP[i];
    card.innerHTML=`<p class="q">Past work</p><p class="qt">${s.q}</p><p class="a">${s.a}</p><dl class="kv">${s.kv.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${s.link?`<p class="note"><a href="${s.link[1]}" style="color:var(--green);font-weight:800">Open the live demo: ${s.link[0]}</a></p>`:''}`;
    const c=camFor(i);if(instant||reduce){v.camera.position.copy(c.p);v.controls.target.copy(c.t);v.controls.update();}else camTw={fp:v.camera.position.clone(),ft:v.controls.target.clone(),tp:c.p,tt:c.t,t:0};}
  tabs.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b)sel(+b.dataset.i);});
  v.onResize=()=>{const c=camFor(cur);v.camera.position.copy(c.p);v.controls.target.copy(c.t);v.controls.update();};
  v.controls.minPolarAngle=0.5;v.controls.maxPolarAngle=1.4;
  sel(0,true);
  const tA=new V3(),gp=new V3(),pts=[];let plugIdx=0;
  v.update=(dt,t)=>{
    if(camTw){camTw.t+=dt/1.1;const k=ease(clamp(camTw.t,0,1));v.camera.position.lerpVectors(camTw.fp,camTw.tp,k);v.controls.target.lerpVectors(camTw.ft,camTw.tt,k);if(camTw.t>=1)camTw=null;}
    const T=reduce?1.5:t;
    // A: cycle tray -> port
    const cyc=(T%6)/6;const port=ports[(plugIdx*7)%ports.length];port.getWorldPosition(gp);A.worldToLocal(gp);gp.z+=0.12;
    const trayP=new V3(-1.0,0.75,-0.2);let p;
    if(cyc<0.25)p=trayP.clone().lerp(gp,0).add(new V3(0,0.15*Math.sin(cyc/0.25*PI),0));
    else if(cyc<0.6){const k=ease((cyc-0.25)/0.35);p=trayP.clone().lerp(gp,k);p.y+=0.4*Math.sin(k*PI);}
    else if(cyc<0.8){p=gp.clone();if(port.material.emissive.getHex()!==GREEN){port.material.emissive.setHex(GREEN);port.material.emissiveIntensity=1.2;al.element.textContent=`Port C${12+plugIdx%30} · ${['RJ45','fiber LC','power'][plugIdx%3]} · plugged`;}}
    else{const k=ease((cyc-0.8)/0.2);p=gp.clone().lerp(trayP,k);p.y+=0.3*Math.sin(k*PI);if(cyc>0.98){plugIdx++;}}
    tA.copy(p);A.localToWorld(tA);ikArm(armA,tA);
    armA.tip.getWorldPosition(_w);A.worldToLocal(_w);
    pts.length=0;const s0=new V3(-1.3,0.3,0.6);const mid=s0.clone().lerp(_w,0.5);mid.y=Math.min(s0.y,_w.y)-0.15;pts.push(s0,new V3(-1.0,0.15,0.5),mid,_w.clone());cable.geometry.dispose();cable.geometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),40,0.018,6,false);
    // B: surgical targets + proximity
    let minD=9;sArms.forEach(a=>{const tx=(a.i-1)*0.22+0.08*Math.sin(T*0.9+a.i),tz=0.1+0.25*Math.sin(T*0.6+a.i*2),ty=1.25+0.13*Math.sin(T*1.3+a.i);a.tb.position.set(tx,ty,tz);a.tb.getWorldPosition(_w);ikArm(a.r,_w);const dd=Math.max(0,ty-1.13);minD=Math.min(minD,dd);a.tm.color.setHex(dd<0.04?CORAL:dd<0.1?0xffc23d:GREEN);});
    prox.element.textContent=`Proximity: ${minD<0.04?'red':minD<0.1?'yellow':'green'} · ${(minD*100).toFixed(0)} cm`;prox.element.className=minD<0.04?'lbl sm c':'lbl sm g';
    // C: operator hand drives the arm
    const hx=0.12*Math.sin(T*1.4),hy=0.1*Math.sin(T*2.8);applyPerson(opP,P({rsx:-1.25+hy*2,rsz:-0.1+hx*2,rex:-0.4,lsx:-0.3,lex:-0.5}));
    tgtBall.position.set(0.5,1.15+hy*2.2,hx*2.5);tgtBall.getWorldPosition(_w);ikArm(armC,_w);
    glove.getWorldPosition(gp);C.worldToLocal(gp);const pa=link.geometry.attributes.position;pa.setXYZ(0,gp.x,gp.y,gp.z);pa.setXYZ(1,tgtBall.position.x,tgtBall.position.y,tgtBall.position.z);pa.needsUpdate=true;link.computeLineDistances();
  };
}

/* ================= 3D TEXT ================= */
const fontP=new Promise(res=>{try{new FontLoader().load('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/fonts/helvetiker_bold.typeface.json',res,undefined,()=>res(null));}catch(e){res(null);}});
function text3d(str,{size=0.4,depth=0.08,color=GREEN,side=0x0b6b4d}={}){
  const g=new THREE.Group();
  fontP.then(f=>{if(!f)return;const geo=new TextGeometry(str,{font:f,size,height:depth,curveSegments:4,bevelEnabled:true,bevelThickness:depth*0.25,bevelSize:size*0.025,bevelSegments:2});
    geo.computeBoundingBox();const bb=geo.boundingBox;geo.translate(-(bb.max.x+bb.min.x)/2,0,0);
    const m=new THREE.Mesh(geo,[new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.3,roughness:.4}),new THREE.MeshStandardMaterial({color:side,roughness:.5})]);m.castShadow=false;g.add(m);});
  return g;
}
const COLX=[0x6fa8dc,0x2fbf8f,0xf2c14e,0xff7a5f,0x9b8cff,0x3a4550];
function archBuild(G,PK,D,cols){
  clearGroup(G);PK.length=0;const nc=cols.length;const CW=Math.min(3.4,17/nc);const X=c=>(c-(nc-1)/2)*CW;
  const byc=cols.map(()=>[]);D.n.forEach(n=>byc[n[1]].push(n));const pos={};
  const W=nc*CW+0.6;box(W,0.12,8.4,M(isDark()?0x1a2329:0xe4ebe8,{roughness:.9}),G,0,-0.06,0,0.3);
  cols.forEach((h,c)=>{const t=text3d(h.toUpperCase(),{size:0.2,depth:0.05,color:0x3d4a52,side:GREEN});t.position.set(X(c),0.02,-3.7);t.rotation.x=-0.55;G.add(t);});
  const nodeM=M(isDark()?0x2a353e:0xffffff,{roughness:.5});
  byc.forEach((arr,c)=>arr.forEach((n,i)=>{const z=(i-(arr.length-1)/2)*2.05;const x=X(c);pos[n[0]]=new V3(x,0,z);
    box(CW-0.45,0.3,1.4,nodeM,G,x,0.15,z,0.1);box(CW-0.45,0.06,0.12,M(COLX[c%6],{emissive:COLX[c%6],emissiveIntensity:.5}),G,x,0.31,z+0.64,0.02);
    const ic=icon(n[4]);ic.scale.setScalar(1.8);ic.position.set(x,0.3,z-0.12);ic.userData.spin=true;G.add(ic);
    const lb=tag(`${n[2]}<small>${n[3]}</small>`,'node');lb.position.set(x,0.1,z+1.0);G.add(lb);}));
  const lm=new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.55});
  D.e.forEach(([a,b],i)=>{const A=pos[a].clone().add(new V3(CW/2-0.2,0.3,0)),B=pos[b].clone().add(new V3(-(CW/2-0.2),0.3,0));const C=A.clone().add(B).multiplyScalar(.5);C.y+=1.2+0.12*Math.abs(A.z-B.z);
    const cv=new THREE.QuadraticBezierCurve3(A,C,B);G.add(new THREE.Mesh(new THREE.TubeGeometry(cv,40,0.025,6,false),lm));
    for(let j=0;j<2;j++){const p=new THREE.Mesh(new THREE.SphereGeometry(0.08,12,8),new THREE.MeshBasicMaterial({color:j?GREEN:0xffffff}));G.add(p);PK.push({cv,p,o:(i*0.17+j*0.5)%1});}});
  return {W};
}

/* ================= VISION CAMERA ================= */
function makeVisionCam(env){
  const shell=new THREE.MeshStandardMaterial({color:0xf1f3f4,roughness:.35,metalness:.1,envMap:env});
  const dark=new THREE.MeshStandardMaterial({color:0x101418,roughness:.15,metalness:.4,envMap:env});
  const glass=new THREE.MeshStandardMaterial({color:0x0a1a26,roughness:.05,metalness:.6,envMap:env});
  const irM=new THREE.MeshStandardMaterial({color:0x3a1010,emissive:0xff2a2a,emissiveIntensity:0});
  const ledM=new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:1.5});
  const r={root:grp(),parts:{},irM,ledM};
  const PT=(k,off)=>{const g=grp(r.root);g.userData.off=new V3(...off);r.parts[k]=g;return g;};
  const body=PT('body',[0,0,0]);box(0.42,0.26,0.22,shell,body,0,0,0,0.07);box(0.36,0.2,0.012,dark,body,0,0,0.11,0.04);
  const lens=PT('lens',[0,0,0.34]);const l1=cyl(0.062,0.07,0.06,dark,lens,0,0,0.135,32);l1.rotation.x=PI/2;const l2=cyl(0.046,0.046,0.012,glass,lens,0,0,0.168,32);l2.rotation.x=PI/2;
  const ir=PT('ir',[0,0,0.22]);for(let i=0;i<8;i++){const a=i/8*PI*2;sph(0.009,irM,ir,Math.cos(a)*0.087,Math.sin(a)*0.087,0.118);}
  const depth=PT('depth',[-0.2,0.06,0.24]);for(const x of[-0.15,-0.105]){const d=cyl(0.016,0.016,0.012,glass,depth,x,0.05,0.12,20);d.rotation.x=PI/2;}
  sph(0.008,new THREE.MeshStandardMaterial({color:0x553333,emissive:0xaa2222,emissiveIntensity:.4}),depth,-0.128,0.085,0.12);
  const mic=PT('mic',[0,0.22,0]);for(let i=0;i<4;i++)cyl(0.008,0.008,0.012,dark,mic,-0.09+i*0.06,0.131,0.03,10);
  const spk=PT('spk',[0,-0.22,0.12]);for(let i=0;i<5;i++)box(0.12,0.006,0.01,dark,spk,0.11,-0.07+i*0.012,0.116);
  const led=PT('led',[0.22,0.1,0.15]);sph(0.009,ledM,led,0.15,0.08,0.115);
  const chip=PT('chip',[0,0,-0.34]);box(0.3,0.18,0.06,dark,chip,0,0,-0.14,0.02);for(let i=0;i<8;i++)box(0.006,0.15,0.04,M(0x8a949c,{metalness:.8,roughness:.3}),chip,-0.12+i*0.034,0,-0.19);box(0.08,0.008,0.004,ledM,chip,0.09,0.06,-0.108);
  const shut=PT('shutter',[0.26,0,0.3]);box(0.13,0.13,0.008,new THREE.MeshStandardMaterial({color:0x2a3138,roughness:.6}),shut,0.12,0,0.178,0.01);
  const mount=PT('mount',[0,0,-0.5]);box(0.05,0.05,0.18,shell,mount,0,0,-0.2,0.015);box(0.2,0.2,0.02,shell,mount,0,0,-0.3,0.02);
  return r;
}
const CAMPARTS=[
 {k:'lens',n:'RGB lens + sensor',d:'Wide view for pose: 17 keypoints per person, 15 times a second.'},
 {k:'ir',n:'IR illuminators',d:'Light the eye cannot see, so pose still works at 2 AM with the lights off.'},
 {k:'depth',n:'Depth sensor',d:'Distance per pixel: head height above the floor, and bed versus floor.'},
 {k:'mic',n:'Mic array',d:'Hears a call for help or the sound of a fall, and which way it came from.'},
 {k:'spk',n:'Speaker',d:'Talks first: "Are you okay?" before anyone is called.'},
 {k:'chip',n:'Edge AI module',d:'A Jetson-class chip runs the models in the room. Only events leave.'},
 {k:'shutter',n:'Privacy shutter',d:'A physical cover residents can close. The bed radar still catches falls.'},
 {k:'led',n:'Status light',d:'On whenever the camera is processing, so nobody is watched in secret.'}
];
function initCamera(){
  const host=$('#camCv'),stage=$('#camStage');
  const v=makeView(host,{env:true,fov:32});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  const hemi=new THREE.HemisphereLight(0xffffff,0x9aa5a0,0.8);sc.add(hemi);
  const key=new THREE.DirectionalLight(0xffffff,1.8);key.position.set(3,7,5);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-5,right:5,top:5,bottom:-5});sc.add(key);
  box(7.2,0.08,4.8,M(isDark()?0x1d262d:0xe8eeeb,{roughness:.9}),sc,0.4,-0.04,0.2,0.2);
  box(0.12,3.0,3.0,M(0xf1ede6,{roughness:.9}),sc,-2.75,1.5,0);
  const cam=makeVisionCam(v.envTex);cam.root.position.set(-2.1,1.95,0);cam.root.scale.setScalar(1.6);sc.add(cam.root);
  const look=new V3(1.6,0.95,0.6);cam.root.lookAt(look);
  const person=makePerson();person.root.position.set(1.6,0,0.6);person.root.rotation.y=-1.35;sc.add(person.root);applyPerson(person,PSTAND);
  const skel=new Skel(sc);skel.update(person);
  const cp=cam.root.position.clone();const len=cp.distanceTo(look)+1.0;const cg=new THREE.ConeGeometry(len*0.42,len,32,1,true);cg.translate(0,-len/2,0);
  const cone=new THREE.Mesh(cg,new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.08,side:THREE.DoubleSide,depthWrite:false}));cone.position.copy(cp);cone.quaternion.setFromUnitVectors(new V3(0,-1,0),look.clone().sub(cp).normalize());sc.add(cone);
  // depth points
  const pts=[],cols=[];const col=new THREE.Color();
  const addP=(x,y,z)=>{pts.push(x,y,z);const d=Math.hypot(x-cp.x,y-cp.y,z-cp.z);col.setHSL(clamp((d-2)/4.5,0,1)*0.66,0.9,0.55);cols.push(col.r,col.g,col.b);};
  for(let x=-0.8;x<=3.3;x+=0.11)for(let z=-1.6;z<=2.2;z+=0.11)addP(x,0.012,z);
  for(let i=0;i<700;i++){const a=Math.random()*PI*2,h=0.08+Math.random()*1.5;const rr=h>1.35?0.1:0.17;addP(1.6+Math.cos(a)*rr,h,0.6+Math.sin(a)*rr);}
  const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));pg.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
  const cloud=new THREE.Points(pg,new THREE.PointsMaterial({size:0.045,vertexColors:true}));cloud.visible=false;sc.add(cloud);
  // rings, bubbles, packet
  const ringM=new THREE.MeshBasicMaterial({color:GREEN,transparent:true,depthWrite:false});
  const rings=[0,1,2].map(i=>{const m=new THREE.Mesh(new THREE.TorusGeometry(0.2,0.012,8,48),ringM.clone());m.userData.o=i/3;m.visible=false;sc.add(m);return m;});
  const head=new V3();person.head.getWorldPosition(head);
  const lb=(txt,cls,p)=>{const o=tag(txt,cls);o.position.copy(p);o.visible=false;sc.add(o);return o;};
  const L={lens:lb('17 keypoints · standing 0.98','lbl g',head.clone().add(new V3(0,0.45,0))),
    depth:lb(`Head ${head.y.toFixed(2)} m above the floor`,'lbl g',head.clone().add(new V3(0,0.45,0))),
    mic:lb('"Help!"','bub',head.clone().add(new V3(0,0.5,0))),
    spk:lb('Are you okay?','bub bot',cp.clone().add(new V3(0.7,0.6,0))),
    chip:lb('event: fall, 0.94 · no video','lbl g',new V3(1.0,3.3,-1.6)),
    shutter:lb('Camera covered. The bed radar still catches falls.','lbl',cp.clone().add(new V3(1.4,0.55,0))),
    ir:lb('Night: lights off, pose still found','lbl g',head.clone().add(new V3(0,0.45,0))),
    led:lb('Light on = processing','lbl g',cp.clone().add(new V3(0.6,0.55,0)))};
  const cloudIc=icon('cloud');cloudIc.scale.setScalar(2.2);cloudIc.position.set(1.0,2.55,-1.6);cloudIc.visible=false;sc.add(cloudIc);
  const pk=new THREE.Mesh(new THREE.SphereGeometry(0.07,12,8),new THREE.MeshBasicMaterial({color:CORAL}));pk.visible=false;sc.add(pk);
  const pkC=new THREE.QuadraticBezierCurve3(cp.clone(),new V3(-0.6,3.4,-0.8),new V3(1.0,2.8,-1.6));
  // part hotspots
  CAMPARTS.forEach((P,i)=>{const o=tag(String(i+1),'lbl hot num');o.element.dataset.part=P.k;o.position.set(0,0.12,0.12);cam.parts[P.k].add(o);});
  const partsEl=$('#camParts'),info=$('#camInfo'),exBtn=$('#camEx');
  partsEl.innerHTML=CAMPARTS.map((P,i)=>`<button class="chip" type="button" data-part="${P.k}" aria-pressed="false">${i+1} ${P.n}</button>`).join('');
  let sel='lens',ex=0,exT=0,auto=!reduce,tA=0;
  function pick(k,user){sel=k;tA=0;if(user)auto=false;const P=CAMPARTS.find(p=>p.k===k);info.innerHTML=`<b>${P.n}</b>${P.d}`;
    partsEl.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.part===k?'true':'false'));
    host.querySelectorAll('.num').forEach(el=>el.classList.toggle('on',el.dataset.part===k));
    for(const kk in L)L[kk].visible=kk===k;}
  partsEl.addEventListener('click',e=>{const b=e.target.closest('[data-part]');if(b)pick(b.dataset.part,true);});
  host.addEventListener('click',e=>{const b=e.target.closest('[data-part]');if(b)pick(b.dataset.part,true);});
  exBtn.addEventListener('click',()=>{exT=exT?0:1;exBtn.setAttribute('aria-pressed',exT?'true':'false');auto=false;});
  const tgt=new V3(-0.1,1.3,0.3);v.controls.target.copy(tgt);v.controls.minPolarAngle=0.5;v.controls.maxPolarAngle=1.45;
  v.onResize=()=>{const k=Math.max(1,1.4/v.camera.aspect);v.camera.position.copy(tgt).add(new V3(2.0,1.1,6.2).multiplyScalar(k));v.controls.update();};v.fit();
  pick('lens');
  v.update=(dt,t)=>{
    if(auto){tA+=dt;if(tA>4.2){const i=CAMPARTS.findIndex(p=>p.k===sel);pick(CAMPARTS[(i+1)%CAMPARTS.length].k);if(sel==='lens'){exT=exT?0:1;exBtn.setAttribute('aria-pressed',exT?'true':'false');}}}
    ex+=(exT-ex)*(1-Math.exp(-dt*5));
    for(const k in cam.parts){const g=cam.parts[k];g.position.copy(g.userData.off).multiplyScalar(ex);if(k==='shutter'&&sel==='shutter')g.position.x-=0.12;}
    const night=sel==='ir';hemi.intensity=night?0.06:0.8;key.intensity=night?0.04:1.8;cam.irM.emissiveIntensity=night?2.5:0;host.classList.toggle('ir',night);stage.style.background=night?'#0e0e0e':'';
    skel.g.visible=sel!=='shutter';cone.visible=sel!=='shutter';cloud.visible=sel==='depth';
    cam.ledM.emissiveIntensity=sel==='led'?(Math.sin(t*6)>0?2.5:0.2):(sel==='shutter'?0.1:1.5);
    const ringOn=sel==='mic'||sel==='spk';const c0=sel==='mic'?head:cp;
    rings.forEach(r=>{r.visible=ringOn&&!reduce;if(!r.visible)return;const p=(t*0.7+r.userData.o)%1;r.position.copy(c0);r.lookAt(sel==='mic'?cp:look);r.scale.setScalar(1+p*5);r.material.opacity=0.8*(1-p);});
    cloudIc.visible=sel==='chip';pk.visible=sel==='chip';if(pk.visible)pk.position.copy(pkC.getPoint(reduce?0.5:(t*0.5)%1));
    cloudIc.rotation.y+=dt*0.6;
  };
}


/* ================= WIFI LOCALIZATION ================= */
const WAP=[
 {n:'AP1',p:new V3(-3.82,1.6,-1.9),c:0x4f8fd0,css:'#4f8fd0',rot:PI/2},
 {n:'AP2',p:new V3(3.5,1.95,-2.85),c:0xe0962a,css:'#e0962a'},
 {n:'AP3',p:new V3(0.2,0.98,2.6),c:0x8a7af0,css:'#8a7af0'}
];
const WFURN=[[-3.4,-1.4,-2.95,-2.25],[1.4,3.8,-3,-2.4],[2.3,3.9,1.35,2.95],[-0.8,0.2,1.225,1.775],[0.0,0.4,2.4,2.8]];
const WSPOTS=[['By the couch',-2.4,-1.35],['Kitchen',2.6,-1.85],['Middle',0.4,0.2],['By the bed',1.7,2.15],['Front door',-3.3,2.2]];
function wRssi(i,x,z){const A=WAP[i].p;const d=Math.max(0.35,Math.hypot(x-A.x,z-A.z,A.y-0.95));return -38-26*Math.log10(d)+2.2*Math.sin(1.6*x+i*2.1)*Math.cos(1.3*z+i*1.3);}
const wNoise=s=>{let u=0;for(let k=0;k<6;k++)u+=Math.random();return (u-3)*1.414*s;};
const hexRGB=h=>[(h>>16)&255,(h>>8)&255,h&255];
function initWifi(){
  const host=$('#wfCv');
  const v=makeView(host,{env:true,fov:34});const sc=v.addLayer('main').scene;sc.environment=v.envTex;v.renderer.localClippingEnabled=true;
  const dark=isDark();
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,0.95));
  const key=new THREE.DirectionalLight(0xffffff,1.7);key.position.set(4,9,6);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-7,right:7,top:6,bottom:-6});sc.add(key);
  /* room */
  const floorM=M(dark?0x1b252c:0xece7df,{roughness:.9}),wallM=M(dark?0x222c33:0xf4f1ec,{roughness:.95}),wood=M(dark?0x5a4636:0xb48a62,{roughness:.7}),fab=M(dark?0x34515f:0x8fb3c4,{roughness:.95});
  box(8.2,0.1,6.2,floorM,sc,0,-0.05,0);
  box(8.2,2.6,0.1,wallM,sc,0,1.3,-3.05);box(0.1,2.6,6.2,wallM,sc,-4.05,1.3,0);
  box(8.2,0.12,0.06,wallM,sc,0,0.06,3.07);box(0.06,0.12,6.2,wallM,sc,4.07,0.06,0);
  box(0.05,2.1,0.95,M(dark?0x4a3a2e:0x9c7b5b,{roughness:.6}),sc,-3.99,1.05,2.2);
  box(2.0,0.42,0.7,fab,sc,-2.4,0.21,-2.6,0.06);box(2.0,0.45,0.18,fab,sc,-2.4,0.6,-2.86,0.06);for(const s of[-1,1])box(0.18,0.6,0.7,fab,sc,-2.4+0.95*s,0.3,-2.6,0.06);
  box(2.4,0.9,0.6,M(dark?0x2d3940:0xdfe6e9,{roughness:.6}),sc,2.6,0.45,-2.7,0.02);box(2.45,0.05,0.62,M(dark?0x55626b:0x3c454c,{roughness:.4}),sc,2.6,0.92,-2.7);
  box(1.6,0.35,1.6,wood,sc,3.1,0.175,2.15,0.04);box(1.55,0.18,1.55,M(dark?0x8b9aa5:0xffffff,{roughness:.95}),sc,3.1,0.44,2.15,0.06);box(0.45,0.12,0.9,M(dark?0x9fb0bb:0xe9eef1,{roughness:.95}),sc,3.6,0.58,2.15,0.05);
  box(1.0,0.05,0.55,wood,sc,-0.3,0.74,1.5,0.02);for(const[x,z]of[[-0.75,1.27],[0.15,1.27],[-0.75,1.73],[0.15,1.73]])box(0.05,0.72,0.05,wood,sc,x,0.36,z);
  cyl(0.18,0.2,0.88,wood,sc,0.2,0.44,2.6,24);
  box(0.3,0.04,0.5,wood,sc,-3.85,1.54,-1.9);box(0.5,0.04,0.3,wood,sc,3.5,1.89,-2.85);
  /* floor grid, 1 m */
  {const g=[];for(let x=-4;x<=4;x++)g.push(x,0.006,-3,x,0.006,3);for(let z=-3;z<=3;z++)g.push(-4,0.006,z,4,0.006,z);const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.Float32BufferAttribute(g,3));sc.add(new THREE.LineSegments(bg,new THREE.LineBasicMaterial({color:dark?0x52606a:0xb9b2a6,transparent:true,opacity:.6})));}
  for(const [t,x,z] of [['(0, 0)',-4,-3],['(8, 0) m',4,-3]]){const o=tag(t,'lbl sm');o.position.set(x,0.08,z);sc.add(o);}
  /* routers */
  const leds=WAP.map(A=>{const g=grp(sc,A.p.x,A.p.y,A.p.z);if(A.rot)g.rotation.y=A.rot;const body=M(dark?0x2a3138:0xfafafa,{roughness:.35});box(0.36,0.07,0.24,body,g,0,0,0,0.03);
    for(const s of[-1,0,1]){const a=cyl(0.012,0.012,0.26,M(0x22282d,{roughness:.5}),g,0.12*s,0.16,-0.1,8);a.rotation.z=-0.18*s;}
    const led=new THREE.MeshStandardMaterial({color:A.c,emissive:A.c,emissiveIntensity:1.8});sph(0.02,led,g,0.13,0.01,0.12);return led;});
  const apL=WAP.map(A=>{const o=tag('','lbl ap');o.element.style.setProperty('--c',A.css);o.position.copy(A.p).add(new V3(0,0.48,0));sc.add(o);return o;});
  /* signal rings, clipped to the room */
  const clip=[new THREE.Plane(new V3(1,0,0),4),new THREE.Plane(new V3(-1,0,0),4),new THREE.Plane(new V3(0,0,1),3),new THREE.Plane(new V3(0,0,-1),3)];
  const ripples=[];WAP.forEach((A,i)=>{for(let k=0;k<3;k++){const m=new THREE.Mesh(new THREE.RingGeometry(0.96,1,80),new THREE.MeshBasicMaterial({color:A.c,transparent:true,depthWrite:false,side:THREE.DoubleSide,clippingPlanes:clip}));m.rotation.x=-PI/2;m.position.set(A.p.x,0.02+i*0.003,A.p.z);m.userData.o=k/3;sc.add(m);ripples.push(m);}});
  /* AP to robot beams */
  const beams=WAP.map(A=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,10),new THREE.MeshBasicMaterial({color:A.c,transparent:true,opacity:.75,depthWrite:false}));sc.add(m);return m;});
  /* survey pins, serpentine order */
  const pins=[];
  for(let Y=1;Y<=5;Y++){const xs=[1,2,3,4,5,6,7];if(Y%2===0)xs.reverse();for(const X of xs){const x=X-4,z=Y-3;if(WFURN.some(([a,b,c,d])=>x>a-0.15&&x<b+0.15&&z>c-0.15&&z<d+0.15))continue;
    const g=grp(sc,x,0,z);const mat=new THREE.MeshStandardMaterial({color:0x9fb8ad,roughness:.5});cyl(0.012,0.012,0.3,mat,g,0,0.15,0,8);const head=sph(0.055,mat,g,0,0.32,0);
    const l=tag('','lbl pin');l.position.set(0,0.52,0);l.visible=false;g.add(l);
    const fp=[0,1,2].map(i=>{let s=0;for(let k=0;k<20;k++)s+=wRssi(i,x,z)+wNoise(2.5);return Math.round(s/20);});
    pins.push({X,Y,x,z,g,mat,head,l,fp,done:true});}}
  /* reference point fingerprints: three bars per post, a stronger signal makes a taller bar */
  const barG=new THREE.BoxGeometry(0.07,1,0.07);const barM=WAP.map(A=>new THREE.MeshStandardMaterial({color:A.c,emissive:A.c,emissiveIntensity:.3,roughness:.5}));
  const bh=r=>clamp((r+90)/55,0.04,1)*0.55;
  pins.forEach(p=>{p.bars=grp(p.g,0,0.4,0);p.fp.forEach((f,i)=>{const b=new THREE.Mesh(barG,barM[i]);b.position.set((i-1)*0.085,bh(f)/2,0);b.scale.y=bh(f);b.castShadow=true;p.bars.add(b);});});
  const liveBars=grp(sc);const lbars=[0,1,2].map(i=>{const b=new THREE.Mesh(barG,barM[i]);b.scale.x=b.scale.z=1.5;b.position.x=(i-1)*0.12;liveBars.add(b);return b;});
  const liveTag=tag('live reading','lbl sm');liveTag.position.set(0,0.82,0);liveBars.add(liveTag);
  /* patrol route, true path and the trail of WiFi estimates */
  const PATROL=[[-2.4,-1.35],[0.3,-1.3],[2.6,-1.85],[2.4,0.6],[1.7,2.15],[-0.3,0.4],[-1.5,0.6],[-1.5,2.4],[-3.3,2.2],[-3.0,0.1]].map(([x,z])=>new V3(x,0,z));
  const pathLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints([...PATROL,PATROL[0]].map(q=>new V3(q.x,0.025,q.z))),new THREE.LineDashedMaterial({color:GREEN,dashSize:0.18,gapSize:0.12}));pathLine.computeLineDistances();sc.add(pathLine);
  const TR=60,trPos=new Float32Array(TR*3),trG=new THREE.BufferGeometry();trG.setAttribute('position',new THREE.BufferAttribute(trPos,3));trG.setDrawRange(0,0);
  const trail=new THREE.Points(trG,new THREE.PointsMaterial({color:0xffd84a,size:0.1,sizeAttenuation:true,depthWrite:false}));sc.add(trail);let trN=0,patrol=false,errSum=0,errN=0;
  /* estimate marker + lines to the 3 closest spots */
  const estG=grp(sc);const yel=0xffd84a;
  const er=new THREE.Mesh(new THREE.RingGeometry(0.26,0.34,48),new THREE.MeshBasicMaterial({color:yel,side:THREE.DoubleSide,depthWrite:false}));er.rotation.x=-PI/2;er.position.y=0.035;estG.add(er);
  const ed=new THREE.Mesh(new THREE.CircleGeometry(0.26,48),new THREE.MeshBasicMaterial({color:yel,transparent:true,opacity:.3,depthWrite:false}));ed.rotation.x=-PI/2;ed.position.y=0.03;estG.add(ed);
  const kl=[0,1,2].map(()=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(0.014,0.014,1,6),new THREE.MeshBasicMaterial({color:yel}));sc.add(m);return m;});
  const trueR=new THREE.Mesh(new THREE.RingGeometry(0.3,0.36,48),new THREE.MeshBasicMaterial({color:GREEN,side:THREE.DoubleSide,depthWrite:false}));trueR.rotation.x=-PI/2;sc.add(trueR);
  /* robot */
  const g1=makeG1(v.envTex);sc.add(g1.root);
  const R={pos:new V3(WSPOTS[0][1],0,WSPOTS[0][2]),head:PI*0.1,th:PI*0.1,ph:0,gait:0,speed:1.1};
  /* phone app preview: 1 unit = 10 cm */
  const am=$('#wfAppMap'),at=$('#wfAppTxt');
  const fr=([a,b,c,d],f)=>`<rect x="${(a+4)*10}" y="${(c+3)*10}" width="${(b-a)*10}" height="${(d-c)*10}" rx="1.5" fill="${f}"/>`;
  am.innerHTML=`<rect x="0" y="0" width="80" height="60" rx="2" fill="none" stroke="#56636d" stroke-width="1"/>${[0,1,2,3].map(i=>fr(WFURN[i],'#3d4b56')).join('')}<text x="16" y="5" font-size="3.4" fill="#8fa0ab" text-anchor="middle">couch</text><text x="66" y="4.5" font-size="3.4" fill="#8fa0ab" text-anchor="middle">kitchen</text><text x="71" y="52" font-size="3.4" fill="#8fa0ab" text-anchor="middle">bed</text>${WAP.map(A=>`<circle cx="${(A.p.x+4)*10}" cy="${(A.p.z+3)*10}" r="1.8" fill="${A.css}"/>`).join('')}<circle id="wfAppU" r="10" fill="#2fbf8f" fill-opacity=".18" stroke="#2fbf8f" stroke-opacity=".5" stroke-width=".5"/><circle id="wfAppR" r="2.4" fill="#2fbf8f" stroke="#fff" stroke-width=".8"/>`;
  const aU=$('#wfAppU'),aR=$('#wfAppR');
  /* ---------- five steps ---------- */
  const WSTEP=[
   {t:'Routers send signals',c:'Three routers each send a beacon about 10 times a second.'},
   {t:'Save reference points',c:'The robot walks the room once and saves 3 signal strengths at every post (A).'},
   {t:'Read the live signal',c:'Wherever it stands, it measures the same 3 signals: its live bars.'},
   {t:'Find the closest posts',c:'Square difference to every post (B). The 3 smallest turn yellow. Tap any post.'},
   {t:'Put it on the map',c:'A weighted average of those 3 posts is the location (C). Here it lands about 1 m off.'}
  ];
  const stepsEl=$('#wfSteps'),cap=$('#wfCap'),playB=$('#wfPlay'),appEl=$('#wfStage .wfapp');
  stepsEl.innerHTML=WSTEP.map((S,i)=>`<button class="tab" role="tab" type="button" data-w="${i}" aria-selected="false"><i>${i+1}</i><span>${S.t}</span></button>`).join('');
  const estL=tag('WiFi estimate','lbl est');estL.position.set(0,0.02,0.5);estG.add(estL);
  let step=-1,playing=false,stepT=0,surveyDone=false,route=null,ri=0,pause=0,scanT=0,last3=[];
  const live=[-60,-60,-60],buf=[[],[],[]];const est=new V3(),estT=new V3();
  const xy=q=>`(${(q.x+4).toFixed(1)}, ${(q.z+3).toFixed(1)})`;
  /* the math: fingerprints, square difference, weighted average */
  let sel=null,lastSaved=null;
  const inkC=dark?0xffffff:0x101418;
  const selRing=new THREE.Mesh(new THREE.RingGeometry(0.17,0.22,40),new THREE.MeshBasicMaterial({color:inkC,side:THREE.DoubleSide,depthWrite:false}));selRing.rotation.x=-PI/2;selRing.visible=false;sc.add(selRing);
  const cmpL=new THREE.Mesh(new THREE.CylinderGeometry(0.008,0.008,1,6),new THREE.MeshBasicMaterial({color:inkC,transparent:true,opacity:.75,depthWrite:false}));cmpL.visible=false;sc.add(cmpL);
  const cNear=new THREE.Color(0xff8a2a),cFar=new THREE.Color(0x9fb8ad);
  function match(){
    const done=pins.filter(p=>p.done);
    done.forEach(p=>{p.sq=p.fp.map((f,i)=>(live[i]-f)**2);p.d=Math.sqrt(p.sq[0]+p.sq[1]+p.sq[2]);});
    const all=[...done].sort((a,b)=>a.d-b.d);
    last3=all.slice(0,3).map(p=>({p,d:p.d}));let wx=0,wz=0,ws=0;for(const m of last3){const w=1/Math.max(m.d,0.5);wx+=w*m.p.x;wz+=w*m.p.z;ws+=w;}if(ws)estT.set(wx/ws,0,wz/ws);
    const hl=step>=3,dmin=all.length?all[0].d:0,dmax=all.length?all[all.length-1].d:1;
    pins.forEach(p=>{const top=hl&&last3.some(m=>m.p===p),isSel=step>=2&&p===sel;
      if(top)p.mat.color.setHex(yel);else if(hl&&p.done)p.mat.color.lerpColors(cNear,cFar,Math.pow(clamp((p.d-dmin)/Math.max(1,dmax-dmin),0,1),0.6));else p.mat.color.setHex(0x9fb8ad);
      p.head.scale.setScalar(top?1.8:isSel?1.6:1);p.bars.scale.setScalar(top||isSel?1.25:1);
      const sl=top||isSel;p.l.visible=sl;if(sl)p.l.element.textContent='d '+p.d.toFixed(1);});
  }
  const calcEl=$('#wfCalc'),wcRef=$('#wcRef'),wcSq=$('#wcSq'),wcAvg=$('#wcAvg');
  const mn=x=>(x<0?'\u2212':'')+Math.abs(Math.round(x));
  const par=x=>x<0?`(${mn(x)})`:mn(x);
  const rv=(i,x)=>`<span class="rv" style="--c:${WAP[i].css}">${mn(x)}</span>`;
  const pxy=p=>`(${p.X}, ${p.Y})`;
  function renderCalc(){
    if(!calcEl)return;
    const act=step===1||step===2?0:step===3?1:step===4?2:-1;
    calcEl.querySelectorAll('.cc').forEach((c,k)=>{c.classList.toggle('on',k===act);c.classList.toggle('off',step<1||(k===1&&step<2)||(k===2&&step<3));});
    const P=step===1?lastSaved:(step>=2?(sel||(last3[0]&&last3[0].p)):null);
    let a='<p class="fx">R = [AP1, AP2, AP3] in dBm,<br>saved once at every post</p>';
    if(P)a+=`<div class="vr"><span class="k">Post ${pxy(P)} m</span>${P.fp.map((f,i)=>rv(i,f)).join('')}</div>`;
    if(step>=2)a+=`<div class="vr"><span class="k">Live L</span>${live.map((f,i)=>rv(i,f)).join('')}</div>`;
    if(step===1)a+=`<p class="mut">${pins.filter(p=>p.done).length} of ${pins.length} posts saved</p>`;
    else if(step<1)a+='<p class="mut">Saved in step 2.</p>';
    else a+=`<p class="mut">${sel?'The post you tapped.':'Best match. Tap any post.'}</p>`;
    wcRef.innerHTML=a;
    let b='<p class="fx">d = √[(L₁−R₁)² + (L₂−R₂)² + (L₃−R₃)²]</p>';
    if(step>=2&&P&&P.sq){b+=[0,1,2].map(i=>`<div class="sq"><b style="--c:${WAP[i].css}">${WAP[i].n}</b><span>(${mn(live[i])} − ${par(P.fp[i])})²</span><em>${P.sq[i]}</em></div>`).join('');
      const sum=P.sq[0]+P.sq[1]+P.sq[2];b+=`<div class="tot">d = √${sum} = <b>${Math.sqrt(sum).toFixed(1)}</b></div>`;}
    else b+='<p class="mut">Needs the live reading (step 3).</p>';
    wcSq.innerHTML=b;
    let c='<p class="fx">w = 1/d<br>location = Σ w·(x, y) / Σ w</p>';
    if(step>=3&&last3.length){const ws=last3.map(m=>1/Math.max(m.d,0.5));
      c+='<table><tr><th>Post</th><th>d</th><th>w</th></tr>'+last3.map((m,k)=>`<tr${m.p===sel?' class="s"':''}><td>${pxy(m.p)}</td><td>${m.d.toFixed(1)}</td><td>${ws[k].toFixed(3)}</td></tr>`).join('')+'</table>';
      c+=`<p class="res">= <span>${xy(estT)} m</span></p>`;}
    else c+='<p class="mut">Uses the 3 smallest d (step 4).</p>';
    wcAvg.innerHTML=c;
  }
  function scan(){
    for(let i=0;i<3;i++){buf[i].push(wRssi(i,R.pos.x,R.pos.z)+wNoise(2.5));if(buf[i].length>5)buf[i].shift();live[i]=Math.round(buf[i].reduce((a,b)=>a+b,0)/buf[i].length);}
    lbars.forEach((b,i)=>{const h=bh(live[i]);b.scale.y=h;b.position.y=h/2;});
    apL.forEach((o,i)=>{o.element.innerHTML=step===2?`<i>${WAP[i].n}</i>${live[i]} dBm`:`<i>${WAP[i].n}</i>`;});
    if(step>=2)match();
    if(step>=3){
      if(step===4){const k=trN%TR;trPos[k*3]=estT.x;trPos[k*3+1]=0.05;trPos[k*3+2]=estT.z;trN++;trG.setDrawRange(0,Math.min(trN,TR));trG.attributes.position.needsUpdate=true;}
      at.innerHTML=`<b>Robot in the living room</b>${xy(estT)} m · new fix every 0.5 s`;}
    renderCalc();
  }
  function walkTo(list,speed,loop){route=list.map(q=>q.clone());ri=0;R.speed=speed;patrol=!!loop;}
  function setStep(i){
    step=i;stepT=0;if(i<2)sel=null;if(i===1)lastSaved=null;
    stepsEl.querySelectorAll('[data-w]').forEach(b=>b.setAttribute('aria-selected',+b.dataset.w===i?'true':'false'));
    cap.innerHTML=`<b>${i+1}. ${WSTEP[i].t}</b><span>${WSTEP[i].c}</span>`;
    const showPins=i>=1;
    if(i===1){surveyDone=false;pins.forEach(p=>{p.done=false;p.g.visible=false;});walkTo(pins.map(p=>new V3(p.x,0,p.z)),reduce?20:3.6,false);pause=0;}
    else{pins.forEach(p=>{p.done=true;p.g.visible=showPins;});}
    if(i===0)walkTo([new V3(WSPOTS[2][1],0,WSPOTS[2][2])],1.1,false);
    if(i===2||i===3)walkTo([new V3(WSPOTS[3][1],0,WSPOTS[3][2])],1.1,false);
    if(i===4){walkTo(PATROL,0.9,true);let b=0;route.forEach((q,k)=>{if(q.distanceTo(R.pos)<route[b].distanceTo(R.pos))b=k;});ri=b;trN=0;trG.setDrawRange(0,0);}
    liveBars.visible=i>=2;estG.visible=i>=3;kl.forEach(m=>m.visible=i>=3);trail.visible=pathLine.visible=i===4;trueR.visible=i===4;
    appEl.style.display=i===4?'':'none';
    for(let k=0;k<6;k++)scan();est.copy(estT);
  }
  function setPlay(p){playing=p;playB.textContent=p?'Pause':(step===4?'Replay':'Play');playB.setAttribute('aria-pressed',p?'true':'false');}
  playB.addEventListener('click',()=>{if(playing){setPlay(false);return;}if(step===4||step<0)setStep(0);setPlay(true);});
  stepsEl.addEventListener('click',e=>{const b=e.target.closest('[data-w]');if(!b)return;setPlay(false);setStep(+b.dataset.w);});
  /* tap the floor to move the robot (steps 3 to 5) */
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),fl=new THREE.Plane(new V3(0,1,0),0),hit=new V3();let down=null;
  const cvs=v.renderer.domElement;
  function freeSpot(x,z){x=clamp(x,-3.7,3.7);z=clamp(z,-2.7,2.7);const m=0.3;
    for(const [a,b,c,d] of WFURN){if(x>a-m&&x<b+m&&z>c-m&&z<d+m){const opts=[[x-(a-m),'x',a-m],[(b+m)-x,'x',b+m],[z-(c-m),'z',c-m],[(d+m)-z,'z',d+m]].filter(o=>o[1]==='x'?Math.abs(o[2])<=3.7:Math.abs(o[2])<=2.7).sort((p,q)=>p[0]-q[0]);if(opts.length){if(opts[0][1]==='x')x=opts[0][2];else z=opts[0][2];}}}
    return [x,z];}
  const pickPin=(cx,cy)=>{const r=cvs.getBoundingClientRect(),cam=v.renderCam||v.camera;let best=null,bd=26;for(const p of pins){if(!p.g.visible)continue;_w.set(p.x,0.5,p.z).project(cam);const dd=Math.hypot((_w.x+1)/2*r.width+r.left-cx,(1-_w.y)/2*r.height+r.top-cy);if(dd<bd){bd=dd;best=p;}}return best;};
  cvs.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  cvs.addEventListener('pointerup',e=>{if(!down)return;const mv=Math.hypot(e.clientX-down[0],e.clientY-down[1]);down=null;if(mv>6||step<2)return;
    const pp=pickPin(e.clientX,e.clientY);if(pp){sel=pp===sel?null:pp;match();renderCalc();return;}
    const r=cvs.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,v.renderCam||v.camera);
    if(ray.ray.intersectPlane(fl,hit)&&Math.abs(hit.x)<4.2&&Math.abs(hit.z)<3.2){const [x,z]=freeSpot(hit.x,hit.z);setPlay(false);walkTo([new V3(x,0,z)],1.1,false);}});
  const tgt=new V3(0,0.75,0.35);v.controls.target.copy(tgt);v.controls.minPolarAngle=0.35;v.controls.maxPolarAngle=1.3;v.controls.minAzimuthAngle=-1.1;v.controls.maxAzimuthAngle=1.1;
  v.onResize=()=>{const k=Math.max(1,1.5/v.camera.aspect);v.camera.position.copy(tgt).add(new V3(1.3,5.8,8.7).multiplyScalar(k));v.controls.update();};v.fit();
  R.pos.set(WSPOTS[2][1],0,WSPOTS[2][2]);setStep(0);setPlay(false);
  let started=false;v.onVisible=vis=>{if(vis&&!started){started=true;setPlay(true);}if(!vis&&playing)setPlay(false);};
  const DUR=[5,0,5.5,6,0];
  const _a=new V3(),_b=new V3();
  v.update=(dt,t)=>{
    let moving=false;
    if(route){const T=route[ri];const dx=T.x-R.pos.x,dz=T.z-R.pos.z,d=Math.hypot(dx,dz);
      if(pause>0)pause-=dt;
      else if(d>0.03){const st=Math.min(d,R.speed*dt);R.pos.x+=dx/d*st;R.pos.z+=dz/d*st;R.ph+=st*7.8;moving=true;R.th=Math.atan2(dx,dz);}
      else{if(step===1){const p=pins[ri];if(p){p.done=true;p.g.visible=true;p.mat.color.setHex(GREEN);pause=reduce?0:0.12;lastSaved=p;renderCalc();}}
        ri++;if(ri>=route.length){if(patrol)ri=0;else{route=null;if(step===1){surveyDone=true;pins.forEach(p=>p.mat.color.setHex(0x9fb8ad));}}}}}
    stepT+=dt;
    if(playing){const D=DUR[step];if(step===1?(surveyDone&&stepT>1):(D&&stepT>D)){if(step<4)setStep(step+1);if(step===4)setPlay(false);}}
    R.gait+=((moving?1:0)-R.gait)*(1-Math.exp(-dt*8));R.head=lerpAngle(R.head,R.th,1-Math.exp(-dt*7));
    applyG1(g1,GSTAND,reduce?0:R.ph,R.gait);g1.root.position.copy(R.pos);g1.root.rotation.y=R.head;g1.glow.emissiveIntensity=1.2+0.4*Math.sin(t*3);
    trueR.position.set(R.pos.x,0.04,R.pos.z);
    scanT+=dt;if(scanT>0.5){scanT=0;scan();}
    est.lerp(estT,1-Math.exp(-dt*4));estG.position.set(est.x,0,est.z);{const ax=((est.x+4)*10).toFixed(1),ay=((est.z+3)*10).toFixed(1);aR.setAttribute('cx',ax);aR.setAttribute('cy',ay);aU.setAttribute('cx',ax);aU.setAttribute('cy',ay);}
    if(step>=3)last3.forEach((m,k)=>{_a.set(est.x,0.04,est.z);_b.set(m.p.x,0.04,m.p.z);orient(kl[k],_a,_b);});
    g1.head.getWorldPosition(_w);liveBars.position.set(_w.x,_w.y+0.36,_w.z);_w.y+=0.24;
    {const sp=step>=2?(sel||(step>=3&&last3[0]?last3[0].p:null)):null;cmpL.visible=!!sp;selRing.visible=!!sel&&step>=2;if(sp){selRing.position.set(sp.x,0.03,sp.z);_b.set(sp.x,0.72,sp.z);_a.copy(liveBars.position);_a.y+=0.3;orient(cmpL,_a,_b);}}
    beams.forEach((m,i)=>{m.visible=step!==1;orient(m,WAP[i].p,_w);const s=clamp((live[i]+85)/45,0,1);m.scale.x=m.scale.z=0.006+0.03*s;});
    const showR=step===0&&!reduce;ripples.forEach(m=>{m.visible=showR;if(!showR)return;const p=(t*0.45+m.userData.o)%1;m.scale.setScalar(0.3+p*7);m.material.opacity=0.55*(1-p);});
    leds.forEach((l,i)=>{l.emissiveIntensity=reduce?1.8:1.2+1.2*Math.max(0,Math.sin(t*10+i*2));});
  };
}

/* ================= ARCHITECTURES ================= */
const PAST={
 fallplan:{tab:'Fall model plan',t:'Fall detection: pre-train, fine-tune, deploy',sum:'About 6 weeks to a working vision camera, and 2 more to run the same model on the G1.',cols:['Data · wk 1-2','Pre-trained · wk 2-3','Fine-tune · wk 3-5','Test · wk 5-6','Deploy · wk 6-8'],
  n:[['pub',0,'Public falls','UR Fall, Le2i, UP-Fall, NTU','cloud'],['syn',0,'Synthetic falls','Isaac Sim, every light','cam'],['coco',1,'Pose model','RTMPose, pre-trained on COCO','brain'],['ntu',1,'Action model','ST-GCN, pre-trained on NTU RGB+D','brain'],['ft',2,'Fine-tune','falls vs sit, lie, bend','chip'],['aug',2,'Augment','speed, angle, missing joints','rules'],['eval',3,'Test per light','recall, false alarms per day','rules'],['cam',4,'Vision camera','TensorRT on Jetson, 15 fps','cam'],['g1',4,'G1 humanoid','ROS 2 node on Orin','robot']],
  e:[['pub','coco'],['syn','coco'],['pub','ntu'],['syn','ntu'],['coco','ft'],['ntu','ft'],['aug','ft'],['ft','eval'],['eval','cam'],['eval','g1']]},
 zrmap:{tab:'z/R Map IoT',t:'z/R Map: IoT edge to headset (built)',sum:'Python services plus Unity GPU rendering cut sensor-to-headset latency 40%. Four VR users at 90 FPS.',cols:['Sense','Edge','Cloud','Services','Headset'],
  n:[['sens',0,'Cisco IoT sensors','LoRaWAN, live data','radar'],['gw',1,'LoRaWAN gateway','edge uplink','chip'],['hub',2,'Azure IoT Hub','MQTT ingest','cloud'],['fn',2,'Azure Functions + SQL','transform, store','cloud'],['py',3,'Python service','process locations','brain'],['api',3,'Middleware API','last-known-good cache','rules'],['quest',4,'Unity on Meta Quest','digital twin, multiplayer','phone'],['marco',4,'Marco voice avatar','Azure speech, LLM + RAG','voice']],
  e:[['sens','gw'],['gw','hub'],['hub','fn'],['fn','py'],['py','api'],['api','quest'],['api','marco']]},
 vuzix:{tab:'Smart glasses',t:'Vuzix smart glasses: vision on your face (built)',sum:'Built on a PC webcam, then a phone, then the glasses. Detection every few frames keeps the hologram at 90 FPS.',cols:['Camera','On device','Models','Display'],
  n:[['cam',0,'Glasses camera','PC, then phone, then glasses','cam'],['cv',1,'OpenCV pipeline','detect every few frames','chip'],['det',2,'Face + object detection','OpenCV','brain'],['rec',2,'Face recognition','ResNet embeddings','brain'],['ui',3,'Hologram UI','90 FPS on the glasses','phone']],
  e:[['cam','cv'],['cv','det'],['det','rec'],['det','ui'],['rec','ui']]},
 mind:{tab:'VR teleop',t:'MindHome: hands drive real robots (built)',sum:'Under 30 ms input to display, vibration back to the gloves, and the teleop data trained a robot task.',cols:['Operator','Headset','Bridge','Robots'],
  n:[['hand',0,'Hand tracking','OpenXR on Quest','hand'],['glove',0,'Haptic gloves','ESP32, vibration','hand'],['unity',1,'Unity app','C#, robot video','phone'],['cpp',2,'Native C++ plugin','P/Invoke, own thread','chip'],['ros',2,'ROS','commands + state','rules'],['ur',3,'UR arms','retargeted hand poses','robot'],['dog',3,'Unitree quadruped','teleop + data','robot']],
  e:[['hand','unity'],['glove','unity'],['unity','cpp'],['cpp','ros'],['ros','ur'],['ros','dog']]},
 dinex:{tab:'Dinex 3D',t:'Dinex: photos to 3D tours (built)',sum:'Full camera registration at 0.73 px reprojection error, then Gaussian splat tours on web and mobile.',cols:['Capture','Reconstruct','Train','Serve'],
  n:[['ph',0,'Phone capture','photos and video','cam'],['sfm',1,'COLMAP','camera poses, 0.73 px','chip'],['gs',2,'Gaussian splatting','Nerfstudio on GPU','brain'],['web',3,'3D tour','React, web + mobile','phone']],
  e:[['ph','sfm'],['sfm','gs'],['gs','web']]}
};
function initArchViewer(){
  const host=$('#arCv');const v=makeView(host,{env:true,fov:30});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,1.0));const d=new THREE.DirectionalLight(0xffffff,1.8);d.position.set(4,10,6);d.castShadow=true;d.shadow.mapSize.set(2048,2048);Object.assign(d.shadow.camera,{left:-11,right:11,top:7,bottom:-7});sc.add(d);
  const G=grp(sc),PK=[];let cur='fallplan',W=18;const tabs=$('#arTabs'),sum=$('#arSum');
  const title=grp(sc,0,0.2,-4.9);
  tabs.innerHTML=Object.entries(PAST).map(([k,p],i)=>`<button class="tab" role="tab" type="button" data-k="${k}" aria-selected="${k===cur}"><i>${i+1}</i>${p.tab}</button>`).join('');
  function place(){const k=Math.max(1,1.7/v.camera.aspect)*Math.max(0.7,W/18);const t=new V3(0,-0.2,0.4);v.camera.position.copy(t).add(new V3(0,12,13.5).multiplyScalar(k));v.controls.target.copy(t);v.controls.update();}
  function sel(k){cur=k;tabs.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-selected',b.dataset.k===k?'true':'false'));const P=PAST[k];W=archBuild(G,PK,P,P.cols).W;
    clearGroup(title);const tt=text3d(P.t,{size:0.36,depth:0.08});tt.rotation.x=-0.45;title.add(tt);sum.innerHTML=`<b>${P.tab}</b>${P.sum}`;place();}
  tabs.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b)sel(b.dataset.k);});
  v.onResize=()=>place();v.controls.minAzimuthAngle=-0.8;v.controls.maxAzimuthAngle=0.8;v.controls.minPolarAngle=0.3;v.controls.maxPolarAngle=1.25;
  sel(cur);
  v.update=(dt,t)=>{G.children.forEach(c=>{if(c.userData.spin&&!reduce)c.rotation.y+=dt*0.8;});PK.forEach(p=>p.p.position.copy(p.cv.getPoint(reduce?p.o:(t*0.3+p.o)%1)));};
}

/* ================= HOW I BUILT THE FALL MONITOR ================= */
const LBLC={standing:0x3ddc84,sitting:0x39b7ff,bending:0xffd23f,sleeping:0xd65bff,fall:0xff3b30};
const VSNIPS=[{"key": "urfd", "file": "eval_urfd.py", "fn": "load_labels() and the clip loop", "code": "def load_labels(d):\n    lab = defaultdict(dict)\n    for name in (\"urfall-cam0-falls.csv\", \"urfall-cam0-adls.csv\"):\n        for row in csv.reader(open(os.path.join(d, name))):\n            lab[row[0]][int(row[1])] = int(row[2])\n    return lab\n...\nrgb = np.ascontiguousarray(frame[:, 320:])\nres = mon.process(rgb, idx / fps)\n...\ngt = labels[name].get(idx)\nif gt is not None:\n    conf[(kind, gt)][pred] += 1"}, {"key": "pose", "file": "activity_monitor.py", "fn": "ActivityMonitor", "code": "self.pose = YOLO(pose_weights, task=\"pose\")\n...\nself.kw = dict(persist=True, conf=conf, imgsz=imgsz, device=device, tracker=\"bytetrack.yaml\", verbose=False)\n...\nres = self.pose.track(bgr, **self.kw)[0]\n...\nids = b.id.int().cpu().numpy() if b.id is not None else -np.arange(1, len(xyxy) + 1)\nkxy = k.xy.cpu().numpy()\nkcf = k.conf.cpu().numpy() if k.conf is not None else np.ones(kxy.shape[:2])\nfor i in range(len(xyxy)):\n    p3 = self._lift(kxy[i], kcf[i], depth_m, intr, T_base_cam)\n    feats = compute_features(xyxy[i], kxy[i], kcf[i], self.cfg, p3, up2, self.furniture, bgr.shape[0])\n    raw = classify(feats, self.cfg)\n    label, score = self.smoother.update(int(ids[i]), t, raw)"}, {"key": "lift", "file": "activity_monitor.py", "fn": "ActivityMonitor._lift()", "code": "cam = {}\nfor i in range(len(kxy)):\n    if kc[i] < self.cfg.kp_conf_min:\n        continue\n    z = sample_depth(depth_m, kxy[i][0], kxy[i][1], radius=3)\n    if z > 0:\n        cam[i] = deproject(intr, kxy[i][0], kxy[i][1], z)\ntorso = [cam[i][2] for i in (L_SH, R_SH, L_HIP, R_HIP) if i in cam]\nif len(torso) < 2:\n    return None\nzref = float(np.median(torso))\n# keypoints whose depth hit the wall behind the silhouette edge: drop\ncam = {i: p for i, p in cam.items() if abs(p[2] - zref) < 0.6}\nR, t = T_base_cam[:3, :3], T_base_cam[:3, 3]\nreturn {i: R @ p + t for i, p in cam.items()}"}, {"key": "label", "file": "activity.py", "fn": "classify() and TrackState.update()", "code": "torso = f.torso_deg if f.torso_deg is not None else 0.0\nlying = torso >= cfg.lying_torso_deg\n...\nif lying:\n    if f.three_d and f.torso_h is not None:\n        return \"fall\" if f.torso_h < cfg.floor_lying_max_m else \"sleeping\"\n    return \"sleeping\" if (f.seat or f.on) in (\"couch\", \"bed\") else \"fall\"\n...\n# 'fall' only after lying on the floor for fall_confirm_s (until then keep the current label)\nif raw == \"fall\":\n    self.floor_since = self.floor_since if self.floor_since is not None else t\n    if t - self.floor_since < cfg.fall_confirm_s:\n        raw = self.label if self.label != \"unknown\" else \"bending\"   # new track: going down"}, {"key": "test", "file": "eval_urfd.py", "fn": "main()", "code": "if args.split == \"test\":\n    clips = [c for c in clips if int(os.path.basename(c).split(\"-\")[1]) % 2 == 0]\n...\nfl, adl = conf[(\"fall\", 1)], conf[(\"adl\", -1)] + conf[(\"fall\", -1)]\nrec = fl[\"fall\"] / max(1, sum(fl.values()))\nfa = adl[\"fall\"] / max(1, sum(adl.values()))\n...\nprint(f\"clips: falls detected {sum(r['fall_frames'] > 0 for r in fc)}/{len(fc)}, \"\n      f\"ADL clips with a 'fall' {sum(r['fall_frames'] > 0 for r in ac)}/{len(ac)}\")"}, {"key": "objects", "file": "activity.py · activity_monitor.py", "fn": "ActivityConfig and the furniture memory", "code": "# activity.py\nFURNITURE = {56: \"chair\", 57: \"couch\", 59: \"bed\"}  # COCO detection classes\n...\n# 2D lying rule, fitted on UR Fall (URFD) cam0 clips 2026-12-05: odd clips to tune, even clips to test\n# (test: 96.5% of lying frames caught, 0.8% of not-lying frames flagged, person found)\nlying_aspect_2d: float = 0.85     # box width / height above this -> lying (unless cut off at the top)\nlying_kp_span_2d: float = 1.10    # keypoint vertical / horizontal spread below this -> lying\n\n# activity_monitor.py\nself._furn_mem = [m for m in self._furn_mem if t - m[\"last\"] <= self.furniture_keep_s]\nself.furniture = [(m[\"name\"], m[\"box\"], m[\"conf\"]) for m in self._furn_mem if m[\"hits\"] >= 3]\n...\nif self._camera_moved(T_base_cam):\n    self._furn_mem, self.furniture = [], []"}, {"key": "dash", "file": "dashboard.py", "fn": "Dashboard._make_app()", "code": "@app.get(\"/stream.mjpg\")\n...\n@app.get(\"/api/events\")\ndef events():\n    return jsonify(self.hub.list())\n\n@app.post(\"/api/events/<eid>/ack\")\ndef ack(eid):\n    ev = self.hub.acknowledge(eid)\n    return jsonify(ev) if ev else (jsonify(error=\"no such open event\"), 404)\n\n@app.post(\"/api/robot/<cmd>\")\ndef robot_cmd(cmd):\n    if self.robot is None or cmd not in (\"stop\", \"home\"):\n        abort(404)\n    self.robot.stop() if cmd == \"stop\" else self.robot.home(\"dashboard\")"}, {"key": "alert", "file": "events.py · activity_monitor.py · robot_link.py", "fn": "EventHub, Notifier and RobotLink", "code": "# events.py: a new fall opens one event\nif lab == \"fall\" and self.prev_label.get(pid) != \"fall\" \\\n        and t - self.last_event_t.get(pid, -1e9) > self.cooldown_s:\n    self._open_event(p, t, annotated_bgr)\n\n# activity_monitor.py: each listener gets it\nhub.subscribe(robot.on_event)\n...\nhub.subscribe(notifier.on_event)\n\n# robot_link.py: 3D torso to the UR5e\nrcfg[\"dry_run\"] = mode != \"armed\"\n...\npos = ev.get(\"position_base\")\n...\nself.responder.submit(fe)"}];
const VGH='https://github.com/ZaidKamil1574/camera-detection-fall';
const BSTEPS=[
 {k:"urfd",sn:"Import UR Fall",n:"Import UR Fall",s:"70 labelled fall clips",a:"I imported 70 clips from the UR Fall Detection dataset, which is free online: 30 falls and 40 everyday activities like sitting down or lying on a bed. Every frame has a label, so the clips are used to tune and test each step after this.",d:["Each frame says: not lying, falling, or lying", "Lying on a bed or sofa should not count as a fall"]},
 {k:"pose",sn:"Body points",n:"Body points",s:"Finding each person",a:"A pose model (YOLO) on the Jetson finds each person and marks 17 points on the body, like the head, hips and knees. Each person keeps the same ID from frame to frame.",d:["Works with several people at once", "About 9 to 15 frames a second"]},
 {k:"lift",sn:"Depth to 3D",n:"Depth to 3D",s:"Measuring real height",a:"The camera measures how far away each body point is. Since the camera position on the arm is known, those points turn into real heights above the floor.",d:["Points that land on the wall behind the person are thrown out", "No depth? It falls back to the flat 2D image"]},
 {k:"label",sn:"Labels",n:"Labels",s:"Five labels from simple rules",a:"Simple rules give each person one of five labels. Lying less than 35 cm above the floor is a fall. Lying higher, on a couch or bed, is sleeping.",d:["A fall shows only after half a second on the floor", "Labels are smoothed so they do not flicker"]},
 {k:"test",sn:"Test",n:"Test on UR Fall",s:"Checking every frame",a:"Every clip runs through the system, and each answer is checked against the frame label. The first run caught only 2 of 10 falls, because people lying flat were hard to see in the small clips.",d:["Half the clips to tune, the other half kept aside to test"]},
 {k:"objects",sn:"Refit + objects",n:"Refit with reference objects",s:"Using the furniture",a:"The lying rule was adjusted and checked on unseen clips: 96.5% of lying frames caught, 0.8% false alarms. A second detector finds chairs, couches and beds to tell sitting and sleeping apart from a fall.",d:["On a chair: sitting. On a bed: sleeping. On the floor: fall", "Full test on the flat 2D video only: 8 of 15 new falls caught"]},
 {k:"dash",sn:"Dashboard",n:"Dashboard",s:"Live view in the browser",a:"A web page on the Jetson shows the live view, each person’s label, and every fall with a short video. Buttons stop the robot or send it home.",d:["Acknowledge a fall with one click", "Stop robot and Send home buttons"]},
 {k:"alert",sn:"Alerts + robot",n:"Alerts and robot",s:"Alert people, move the camera",a:"A confirmed fall saves a 10 second video and sends one alert, like a pop-up, text or phone notification. The robot arm gets the person’s position and turns the camera toward them.",d:["One alert per fall, so no spam", "Tested in dry-run: the arm plans the move but does not move"]}
];
function kpOf(pose){const r=makePerson();applyPerson(r,pose);r.root.updateMatrixWorld(true);return r.kp.map(o=>o.getWorldPosition(new V3()));}
function clipCardTex(kind){
  const c=document.createElement('canvas');c.width=256;c.height=184;const x=c.getContext('2d');
  x.fillStyle='#10161b';x.fillRect(0,0,256,184);x.fillStyle='#1d2730';x.fillRect(10,10,236,132);
  x.strokeStyle='#3a4852';x.lineWidth=2;x.beginPath();x.moveTo(10,124);x.lineTo(246,124);x.stroke();
  const col={'-1':'#3ddc84','0':'#ffd23f','1':'#ff3b30'}[kind];
  x.strokeStyle=col;x.lineWidth=5;x.lineCap='round';
  const L=(a,b,c2,d)=>{x.beginPath();x.moveTo(a,b);x.lineTo(c2,d);x.stroke();};
  if(kind==='-1'){x.beginPath();x.arc(128,40,9,0,7);x.stroke();L(128,50,128,88);L(128,58,112,78);L(128,58,144,78);L(128,88,116,122);L(128,88,140,122);}
  else if(kind==='0'){x.beginPath();x.arc(158,60,9,0,7);x.stroke();L(150,68,124,96);L(140,78,162,94);L(140,78,116,72);L(124,96,104,122);L(124,96,134,122);}
  else{x.beginPath();x.arc(70,110,9,0,7);x.stroke();L(80,113,140,116);L(104,114,98,100);L(140,116,186,111);L(140,116,184,121);}
  x.fillStyle=col;x.font='800 26px Manrope, system-ui, sans-serif';x.fillText(kind,18,172);
  x.fillStyle='#b8c6cc';x.font='600 18px Manrope, system-ui, sans-serif';x.fillText({'-1':'not lying','0':'falling','1':'lying'}[kind],62,170);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function dashboardTex(){
  const c=document.createElement('canvas');c.width=1024;c.height=640;const x=c.getContext('2d');
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const rr=(X,Y,W,H,R)=>{x.beginPath();if(x.roundRect)x.roundRect(X,Y,W,H,R);else x.rect(X,Y,W,H);};
  const F=(w,s)=>`${w} ${s}px Manrope, system-ui, sans-serif`;
  const draw=()=>{
    x.textAlign='left';x.fillStyle='#11161b';x.fillRect(0,0,1024,640);
    x.fillStyle='#eef2f4';x.font=F(800,22);x.fillText('Fall monitor',24,36);x.fillStyle='#8a99a3';x.font=F(600,16);x.fillText('live',968,36);
    x.fillStyle='#e5484d';rr(20,54,984,58,12);x.fill();
    x.fillStyle='#fff';x.font=F(800,22);x.fillText('FALL DETECTED: person #134 at 19:00:18',40,91);
    rr(846,65,142,36,8);x.fill();x.fillStyle='#11161b';x.font=F(800,17);x.fillText('Acknowledge',864,89);
    x.fillStyle='#1a2128';rr(20,126,620,496,12);x.fill();x.fillStyle='#8a99a3';x.font=F(800,13);x.fillText('LIVE',36,150);
    x.fillStyle='#d9d2c6';x.fillRect(36,162,588,262);
    x.fillStyle='#9a8f84';x.fillRect(36,424,588,182);
    x.fillStyle='#b9b2a8';rr(110,300,330,44,12);x.fill();x.fillStyle='#c9c4bb';rr(110,336,330,92,12);x.fill();
    x.fillStyle='#2a2f35';rr(508,292,74,150,8);x.fill();
    x.lineCap='round';x.strokeStyle='#2c4a6e';x.lineWidth=18;x.beginPath();x.moveTo(226,520);x.lineTo(352,538);x.stroke();
    x.strokeStyle='#8a7a5a';x.beginPath();x.moveTo(352,538);x.lineTo(462,560);x.stroke();
    x.fillStyle='#3a2a20';x.beginPath();x.arc(210,512,15,0,7);x.fill();
    x.fillStyle='#fff';for(const [a,b] of [[210,512],[246,522],[300,530],[352,538],[408,550],[462,560]]){x.beginPath();x.arc(a,b,4.5,0,7);x.fill();}
    x.strokeStyle='#ff3b30';x.lineWidth=4;x.strokeRect(186,488,302,98);x.fillStyle='#ff3b30';x.fillRect(186,462,172,28);x.fillStyle='#fff';x.font=F(800,16);x.fillText('#134 FALL 100%',196,482);
    x.strokeStyle='rgba(255,255,255,.75)';x.lineWidth=2;x.setLineDash([7,6]);x.strokeRect(500,284,90,166);x.setLineDash([]);x.fillStyle='rgba(20,24,28,.85)';x.font=F(600,13);x.fillText('chair (remembered)',470,278);
    x.fillStyle='#ffe14a';x.font='600 15px ui-monospace, Menlo, monospace';x.fillText('10.6 FPS 3D | robot: dry-run (look_at)',46,184);
    [['fall','#ff3b30'],['sleeping','#d65bff'],['bending','#ffd23f'],['sitting','#39b7ff'],['standing','#3ddc84']].forEach(([t,cc],i)=>{x.fillStyle=cc;x.font=F(800,14);x.fillText(t,46,520+i*18);});
    const card=(Y,H,ti)=>{x.fillStyle='#1a2128';rr(656,Y,348,H,12);x.fill();x.fillStyle='#8a99a3';x.font=F(800,13);x.fillText(ti,672,Y+26);};
    card(126,96,'PEOPLE IN VIEW');x.fillStyle='#ff3b30';rr(672,164,58,26,13);x.fill();x.fillStyle='#fff';x.font=F(800,14);x.fillText('FALL',684,182);x.fillStyle='#dfe6ea';x.font=F(600,16);x.fillText('#134  100% · on floor · 3D',742,183);
    card(234,120,'ROBOT');x.fillStyle='#dfe6ea';x.font=F(600,15);x.fillText('dry-run (look_at): plans only',672,282);
    x.fillStyle='#e5484d';rr(672,300,118,36,8);x.fill();x.fillStyle='#fff';x.font=F(700,15);x.fillText('Stop robot',690,324);
    x.fillStyle='#eef2f4';rr(802,300,118,36,8);x.fill();x.fillStyle='#11161b';x.fillText('Send home',820,324);
    card(366,256,'FALL EVENTS');
    for(const [Y,tm] of [[400,'19:00:18'],[508,'18:57:51']]){x.strokeStyle='#e5484d';x.lineWidth=2;rr(672,Y,316,98,10);x.stroke();x.fillStyle='#dfe6ea';x.font=F(700,15);x.fillText('Dec 5  '+tm,686,Y+26);x.fillStyle='#e5484d';rr(816,Y+10,52,22,11);x.fill();x.fillStyle='#fff';x.font=F(800,12);x.fillText('FALL',828,Y+26);x.fillStyle='#3a444c';rr(686,Y+40,180,48,6);x.fill();x.fillStyle='#ff3b30';x.fillRect(740,Y+56,60,22);x.fillStyle='#eef2f4';rr(878,Y+50,98,30,6);x.fill();x.fillStyle='#11161b';x.font=F(700,12);x.fillText('Acknowledge',888,Y+70);}
    tex.needsUpdate=true;};
  draw();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(draw);
  return tex;
}
function makeURArm(env){
  const lk=new THREE.MeshStandardMaterial({color:0xd5dadf,roughness:.35,metalness:.2,envMap:env});
  const jc=new THREE.MeshStandardMaterial({color:0x3b7fc4,roughness:.4,metalness:.3,envMap:env});
  const dk=new THREE.MeshStandardMaterial({color:0x22282e,roughness:.4,metalness:.5,envMap:env});
  const r={root:grp()};
  cyl(0.11,0.12,0.06,dk,r.root,0,0.03,0,32);
  r.yaw=grp(r.root,0,0.06,0);cyl(0.08,0.08,0.12,lk,r.yaw,0,0.06,0,28);cyl(0.082,0.082,0.03,jc,r.yaw,0,0.125,0,28);
  r.sh=grp(r.yaw,0,0.17,0);const sj=cyl(0.07,0.07,0.15,lk,r.sh,0,0,0,28);sj.rotation.x=PI/2;const sc2=cyl(0.072,0.072,0.03,jc,r.sh,0,0,0.075,28);sc2.rotation.x=PI/2;
  cyl(0.045,0.045,0.42,lk,r.sh,0,0.21,0,20);
  r.el=grp(r.sh,0,0.42,0);const ej=cyl(0.055,0.055,0.12,lk,r.el,0,0,0,24);ej.rotation.x=PI/2;const ec=cyl(0.057,0.057,0.025,jc,r.el,0,0,0.06,24);ec.rotation.x=PI/2;
  cyl(0.036,0.036,0.38,lk,r.el,0,0.19,0,18);
  r.wr=grp(r.el,0,0.38,0);const wj=cyl(0.042,0.042,0.1,lk,r.wr,0,0,0,20);wj.rotation.x=PI/2;cyl(0.04,0.04,0.08,jc,r.wr,0,0.05,0,20);
  const cam=grp(r.wr,0,0.11,0);box(0.17,0.04,0.05,dk,cam,0,0,0,0.012);
  const lensM=new THREE.MeshStandardMaterial({color:0x163447,emissive:0x2a7fb0,emissiveIntensity:.8,roughness:.1});
  for(const lx of[-0.05,0,0.05]){const l=cyl(0.011,0.011,0.01,lensM,cam,lx,0.022,0,16);}
  return r;
}
function initBuild(){
  const host=$('#bdCv');if(!host)return;
  const v=makeView(host,{env:true,fov:32});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  const dark=isDark();
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,1.0));
  const key=new THREE.DirectionalLight(0xffffff,1.7);key.position.set(5,10,6);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9});sc.add(key);
  const baseM=M(dark?0x1a2329:0xe4ebe8,{roughness:.9});
  let base=null,dims={W:10,D:8};
  const plinthM=M(dark?0x26323b:0xffffff,{roughness:.5});
  const ringM=new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:1.1});
  const env=v.envTex;const LY=[1.5,1.64,1.52,1.32,0.98,0.98,1.86,1.28];
  const stations=BSTEPS.map((S,i)=>{
    const g=grp(sc);cyl(1.0,1.05,0.14,plinthM,g,0,0.07,0,48);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.06,0.03,8,72),ringM);ring.rotation.x=PI/2;ring.position.y=0.145;ring.visible=false;g.add(ring);
    const m=grp(g,0,0.14,0);
    const lab=tag(`<i>${i+1}</i><b>${S.sn}</b>`,'lbl st');lab.element.setAttribute('aria-label',`Step ${i+1}: ${S.n}`);lab.element.dataset.st=i;lab.element.tabIndex=0;lab.element.setAttribute('role','button');lab.position.set(0,LY[i],0);g.add(lab);
    return {g,m,ring,lab,ex:[],pos:new V3()};
  });
  const extra=(st,html,cls,x,y,z)=>{const o=tag(html,cls||'lbl sm');o.position.set(x,y,z);st.m.add(o);o.visible=false;st.ex.push(o);return o;};
  const boxes=[];const boxFor=(obj,color,live)=>{const bh=new THREE.Box3Helper(new THREE.Box3(),color);bh.material.depthTest=false;bh.renderOrder=30;sc.add(bh);const b={bh,obj,live};boxes.push(b);return b;};
  const refreshBoxes=all=>{if(all)sc.updateMatrixWorld(true);for(const b of boxes)if(all||b.live){if(!all)b.obj.updateMatrixWorld(true);b.bh.box.setFromObject(b.obj);}};

  /* 1 import UR Fall: a crate and three clip cards */
  {const st=stations[0],m=st.m;const wood=M(dark?0x6b5340:0xb48a62,{roughness:.7});
    box(0.84,0.46,0.56,wood,m,0,0.23,0.05,0.04);box(0.88,0.06,0.6,M(dark?0x4f3d2f:0x8d6a48,{roughness:.7}),m,0,0.47,0.05,0.02);
    for(const s of[-1,1])box(0.05,0.4,0.58,M(dark?0x4f3d2f:0x8d6a48,{roughness:.7}),m,0.3*s,0.23,0.05,0.01);
    st.cards=['-1','0','1'].map((k,j)=>{const p=new THREE.Mesh(new THREE.PlaneGeometry(0.5,0.36),new THREE.MeshBasicMaterial({map:clipCardTex(k),toneMapped:false,side:THREE.DoubleSide}));p.position.set((j-1)*0.54,0.92+(j===1?0.1:0),0.05-Math.abs(j-1)*0.05);p.rotation.y=(1-j)*0.18;p.userData.y=p.position.y;p.userData.o=j;m.add(p);return p;});
    extra(st,'70 clips: 30 falls, 40 daily','lbl sm',0,0.12,0.62);}
  /* 2 body points: Orin board and a 2D skeleton in a frame */
  {const st=stations[1],m=st.m;const dk=M(0x22282e,{metalness:.6,roughness:.35});
    box(0.66,0.1,0.44,dk,m,0,0.05,0.25,0.02);for(let k=0;k<7;k++)box(0.012,0.06,0.36,M(0x8a949c,{metalness:.8,roughness:.3}),m,-0.27+k*0.09,0.13,0.25);
    box(0.08,0.01,0.012,ringM,m,0.24,0.105,0.47);
    const fr=grp(m,0,0.3,-0.25);const fm=M(dark?0x3a4650:0x101418,{roughness:.5});
    box(0.82,0.03,0.03,fm,fr,0,0,0);box(0.82,0.03,0.03,fm,fr,0,1.0,0);box(0.03,1.0,0.03,fm,fr,-0.4,0.5,0);box(0.03,1.0,0.03,fm,fr,0.4,0.5,0);
    const pane=new THREE.Mesh(new THREE.PlaneGeometry(0.78,0.98),new THREE.MeshBasicMaterial({color:dark?0x0d1418:0x1d2730}));pane.position.set(0,0.5,-0.01);fr.add(pane);
    const pts=kpOf(P({lsx:-0.2,rsx:0.35,rsz:-0.25,lex:-0.3,rex:-0.6})).map(p=>new V3(p.x,p.y,0));
    const sk=staticSkel(pts,GREEN,fr);sk.scale.setScalar(0.5);sk.position.set(0,0.06,0.02);
    extra(st,'17 points: x, y, confidence','lbl sm',0,0.12,0.72);}
  /* 3 depth to 3D: camera, view cone, skeleton in the robot frame */
  {const st=stations[2],m=st.m;const dk=M(0x22282e,{metalness:.5,roughness:.4});
    const cp=new V3(-0.55,1.12,-0.3),tg=new V3(0.2,0.2,0.1);
    cyl(0.03,0.03,cp.y,M(dark?0x55626b:0x8a949c,{metalness:.6,roughness:.4}),m,cp.x,cp.y/2,cp.z,12);
    const cam=grp(m,cp.x,cp.y,cp.z);box(0.44,0.08,0.1,dk,cam,0,0,0,0.02);
    const lensM=new THREE.MeshStandardMaterial({color:0x163447,emissive:0x2a7fb0,emissiveIntensity:.9,roughness:.1});
    st.camG=cam;st.camLocal={cp,tg};
    for(const lx of[-0.13,0,0.13]){const l=cyl(0.02,0.02,0.012,lensM,cam,lx,0,0.055,16);l.rotation.x=PI/2;}
    const L=cp.distanceTo(tg);const cone=new THREE.Mesh(new THREE.ConeGeometry(0.5,L,4,1,true),new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.13,depthWrite:false,side:THREE.DoubleSide}));
    cone.position.copy(cp).add(tg).multiplyScalar(0.5);cone.quaternion.setFromUnitVectors(UP,cp.clone().sub(tg).normalize());m.add(cone);
    const pts=kpOf(PRONE);const sk=staticSkel(pts,GREEN,m);sk.scale.setScalar(0.42);sk.position.set(0.25,0.02,-0.32);
    const ax=grp(m,0.62,0.02,0.5);
    ax.add(new THREE.ArrowHelper(new V3(1,0,0),new V3(),0.36,0xff5a4f,0.09,0.06));ax.add(new THREE.ArrowHelper(new V3(0,0,-1),new V3(),0.36,0x4f8dff,0.09,0.06));ax.add(new THREE.ArrowHelper(new V3(0,1,0),new V3(),0.46,GREEN,0.1,0.07));
    extra(st,'z up: robot base frame','lbl sm',0.62,0.62,0.5);extra(st,'torso 83°, hips 0.16 m','lbl sm',0.25,0.55,0.05);}
  /* 4 labels: one person cycles standing, bending, fall */
  {const st=stations[3],m=st.m;
    const r=makePerson({shirt:0x2f5d8a,pants:0x8a7a5a,hair:0x2a211c});r.root.scale.setScalar(0.5);r.root.position.set(0,0,-0.42);m.add(r.root);st.person=r;
    st.box=boxFor(r.root,LBLC.standing,true);
    st.read=extra(st,'','lbl sm',0,1.06,0.1);st.read.visible=false;st.ex.pop();
    const lg=extra(st,['standing','sitting','bending','sleeping','fall'].map(k=>`<span style="color:#${LBLC[k].toString(16).padStart(6,'0')}">●</span> ${k}`).join('  '),'lbl sm',0,-0.05,0.95);lg.element.style.whiteSpace='nowrap';}
  /* 5 test: ten fall clips, two caught on the first run */
  {const st=stations[4],m=st.m;
    const stand=grp(m,0,0.12,0);stand.rotation.x=0.6;
    box(1.34,0.05,0.82,M(dark?0x2a353e:0x101418,{roughness:.5}),stand,0,0.3,0,0.03);
    cyl(0.04,0.05,0.3,M(0x8a949c,{metalness:.6,roughness:.4}),m,0,0.15,0.12,12);
    const hit=new THREE.MeshStandardMaterial({color:0xff3b30,emissive:0xff3b30,emissiveIntensity:.9}),miss=M(dark?0x55626b:0xb9c3ca,{roughness:.6});
    for(let k=0;k<10;k++){const cx=-0.48+(k%5)*0.24,cz=-0.15+Math.floor(k/5)*0.3;box(0.18,0.04,0.2,k<2?hit:miss,stand,cx,0.345,cz,0.02);}
    extra(st,'First run: 2 of 10 falls caught','lbl sm',0,0.12,0.72);}
  /* 6 reference objects: chair, bed, floor */
  {const st=stations[5],m=st.m;const S=0.3;
    box(1.7,0.012,1.2,M(dark?0x3b4650:0xd9cfc2,{roughness:.95}),m,0,0.006,0.05);
    const gp=grp(m,0,0.012,0);gp.scale.setScalar(S);
    const wood=M(dark?0x3a3f45:0x2a2f35,{roughness:.5}),fab=M(dark?0x5a7f99:0x8fb3c4,{roughness:.95}),sheet=M(dark?0xb9c4cc:0xf4f6f7,{roughness:.95});
    const ch=grp(gp,-1.5,0,-0.4);box(0.52,0.06,0.5,wood,ch,0,0.4,-0.32,0.02);box(0.5,0.62,0.06,wood,ch,0,0.76,-0.6,0.02);
    for(const [lx,lz] of[[-0.22,-0.1],[0.22,-0.1],[-0.22,-0.54],[0.22,-0.54]])box(0.04,0.4,0.04,wood,ch,lx,0.2,lz);
    const rs=makePerson({shirt:0x2f5d8a,pants:0x8a7a5a,hair:0x2a211c});applyPerson(rs,SIT_CHAIR);ch.add(rs.root);
    const bd=grp(gp,1.95,0,-0.55);box(2.0,0.42,0.95,fab,bd,-0.9,0.21,0,0.06);box(1.96,0.12,0.92,sheet,bd,-0.9,0.48,0,0.05);box(0.36,0.1,0.6,sheet,bd,-1.68,0.58,0,0.05);
    const rb=makePerson({shirt:0x2f5d8a,pants:0x8a7a5a,hair:0x2a211c});applyPerson(rb,LIE_BED);bd.add(rb.root);
    const rf=makePerson({shirt:0x2f5d8a,pants:0x8a7a5a,hair:0x2a211c});applyPerson(rf,PRONE);rf.root.position.set(-0.55,0,0.15);gp.add(rf.root);
    boxFor(rs.root,LBLC.sitting);boxFor(rb.root,LBLC.sleeping);boxFor(rf.root,LBLC.fall);
    const ghost=new THREE.Group();ch.add(ghost);ghost.position.set(0,0.5,-0.33);const gb=new THREE.Mesh(new THREE.BoxGeometry(0.62,1.0,0.66),new THREE.MeshBasicMaterial({visible:false}));ghost.add(gb);
    const gh=boxFor(gb,dark?0x9eabb5:0x56616b);gh.bh.material.transparent=true;gh.bh.material.opacity=.7;
    extra(st,'on chair: sitting','lbl sm',-0.45,0.62,-0.1);extra(st,'on bed: sleeping','lbl sm',0.35,0.48,-0.17);extra(st,'on floor: fall','lbl sm',-0.17,0.3,0.6);}
  /* 7 dashboard: a monitor showing the fall monitor */
  {const st=stations[6],m=st.m;const dk=M(0x22282e,{metalness:.5,roughness:.4});
    cyl(0.26,0.3,0.04,dk,m,0,0.02,0.1,32);cyl(0.035,0.035,0.42,dk,m,0,0.25,0.05,12);
    const scr=grp(m,0,0.95,0.02);scr.rotation.x=-0.08;box(1.6,1.04,0.05,dk,scr,0,0,0,0.03);
    const pl=new THREE.Mesh(new THREE.PlaneGeometry(1.5,0.9375),new THREE.MeshBasicMaterial({map:dashboardTex(),toneMapped:false}));pl.position.z=0.027;scr.add(pl);
    extra(st,'127.0.0.1:8080 on the Jetson','lbl sm',0,0.12,0.62);}
  /* 8 alerts and robot: UR arm in dry-run, a person on the floor, a beacon */
  {const st=stations[7],m=st.m;
    const arm=makeURArm(env);arm.root.position.set(-0.5,0,0.05);m.add(arm.root);st.arm=arm;
    const rp=makePerson({shirt:0x2f5d8a,pants:0x8a7a5a,hair:0x2a211c});applyPerson(rp,PRONE);rp.root.scale.setScalar(0.32);rp.root.position.set(0.4,0,-0.45);m.add(rp.root);
    boxFor(rp.root,LBLC.fall);
    const bM=new THREE.MeshStandardMaterial({color:0xff3b30,emissive:0xff3b30,emissiveIntensity:1.2,transparent:true,opacity:.92});
    cyl(0.08,0.09,0.06,M(0x22282e,{metalness:.5}),m,0.68,0.03,0.5,20);const dome=mesh(new THREE.SphereGeometry(0.075,20,12,0,PI*2,0,PI/2),bM,m,0.68,0.06,0.5);st.beacon=bM;
    extra(st,'FALL DETECTED · Acknowledge','lbl c',0.42,0.62,-0.12);extra(st,'dry-run: plans, does not move','lbl sm',-0.5,0.98,0.1);}
  refreshBoxes(true);

  /* layout: 4 x 2 on wide screens, 2 x 4 on phones, snaking in order */
  let cols=null;const segs=grp(sc);const packets=[];
  const tubeM=new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.5}),pkM=new THREE.MeshBasicMaterial({color:GREEN}),pkW=new THREE.MeshBasicMaterial({color:0xffffff}),arM=new THREE.MeshBasicMaterial({color:GREEN});
  const colsFor=a=>a>1.6?4:(a>0.85?3:2);
  function layout(n){
    if(n===cols)return;cols=n;const rows=Math.ceil(8/n),dx=n===2?2.7:3.15,dz=n===2?2.95:3.2;
    stations.forEach((st,i)=>{const r=Math.floor(i/n),c=r%2?n-1-i%n:i%n;const x=(c-(n-1)/2)*dx,z=(r-(rows-1)/2)*dz;st.g.position.set(x,0,z);st.pos.set(x,0,z);});
    dims={W:(n-1)*dx+2.1,D:(rows-1)*dz+2.1};
    if(base){sc.remove(base);base.geometry.dispose();}base=box(dims.W+1.2,0.16,dims.D+1.4,baseM,sc,0,-0.08,0,0.14);base.castShadow=false;
    clearGroup(segs);packets.length=0;
    for(let i=0;i<7;i++){const A=stations[i].pos,B=stations[i+1].pos;const d=B.clone().sub(A).normalize();
      const a=A.clone().addScaledVector(d,1.1).setY(0.05),b=B.clone().addScaledVector(d,-1.1).setY(0.05);
      const cv=new THREE.LineCurve3(a,b);segs.add(new THREE.Mesh(new THREE.TubeGeometry(cv,8,0.035,8,false),tubeM));
      const ar=new THREE.Mesh(new THREE.ConeGeometry(0.09,0.22,16),arM);ar.position.copy(a).lerp(b,0.5).setY(0.08);ar.quaternion.setFromUnitVectors(UP,d);segs.add(ar);
      for(let j=0;j<2;j++){const p=new THREE.Mesh(new THREE.SphereGeometry(0.07,12,8),j?pkW:pkM);segs.add(p);packets.push({cv,p,o:(i*0.13+j*0.5)%1});}}
    stations.forEach(st=>{if(st.camG){const {tg}=st.camLocal;st.g.updateMatrixWorld(true);st.camG.lookAt(new V3(tg.x,tg.y+0.14,tg.z).add(st.pos));}});
    refreshBoxes(true);overview(true);
  }

  /* camera */
  const camGoal=new V3(),tgtGoal=new V3();let fly=false,cur=-1,playing=false,tourT=0;
  function overview(jump){const pitch=cols===2?0.92:0.74,th=Math.tan(v.camera.fov*PI/360),a=v.camera.aspect;
    const hh=Math.max((dims.W/2+0.5)/a,(dims.D/2)*Math.sin(pitch)+1.0*Math.cos(pitch)+0.75);const dist=hh/th;
    tgtGoal.set(0,0.55,cols===2?0.5:0.7);camGoal.copy(tgtGoal).add(new V3(0,Math.sin(pitch),Math.cos(pitch)).multiplyScalar(dist));
    if(jump){v.camera.position.copy(camGoal);v.controls.target.copy(tgtGoal);v.controls.update();fly=false;}else fly=true;}
  function focus(i){const p=stations[i].pos;const k=Math.max(1,1.15/v.camera.aspect);tgtGoal.set(p.x,LY[i]*0.42,p.z+0.15);camGoal.copy(tgtGoal).add(new V3(0.45,2.7,4.7).multiplyScalar(k));fly=true;}
  v.controls.minPolarAngle=0.3;v.controls.maxPolarAngle=1.3;v.controls.minAzimuthAngle=-0.9;v.controls.maxAzimuthAngle=0.9;
  v.controls.addEventListener('start',()=>{fly=false;});

  /* card + info */
  const card=$('#bdCard'),info=$('#bdInfo'),play=$('#bdPlay');
  function renderCard(){
    const list=`<ol class="steps bsteps">${BSTEPS.map((S,i)=>`<li class="${i===cur?'now':(cur>=0&&i<cur?'done':'')}"><i>${i+1}</i><button type="button" data-bs="${i}">${S.n}</button></li>`).join('')}</ol>`;
    if(cur<0){card.innerHTML=`<p class="q">Built Dec 4 to 5, 2026</p><p class="qt">How I built the fall monitor</p><p class="a">Eight steps, in the order I built them. Tap one to see what it does and the code behind it.</p>${list}<p class="note">Stations are stylized. Numbers come from my test runs and the live dashboard.</p>`;
      info.innerHTML='<b>Tap a station, or play the build</b><span>The green line is the data path, from public clips to the robot.</span>';}
    else{const S=BSTEPS[cur],C=VSNIPS.find(c=>c.key===S.k);const fs=C.file.split(' · '),one=fs.length===1;
      card.innerHTML=`<p class="q">Step ${cur+1} of 8</p><p class="qt">${S.n}</p><p class="a">${S.a}</p><div class="bcode"><div class="bcf"><span>${one?fs[0]:fs.length+' files'}</span><a href="${one?VGH+'/blob/main/'+fs[0]:VGH}" target="_blank" rel="noopener">${one?'Open file':'Open repo'} ↗</a></div><pre tabindex="0" aria-label="Code from ${C.file}"><code>${hlPy(C.code)}</code></pre></div><ul class="dots">${S.d.map(d=>`<li>${d}</li>`).join('')}</ul>${list}`;
      info.innerHTML=`<b>${cur+1}. ${S.n}</b><span>${S.s}</span>`;}
  }
  function select(i){cur=i;stations.forEach((st,k)=>{const on=k===i;st.ring.visible=on;st.lab.element.classList.toggle('on',on);st.ex.forEach(o=>o.visible=on);});
    if(stations[3].read)stations[3].read.visible=i===3;
    if(i<0)overview(false);else focus(i);renderCard();card.scrollTop=0;}
  function setPlay(p){playing=p;tourT=0;play.textContent=p?'Pause':'Play the build';play.setAttribute('aria-pressed',p?'true':'false');}
  play.addEventListener('click',()=>{if(playing){setPlay(false);return;}setPlay(true);select(cur>=0&&cur<7?cur+1:0);});
  const pick=e=>{const b=e.target.closest('[data-st],[data-bs]');if(!b)return;const i=+(b.dataset.st??b.dataset.bs);setPlay(false);select(cur===i&&b.dataset.st!==undefined?-1:i);};
  host.addEventListener('click',pick);card.addEventListener('click',e=>{pick(e);if(e.target.closest('[data-bs]')&&innerWidth<=980)$('#bdStage').scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'});});
  host.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset&&e.target.dataset.st!==undefined){e.preventDefault();pick(e);}});
  v.onResize=(w,h)=>{const n=colsFor(w/h);if(n!==cols){layout(n);if(cur>=0)focus(cur);}else if(cur<0)overview(true);else focus(cur);};
  layout(colsFor(host.clientWidth/Math.max(1,host.clientHeight)));renderCard();
  v.onVisible=vis=>{if(!vis&&playing)setPlay(false);};

  /* animation */
  const _n=new V3(),_p=new V3();let p4=0;
  const SEQ=[[0,'standing',PSTAND],[2.2,'bending',BEND],[4.2,'fall',PRONE],[7.4,'standing',PSTAND]];
  v.update=(dt,t)=>{
    if(fly){const a=1-Math.exp(-dt*3.2);v.camera.position.lerp(camGoal,a);v.controls.target.lerp(tgtGoal,a);if(v.camera.position.distanceTo(camGoal)<0.02)fly=false;}
    if(playing){tourT+=dt;if(tourT>(reduce?6:5.2)){tourT=0;if(cur<7)select(cur+1);else{setPlay(false);select(-1);}}}
    packets.forEach(p=>p.p.position.copy(p.cv.getPoint(reduce?p.o:(t*0.35+p.o)%1)).setY(0.12));
    const s1=stations[0];s1.cards.forEach(c=>{c.position.y=c.userData.y+(reduce?0:0.04*Math.sin(t*1.6+c.userData.o*1.7));});
    /* station 4: pose cycle with a live label */
    const st4=stations[3];p4=(p4+dt)%9;let pose,label='standing';
    if(p4<2.2)pose=PSTAND;
    else if(p4<3.0){pose=mixPose(PSTAND,BEND,ease((p4-2.2)/0.8));label='bending';}
    else if(p4<4.2){pose=BEND;label='bending';}
    else if(p4<5.0){pose=mixPose(BEND,PRONE,easeIn((p4-4.2)/0.8));label=p4<4.6?'bending':'fall';}
    else if(p4<7.4){pose=PRONE;label='fall';}
    else{pose=mixPose(PRONE,PSTAND,ease((p4-7.4)/1.6));label=p4<8.4?'fall':'standing';}
    if(reduce){pose=PRONE;label='fall';}
    applyPerson(st4.person,pose);st4.box.bh.material.color.setHex(LBLC[label]);
    if(st4.read.visible||cur===3){st4.person.root.updateMatrixWorld(true);st4.person.pelvis.getWorldPosition(_p);st4.person.neck.getWorldPosition(_n);
      const ang=Math.round(Math.acos(clamp(_n.clone().sub(_p).normalize().dot(UP),-1,1))*180/PI);const hips=Math.max(0,(_p.y-0.14)/0.5);
      st4.read.element.innerHTML=`<b style="color:#${LBLC[label].toString(16).padStart(6,'0')}">${label}</b> · torso ${ang}° · hips ${hips.toFixed(2)} m`;}
    refreshBoxes(false);
    const arm=stations[7].arm;const sw=reduce?0:Math.sin(t*0.8);arm.yaw.rotation.y=0.24+0.1*sw;arm.sh.rotation.z=-0.55;arm.el.rotation.z=-1.25;arm.wr.rotation.z=-0.75;
    stations[7].beacon.emissiveIntensity=reduce?1.2:0.6+1.2*Math.max(0,Math.sin(t*6));
  };
}

/* ================= EXPERIENCE MAP ================= */
const ROLE=[['rob','Robotics + teleop'],['vis','Cameras + perception'],['llm','Speech + LLM'],['iot','IoT + edge'],['wear','Wearables'],['plat','Platform + security']];
const EXP=[
 ['MindHome','VR teleop of UR arms and a Unitree quadruped over ROS, under 30 ms; the teleop data trained a robot task.',['rob','wear','iot']],
 ['z/R Map','Cisco LoRaWAN sensors to Azure to Meta Quest, 40% lower latency; Marco voice avatar with RAG.',['iot','llm','plat']],
 ['Vuzix glasses','Face and object detection with ResNet recognition, 90 FPS on smart glasses.',['vis','wear']],
 ['Dinex','COLMAP and Gaussian splatting 3D tours at 0.73 px reprojection error.',['vis','plat']],
 ['Brain MRI model','ResNet18, 98.4% on held-out scans, with its failure cases written down.',['vis']],
 ['Droyd teleop sim','One operator, four robot arms, cabling work orders in a data center.',['rob']],
 ['Surgical robot sim','IK arms, remote center of motion and proximity zones near a patient.',['rob','vis']],
 ['EduvrsXR','Physics-accurate Unity lessons; 70% fewer frame drops, up to 10 users.',['wear','plat']],
 ['Texas A&M','HoloLens research: 45% comprehension gain and an IEEE paper.',['wear']],
 ['CSUDH IT','Linux, networks and role-based access across 150+ classrooms.',['plat','iot']],
 ['Qatar Petroleum','Plant monitoring with PLC and DCS control panels.',['iot']]
];
/* ================= EQUIPMENT STRIP ================= */
function makeDepthCam(env){
  const g=grp();
  const body=new THREE.MeshStandardMaterial({color:0x3a4048,roughness:.45,metalness:.35,envMap:env});
  const glass=new THREE.MeshStandardMaterial({color:0x07090b,roughness:.08,metalness:.6,envMap:env});
  const lensM=new THREE.MeshStandardMaterial({color:0x10202c,emissive:0x2a7fb0,emissiveIntensity:.6,roughness:.05,metalness:.3});
  const irM=new THREE.MeshStandardMaterial({color:0x2a0c0c,emissive:0xff3b30,emissiveIntensity:.6,roughness:.2});
  box(1.24,0.3,0.27,body,g,0,0,0,0.08);
  box(1.12,0.2,0.02,glass,g,0,0,0.135,0.05);
  for(const x of[-0.42,0.42]){const l=cyl(0.055,0.055,0.03,lensM,g,x,0,0.142,28);l.rotation.x=PI/2;}
  const rgb=cyl(0.045,0.045,0.03,lensM,g,-0.16,0,0.142,28);rgb.rotation.x=PI/2;
  const pr=cyl(0.034,0.034,0.03,irM,g,0.15,0,0.142,24);pr.rotation.x=PI/2;
  const cn=cyl(0.05,0.05,0.12,M(0x8a949c,{metalness:.8,roughness:.3}),g,0.32,0,-0.19,20);cn.rotation.x=PI/2;
  cyl(0.05,0.05,0.05,M(0x22282e,{metalness:.5,roughness:.4}),g,0,-0.17,0,20);
  return {g,ir:irM};
}
function makeCompute(env){
  const g=grp();
  const shell=new THREE.MeshStandardMaterial({color:0x24292f,roughness:.4,metalness:.5,envMap:env});
  const fin=new THREE.MeshStandardMaterial({color:0xa3adb6,roughness:.28,metalness:.85,envMap:env});
  const port=M(0x0b0d10,{roughness:.6});
  box(1.1,0.48,1.1,shell,g,0,0.24,0,0.06);
  for(let i=0;i<13;i++)box(0.034,0.2,0.98,fin,g,-0.48+i*0.08,0.58,0);
  for(let i=0;i<4;i++)box(0.11,0.05,0.02,port,g,-0.36+i*0.15,0.2,0.556,0.01);
  box(0.16,0.1,0.02,port,g,0.34,0.32,0.556,0.01);
  const led=new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:1.5});
  const btn=cyl(0.035,0.035,0.02,led,g,0.42,0.16,0.556,20);btn.rotation.x=PI/2;
  const fan=grp(g,0.553,0.26,0);fan.rotation.z=-PI/2;
  cyl(0.19,0.19,0.01,port,fan,0,0,0,36);
  const blades=grp(fan,0,0.01,0);for(let k=0;k<7;k++){const a=k/7*2*PI;const b=box(0.15,0.006,0.05,M(0x4a525a,{roughness:.5}),blades,Math.cos(a)*0.085,0,Math.sin(a)*0.085);b.rotation.y=-a+0.5;}
  return {g,led,blades};
}
function initEquip(){
  const host=$('#eqCv');if(!host)return;
  const v=makeView(host,{env:true,fov:22});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  v.controls.enabled=false;const cvs=v.renderer.domElement;cvs.style.touchAction='pan-x pan-y';
  const dark=isDark(),env=v.envTex;
  $('#eqHint').textContent=coarse?'Swipe, tap a part':'Point at a part';
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,1.0));
  const key=new THREE.DirectionalLight(0xffffff,1.55);key.position.set(2,7,5);key.castShadow=true;key.shadow.mapSize.set(2048,1024);Object.assign(key.shadow.camera,{left:-7,right:7,top:3,bottom:-3,near:1,far:20});sc.add(key);
  const shp=new THREE.Mesh(new THREE.PlaneGeometry(22,8),new THREE.ShadowMaterial({opacity:dark?0.5:0.14}));shp.rotation.x=-PI/2;shp.receiveShadow=true;sc.add(shp);
  const SP=2.3,XS=[-1.5,-0.5,0.5,1.5].map(k=>k*SP);
  const plM=M(dark?0x26323b:0xffffff,{roughness:.45});const ringM=new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:1.1});
  const INFO=[['UR5e arm','Points the camera'],['Orbbec Gemini 335Lg','Depth + color camera'],['Jetson Orin','Runs the vision model'],['Alert website','localhost GUI']];
  let selI=-1,pinned=false;
  const st=INFO.map(([n,r],i)=>{const g=grp(sc,XS[i],0,0);cyl(0.74,0.78,0.08,plM,g,0,0.04,0,56);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.78,0.018,8,80),ringM);ring.rotation.x=PI/2;ring.position.y=0.082;ring.visible=false;g.add(ring);
    const spin=grp(g,0,0.08,0);
    const lab=tag(`<b>${n}</b><small>${r}</small>`,'lbl eq');lab.element.setAttribute('role','button');lab.element.tabIndex=0;lab.element.setAttribute('aria-label',`${n}: ${r}`);lab.position.set(0,0.0,0.8);g.add(lab);
    lab.element.addEventListener('click',()=>{pinned=!(pinned&&selI===i);selI=pinned?i:-1;});
    lab.element.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pinned=!(pinned&&selI===i);selI=pinned?i:-1;}});
    if(!coarse){lab.element.addEventListener('pointerenter',()=>{if(!pinned)selI=i;});lab.element.addEventListener('pointerleave',()=>{if(!pinned)selI=-1;});}
    return {g,spin,ring,lab,yaw:0,lift:0,ph:i*1.7};});
  const arm=makeURArm(env);arm.root.scale.setScalar(1.75);st[0].spin.add(arm.root);
  {const s=st[1].spin,mt=M(0x2a2f35,{metalness:.6,roughness:.35});cyl(0.2,0.22,0.04,mt,s,0,0.02,0,32);cyl(0.025,0.025,0.52,M(0x8a949c,{metalness:.8,roughness:.3}),s,0,0.3,0,16);sph(0.045,mt,s,0,0.57,0);
   const dc=makeDepthCam(env);dc.g.position.set(0,0.78,0);dc.g.rotation.x=-0.06;s.add(dc.g);st[1].dc=dc;}
  const cp=makeCompute(env);cp.g.position.y=0.01;st[2].spin.add(cp.g);
  const lap=makeLaptop(env);lap.g.scale.setScalar(1.12);lap.g.position.set(0,0,0.05);st[3].spin.add(lap.g);
  let phState='ok',alertMode='local';const URL={local:'127.0.0.1:8080',netlify:'*.netlify.app'};lap.draw({fall:false,url:URL.local});
  /* Netlify: a cloud between the Jetson and the alert website */
  const cloud=grp(sc,(XS[2]+XS[3])/2+0.25,2.08,-0.2);const cm=M(dark?0xdfe7ec:0xffffff,{roughness:.8});
  [[0,0,0,0.26],[0.26,-0.05,0,0.2],[-0.26,-0.06,0,0.19],[0.1,0.12,-0.02,0.2],[-0.12,0.08,0.03,0.17]].forEach(([x,y,z,r])=>{const m=sph(r,cm,cloud,x,y,z);m.castShadow=true;});
  const cTag=tag('Netlify','lbl lane');cTag.element.style.setProperty('--c','#2fbf8f');cTag.position.set(0,0.42,0);cloud.add(cTag);cloud.visible=false;
  /* data arcs: frames (camera to Jetson), alert (Jetson to phone), move (Jetson to arm) */
  const lanes=[];
  const mkLane=(pts,c,css,name,speed,n)=>{const cu=new THREE.CatmullRomCurve3(pts.map(p=>new V3(p[0],p[1],p[2])));
    const tube=new THREE.Mesh(new THREE.TubeGeometry(cu,90,0.012,8,false),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.35,depthWrite:false}));sc.add(tube);
    const pm=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:2.2});
    const dots=Array.from({length:n},()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(0.045,16,10),pm);sc.add(m);return m;});
    const L=tag(name,'lbl lane');L.element.style.setProperty('--c',css);L.position.copy(cu.getPoint(0.5)).add(new V3(0,0.12,0));sc.add(L);
    const o={cu,dots,speed,tube,L};lanes.push(o);return o;};
  mkLane([[XS[1]+0.3,1.0,0.05],[(XS[1]+XS[2])/2,1.6,0.2],[XS[2]-0.15,0.86,0.05]],GREEN,'#2fbf8f','frames',0.45,3);
  const alertLane=mkLane([[XS[2]+0.2,0.86,0.05],[(XS[2]+XS[3])/2,1.5,0.2],[XS[3]-0.05,0.78,-0.05]],CORAL,'#ff6a4d','alert',0,1);
  const netLane=mkLane([[XS[2]+0.2,0.86,0.05],[XS[2]+0.55,1.75,0.0],[cloud.position.x-0.3,2.0,-0.15],[cloud.position.x+0.3,2.0,-0.15],[XS[3]-0.2,1.45,0.0],[XS[3]-0.05,0.78,-0.05]],CORAL,'#ff6a4d','alert',0,1);
  netLane.tube.visible=netLane.L.visible=netLane.dots[0].visible=false;netLane.L.element.style.display='none';
  const setMode=m=>{alertMode=m;const net=m==='netlify';cloud.visible=net;netLane.tube.visible=net;netLane.L.visible=false;alertLane.tube.visible=alertLane.L.visible=!net;alertLane.dots[0].visible=netLane.dots[0].visible=false;
    lap.draw({url:URL[m]});st[3].lab.element.querySelector('small').textContent=net?'Netlify site':'localhost GUI';
    document.querySelectorAll('.eqalert button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.a===m?'true':'false'));};
  document.querySelectorAll('.eqalert button').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.a)));
  mkLane([[XS[2]-0.05,0.9,-0.15],[XS[2]-0.6,1.85,0.0],[XS[1],2.05,0.05],[XS[0]+0.7,1.95,0.0],[XS[0]+0.35,1.62,0.1]],0x4f8fd0,'#4f8fd0','move',0.32,2);
  /* framing: the whole row, front-on, a little from above */
  const tgt=new V3(0,0.92,0);
  v.onResize=(w,h)=>{const a=w/h,vf=THREE.MathUtils.degToRad(v.camera.fov)/2;const d=Math.max((SP*4+0.3)/2/(Math.tan(vf)*a),3.0/2/Math.tan(vf));v.camera.position.copy(tgt).addScaledVector(new V3(0,0.3,1).normalize(),d);v.camera.lookAt(tgt);};v.fit();
  /* point or tap a part */
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
  const pick=e=>{const r=cvs.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,v.camera);let best=-1,bd=1e9;st.forEach((s,i)=>{const h=ray.intersectObject(s.g,true)[0];if(h&&h.distance<bd){bd=h.distance;best=i;}});return best;};
  if(!coarse){cvs.addEventListener('pointermove',e=>{if(pinned)return;const i=pick(e);selI=i;cvs.style.cursor=i>=0?'pointer':'';});cvs.addEventListener('pointerleave',()=>{if(!pinned)selI=-1;});}
  let dn=null;cvs.addEventListener('pointerdown',e=>{dn=[e.clientX,e.clientY];});
  cvs.addEventListener('pointerup',e=>{if(!dn)return;const mv=Math.hypot(e.clientX-dn[0],e.clientY-dn[1]);dn=null;if(mv>8)return;const i=pick(e);if(i<0){pinned=false;selI=-1;return;}pinned=!(pinned&&selI===i);selI=pinned?i:-1;});
  v.update=(dt,t)=>{
    st.forEach((s,i)=>{const on=i===selI;s.ring.visible=on;s.lab.element.classList.toggle('on',on);
      s.lift+=((on?0.07:0)-s.lift)*(1-Math.exp(-dt*8));s.spin.position.y=0.08+s.lift;
      if(on&&!reduce)s.yaw+=dt*1.1;else{const idle=reduce?0:0.3*Math.sin(t*0.45+s.ph);s.yaw=lerpAngle(s.yaw,idle,1-Math.exp(-dt*3));}
      s.spin.rotation.y=s.yaw;});
    const k=reduce?0:1;
    arm.yaw.rotation.y=-PI/2+0.45*Math.sin(t*0.6)*k;arm.sh.rotation.z=-0.22+0.08*Math.sin(t*0.9)*k;arm.el.rotation.z=-1.3;arm.wr.rotation.z=-0.95+0.12*Math.sin(t*0.8+1)*k;
    cp.led.emissiveIntensity=1.1+0.9*Math.max(0,Math.sin(t*4))*k;cp.blades.rotation.y+=dt*9*k;
    st[1].dc.ir.emissiveIntensity=0.5+0.5*Math.max(0,Math.sin(t*11))*k;
    lanes.forEach(L=>{if(!L.speed)return;L.dots.forEach((d,j)=>{const u=reduce?(j+0.5)/L.dots.length:((t*L.speed+j/L.dots.length)%1);d.position.copy(L.cu.getPoint(u));});});
    /* an alert every 7 s: the coral dot flies to the phone, the phone turns red */
    const AL=alertMode==='netlify'?netLane:alertLane,T=alertMode==='netlify'?0.3:0.22;
    const c=reduce?0.5:(t%7)/7,ad=AL.dots[0];ad.visible=c<T;if(ad.visible)ad.position.copy(AL.cu.getPoint(c/T));
    const want=(c>=T&&c<0.62)?'fall':'ok';if(want!==phState){phState=want;lap.draw({fall:want==='fall'});}
  };
}

/* ================= FOLLOW THE PERSON ================= */
function initFollow(){
  const host=$('#fwCv');if(!host)return;
  const v=makeView(host,{env:true,fov:32});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  v.controls.enabled=false;const cvs=v.renderer.domElement;cvs.style.touchAction='pan-y';cvs.style.cursor='grab';
  const dark=isDark();
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,0.95));
  const key=new THREE.DirectionalLight(0xffffff,1.6);key.position.set(3,8,5);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-6,right:6,top:5,bottom:-5});sc.add(key);
  const floorM=M(dark?0x1b252c:0xece7df,{roughness:.9}),wallM=M(dark?0x222c33:0xf4f1ec,{roughness:.95}),rugM=M(dark?0x2b3a42:0xdcdfd8,{roughness:1}),fab=M(dark?0x34515f:0x8fb3c4,{roughness:.95}),wood=M(dark?0x5a4636:0xb48a62,{roughness:.7}),blk=M(0x15191d,{roughness:.5,metalness:.3});
  box(7.2,0.1,5.2,floorM,sc,0,-0.05,0);
  box(7.2,2.5,0.1,wallM,sc,0,1.25,-2.65);box(0.1,2.5,5.2,wallM,sc,-3.65,1.25,0);
  box(4.4,0.012,3.0,rugM,sc,0.7,0.006,0.45,0.02);
  box(2.0,0.42,0.7,fab,sc,1.9,0.21,-2.2,0.06);box(2.0,0.45,0.18,fab,sc,1.9,0.6,-2.48,0.06);for(const s of[-1,1])box(0.18,0.6,0.7,fab,sc,1.9+0.95*s,0.3,-2.2,0.06);
  box(1.3,0.05,0.62,wood,sc,-2.55,0.74,-2.25);for(const[x,z]of[[-3.1,-2.5],[-2.0,-2.5],[-3.1,-2.0],[-2.0,-2.0]])box(0.05,0.72,0.05,wood,sc,x,0.36,z);
  box(0.95,0.56,0.05,blk,sc,-2.55,1.12,-2.42,0.02);const scr=box(0.88,0.5,0.01,new THREE.MeshStandardMaterial({color:0x0e1a16,emissive:GREEN,emissiveIntensity:.18}),sc,-2.55,1.12,-2.39);
  box(0.3,0.2,0.3,blk,sc,-2.55,0.86,-2.3,0.02);
  /* UR5e on a stand, like my setup */
  const AX=-1.85,AZ=-0.95,AY=0.62,S=1.4;
  cyl(0.46,0.48,0.04,blk,sc,AX,0.02,AZ,40);cyl(0.08,0.08,0.56,M(0x8a949c,{metalness:.7,roughness:.35}),sc,AX,0.31,AZ,20);cyl(0.17,0.17,0.04,blk,sc,AX,0.6,AZ,24);
  const arm=makeURArm(v.envTex);arm.root.position.set(AX,AY,AZ);arm.root.scale.setScalar(S);sc.add(arm.root);
  /* the person, and the skeleton only the robot camera sees (layer 1) */
  const per=makePerson({shirt:0x6f7a45,pants:0x9a9068,hair:0x1d1a18});sc.add(per.root);
  const sk=new Skel(sc);sk.g.traverse(o=>o.layers.set(1));
  const fallRing=new THREE.Mesh(new THREE.RingGeometry(0.55,0.66,56),new THREE.MeshBasicMaterial({color:0xff3b30,transparent:true,side:THREE.DoubleSide,depthWrite:false}));fallRing.rotation.x=-PI/2;fallRing.position.y=0.02;fallRing.visible=false;sc.add(fallRing);
  const fallTag=tag('Fall','lbl fall');fallTag.visible=false;sc.add(fallTag);
  const rc=new THREE.PerspectiveCamera(50,1.6,0.05,30);rc.layers.enable(1);
  const camEl=$('#fwCam'),boxEl=$('#fwBox'),stEl=$('#fwState'),hintEl=$('#fwHint'),fb=$('#fwFall');
  hintEl.textContent=coarse?'Tap the floor to walk':'Drag the person';
  const P={pos:new V3(0.9,0,0.8),tgt:new V3(0.9,0,0.8),head:-2.3,th:-2.3,ph:0,gait:0,fall:0};
  let fallen=false,dragging=false,auto=true,autoT=0,autoK=0,idleT=0,alertOn=false;
  const aim=new V3(0.9,1.1,0.8);
  const clampT=q=>{q.x=clamp(q.x,-3.1,3.1);q.z=clamp(q.z,-1.55,2.25);const dx=q.x-AX,dz=q.z-AZ,d=Math.hypot(dx,dz);if(d<1.3){q.x=AX+dx/(d||1)*1.3;q.z=AZ+dz/(d||1)*1.3;}if(q.x>0.7&&q.z<-1.55)q.z=-1.55;q.y=0;return q;};
  const setFall=f=>{fallen=f;fb.textContent=f?'Get up':'Fall';fb.setAttribute('aria-pressed',f?'true':'false');P.tgt.copy(P.pos);};
  fb.addEventListener('click',()=>{auto=false;idleT=0;setFall(!fallen);});
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),fpl=new THREE.Plane(new V3(0,1,0),0),hit=new V3();
  const floorAt=e=>{const r=cvs.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,v.camera);return ray.ray.intersectPlane(fpl,hit)?hit:null;};
  cvs.addEventListener('pointerdown',e=>{const h=floorAt(e);if(!h)return;dragging=true;auto=false;idleT=0;hintEl.style.opacity='0';if(fallen)setFall(false);P.tgt.copy(clampT(h.clone()));cvs.style.cursor='grabbing';});
  cvs.addEventListener('pointermove',e=>{if(!dragging)return;const h=floorAt(e);if(h)P.tgt.copy(clampT(h.clone()));});
  const end=()=>{dragging=false;cvs.style.cursor='grab';};
  ['pointerup','pointercancel','pointerleave'].forEach(n=>cvs.addEventListener(n,end));
  const WAY=[[0.9,0.8],[-1.2,1.6],[2.0,1.5],[0.6,-0.7],[2.3,0.2],[-0.4,0.9]];
  const tgt=new V3(-0.35,0.75,0.1);
  v.onResize=(w,h)=>{const a=w/h,k=a<1?Math.max(1,1.2/a):Math.max(1,1.6/a);v.camera.position.copy(tgt).add(new V3(2.1,3.3,5.9).multiplyScalar(k));v.camera.lookAt(tgt);};v.fit();
  const _t=new V3(),_c=new V3(),_e=new V3();
  v.update=(dt,t)=>{
    /* a short demo plays until someone touches it, and again after 14 s idle */
    if(!auto){idleT+=dt;if(idleT>14&&!dragging){auto=true;autoT=0;}}
    if(auto&&!reduce){autoT+=dt;if(!fallen){if(autoT>3.4){autoT=0;autoK++;if(autoK%4===3)setFall(true);else{const w=WAY[autoK%WAY.length];P.tgt.set(w[0],0,w[1]);}}}else if(autoT>3.8){autoT=0;autoK++;setFall(false);}}
    /* walk */
    let moving=false;
    P.fall=clamp(P.fall+(fallen?dt/1.0:-dt/1.3),0,1);
    if(!fallen&&P.fall<0.02){const dx=P.tgt.x-P.pos.x,dz=P.tgt.z-P.pos.z,d=Math.hypot(dx,dz);if(d>0.05){const s=Math.min(d,1.15*dt);P.pos.x+=dx/d*s;P.pos.z+=dz/d*s;P.ph+=s*5.4;P.th=Math.atan2(dx,dz);moving=true;}}
    P.gait+=((moving?1:0)-P.gait)*(1-Math.exp(-dt*8));P.head=lerpAngle(P.head,P.th,1-Math.exp(-dt*6));
    let pose=mixPose(PSTAND,personWalk(reduce?0:P.ph),P.gait);
    if(P.fall>0){const a=clamp(P.fall/0.35,0,1),b=clamp((P.fall-0.35)/0.65,0,1);pose=b>0?mixPose(STUMBLE,SIDE,ease(b)):mixPose(pose,STUMBLE,ease(a));}
    applyPerson(per,pose);per.root.position.copy(P.pos);per.root.rotation.y=P.head;sk.update(per);
    /* the arm keeps the torso in the middle of its camera, with a little lag */
    per.spine.getWorldPosition(_t);_t.y+=0.12*(1-P.fall);
    aim.lerp(_t,1-Math.exp(-dt*2.6));
    const rx=aim.x-AX,rz=aim.z-AZ,u=Math.hypot(rx,rz)/S,vv=(aim.y-AY)/S-0.23;
    const low=clamp((1.05-aim.y)/0.8,0,1),a1=lerp(-0.28,-0.9,low),a2=lerp(-1.15,-0.8,low);
    const eu=-0.42*Math.sin(a1),ev=0.42*Math.cos(a1),wu=eu-0.38*Math.sin(a1+a2),wv=ev+0.38*Math.cos(a1+a2);
    arm.yaw.rotation.y=Math.atan2(-rz,rx);arm.sh.rotation.z=a1;arm.el.rotation.z=a2;arm.wr.rotation.z=Math.atan2(-(u-wu),vv-wv)-a1-a2;
    /* fall state */
    const isFall=P.fall>0.7;if(isFall!==alertOn){alertOn=isFall;camEl.classList.toggle('alert',isFall);stEl.textContent=isFall?'Fall':'Standing';}
    fallRing.visible=fallTag.visible=isFall;if(isFall){fallRing.position.x=P.pos.x;fallRing.position.z=P.pos.z;fallRing.material.opacity=0.5+0.4*Math.sin(t*6);fallTag.position.set(P.pos.x,0.75,P.pos.z);}
    scr.material.emissive.setHex(isFall?0xff3b30:GREEN);
  };
  /* robot camera: drawn into the corner of the same canvas, from the wrist */
  v.post=()=>{const W=host.clientWidth,H=host.clientHeight;if(!camEl.offsetWidth)return;
    const R=v.renderer,hr=host.getBoundingClientRect(),cr=camEl.getBoundingClientRect();
    const x=cr.left-hr.left+3,y=hr.bottom-cr.bottom+3,w=cr.width-6,h=cr.height-6;if(w<20||h<20)return;
    arm.root.updateMatrixWorld(true);arm.wr.localToWorld(_c.set(0,0.15,0));arm.wr.localToWorld(_e.set(0,1.15,0));
    rc.position.copy(_c);rc.up.set(0,1,0);rc.lookAt(_e);rc.aspect=w/h;rc.updateProjectionMatrix();
    R.setScissorTest(true);R.setScissor(x,y,w,h);R.setViewport(x,y,w,h);R.setClearColor(dark?0x0b1014:0xdfe7e3,1);R.clear();R.render(sc,rc);
    R.setScissorTest(false);R.setViewport(0,0,W,H);R.setClearColor(0x000000,0);
    let x0=9,x1=-9,y0=9,y1=-9;for(const p of sk.p){_c.copy(p).project(rc);x0=Math.min(x0,_c.x);x1=Math.max(x1,_c.x);y0=Math.min(y0,_c.y);y1=Math.max(y1,_c.y);}
    const vis=x1>-1&&x0<1&&y1>-1&&y0<1;boxEl.style.display=vis?'block':'none';
    if(vis){const px=0.06,py=0.08;x0=Math.max(-1,x0-px);x1=Math.min(1,x1+px);y0=Math.max(-1,y0-py);y1=Math.min(1,y1+py);
      boxEl.style.left=((x0+1)/2*100)+'%';boxEl.style.width=((x1-x0)/2*100)+'%';boxEl.style.top=((1-y1)/2*100)+'%';boxEl.style.height=((y1-y0)/2*100)+'%';}
  };
}
/* local GUI clips: load and play only while on screen */
function initGuiClips(){
  const vs=[...document.querySelectorAll('video.gv')];if(!vs.length)return;
  if(reduce)vs.forEach(v=>{v.controls=true;v.src=v.dataset.src;v.preload='metadata';});
  const io=new IntersectionObserver(es=>{for(const e of es){const v=e.target;if(e.isIntersecting){if(!v.getAttribute('src'))v.src=v.dataset.src;if(!reduce)v.play().catch(()=>{});}else v.pause();}},{rootMargin:'150px'});
  vs.forEach(v=>io.observe(v));
}
/* ================= NEXT: FOLLOW ON A UNITREE G1 (plan) ================= */
const G1K={KEEP:1.5,DB:0.15,STOP:0.5,VX:0.5,VYAW:0.8,KX:0.8,KYAW:1.5,FACE:20*PI/180};
const G1STEPS=[{"n": "Watch", "t": "Watch only", "x": "The head camera runs the same labels as the UR5e. The robot does not move yet.", "chips": ["no motion", "check heights with a tape"], "code": "# Same pose model and fall rules as the UR5e.\n# What changes is where the camera is: fixed in the head,\n# tilted with the body, so the IMU replaces hand-eye + arm joints.\nT_base_cam = body_tilt(imu_rpy) @ T_BODY_CAM      # head mount from the G1 model\ntorso = transform_point(T_base_cam, torso_cam)    # metres, z up\nprint(f\"torso {torso[2] - FLOOR_Z:.2f} m above the floor\")   # check with a tape"}, {"n": "Alert", "t": "Alert and speak", "x": "On a fall, the alert goes out first. Then the G1 speaks and its light turns red. Still no walking.", "chips": ["alert first", "TtsMaker", "LedControl"], "code": "from unitree_sdk2py.g1.audio.g1_audio_client import AudioClient\n\naudio = AudioClient()\naudio.SetTimeout(10.0)\naudio.Init()\n\ndef on_fall(ev):\n    notifier.on_event(ev)                  # alert first, before any step\n    audio.LedControl(255, 0, 0)\n    audio.TtsMaker(\"I see you fell. Help is on the way.\", 0)"}, {"n": "Turn", "t": "Turn toward them", "x": "The G1 turns in place to keep the person in the middle of its camera.", "chips": ["turning only", "max 0.8 rad/s"], "code": "x, y = torso                               # x forward, y left, metres\nbearing = math.atan2(y, x)                 # + means the person is to the left\nvyaw = max(-VYAW_MAX, min(VYAW_MAX, K_YAW * bearing))\nloco.Move(0.0, 0.0, vyaw)                  # turn in place, no steps"}, {"n": "Walk", "t": "Walk to 1.5 m", "x": "It walks only when facing the person and stops 1.5 m away. Anything closer than 0.5 m ahead means no forward step.", "chips": ["max 0.5 m/s", "keep 1.5 m", "LiDAR 0.5 m", "each Move lasts 1 s"], "code": "import math, sys, time\nfrom unitree_sdk2py.core.channel import ChannelFactoryInitialize\nfrom unitree_sdk2py.g1.loco.g1_loco_client import LocoClient\n\nKEEP_M, DEADBAND_M, STOP_M = 1.5, 0.15, 0.5\nVX_MAX, VYAW_MAX = 0.5, 0.8                # m/s, rad/s: a slow walk indoors\nK_X, K_YAW = 0.8, 1.5\nFACE = math.radians(20)\n\nChannelFactoryInitialize(0, sys.argv[1])\nloco = LocoClient()\nloco.SetTimeout(10.0)\nloco.Init()\n\ndef step(torso, ahead_m):\n    if torso is None:\n        loco.StopMove()                    # lost the person: stand still\n        return\n    x, y = torso\n    bearing = math.atan2(y, x)\n    dist = math.hypot(x, y)\n    vyaw = max(-VYAW_MAX, min(VYAW_MAX, K_YAW * bearing))\n    vx = 0.0\n    if abs(bearing) < FACE and dist > KEEP_M + DEADBAND_M and ahead_m > STOP_M:\n        vx = min(VX_MAX, K_X * (dist - KEEP_M))   # walk only when facing them\n    loco.Move(vx, 0.0, vyaw)               # lasts 1 s: a stalled loop stops the robot\n\nwhile True:\n    step(tracker.torso_xy(), lidar.ahead_m())     # same YOLO pose + depth as the UR5e\n    time.sleep(0.1)                               # 10 Hz"}];
function initG1(){
  const host=$('#g1Cv');if(!host)return;
  const v=makeView(host,{env:true,fov:32});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  v.controls.enabled=false;const cvs=v.renderer.domElement;cvs.style.touchAction='pan-y';cvs.style.cursor='grab';
  const dark=isDark();
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,0.95));
  const key=new THREE.DirectionalLight(0xffffff,1.6);key.position.set(3,8,5);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-6,right:6,top:5,bottom:-5});sc.add(key);
  const floorM=M(dark?0x1b252c:0xece7df,{roughness:.9}),wallM=M(dark?0x222c33:0xf4f1ec,{roughness:.95}),rugM=M(dark?0x2b3a42:0xdcdfd8,{roughness:1}),fab=M(dark?0x34515f:0x8fb3c4,{roughness:.95}),wood=M(dark?0x5a4636:0xb48a62,{roughness:.7}),otto=M(dark?0x6b4f3a:0xc58f5e,{roughness:.9});
  box(7.2,0.1,5.2,floorM,sc,0,-0.05,0);
  box(7.2,2.5,0.1,wallM,sc,0,1.25,-2.65);box(0.1,2.5,5.2,wallM,sc,-3.65,1.25,0);
  box(4.6,0.012,3.2,rugM,sc,0.4,0.006,0.4,0.02);
  box(2.0,0.42,0.7,fab,sc,1.9,0.21,-2.2,0.06);box(2.0,0.45,0.18,fab,sc,1.9,0.6,-2.48,0.06);for(const s of[-1,1])box(0.18,0.6,0.7,fab,sc,1.9+0.95*s,0.3,-2.2,0.06);
  box(0.6,0.05,0.6,wood,sc,-2.7,0.55,-2.2);for(const[x,z]of[[-2.95,-2.45],[-2.45,-2.45],[-2.95,-1.95],[-2.45,-1.95]])box(0.04,0.53,0.04,wood,sc,x,0.27,z);
  /* an ottoman in the middle of the room: what the LiDAR has to catch */
  const OB={x:-0.45,z:-0.5,r:0.34};box(0.62,0.42,0.62,otto,sc,OB.x,0.21,OB.z,0.08);
  const obTag=tag('obstacle','lbl sm');obTag.position.set(OB.x,0.62,OB.z);sc.add(obTag);
  /* the G1 */
  const g1=makeG1(v.envTex);sc.add(g1.root);
  const R={x:-2.5,z:1.45,yaw:1.9,vx:0,vyaw:0,ph:0,gait:0,ny:0,nk:0.05};
  const coneL=2.6,coneG=new THREE.ConeGeometry(coneL*Math.tan(0.6),coneL,4,1,true);coneG.translate(0,-coneL/2,0);coneG.rotateX(-PI/2);coneG.rotateZ(PI/4);
  const cone=new THREE.Mesh(coneG,new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.09,depthWrite:false,side:THREE.DoubleSide}));
  cone.position.set(0,0.12,0.09);cone.rotation.x=0.32;g1.head.add(cone);
  const say=tag('I see you fell. Help is on the way.','lbl c');say.position.set(0,1.62,0);say.visible=false;g1.root.add(say);
  const ledM=g1.glow;
  /* LiDAR stop zone in front of the G1 */
  const zoneG=grp(sc);const zoneM=new THREE.MeshBasicMaterial({color:AMBER,transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false});
  const zone=new THREE.Mesh(new THREE.RingGeometry(0.22,0.22+G1K.STOP,32,1,-PI/2-0.46,0.92),zoneM);zone.rotation.x=-PI/2;zone.position.y=0.015;zoneG.add(zone);
  /* the person, and the 1.5 m keep ring */
  const per=makePerson({shirt:0x6f7a45,pants:0x9a9068,hair:0x1d1a18});sc.add(per.root);
  const ringM=new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false});
  const ring=new THREE.Mesh(new THREE.RingGeometry(G1K.KEEP-0.025,G1K.KEEP+0.025,96),ringM);ring.rotation.x=-PI/2;ring.position.y=0.02;sc.add(ring);
  const ringTag=tag('keep 1.5 m','lbl sm');sc.add(ringTag);
  const fallRing=new THREE.Mesh(new THREE.RingGeometry(0.55,0.66,56),new THREE.MeshBasicMaterial({color:0xff3b30,transparent:true,side:THREE.DoubleSide,depthWrite:false}));fallRing.rotation.x=-PI/2;fallRing.position.y=0.025;fallRing.visible=false;sc.add(fallRing);
  const fallTag=tag('Fall','lbl fall');fallTag.visible=false;sc.add(fallTag);
  /* UI */
  const stepsEl=$('#g1Steps'),readEl=$('#g1Read'),alertEl=$('#g1Alert'),fb=$('#g1Fall');
  const tT=$('#g1T'),tX=$('#g1X'),tCh=$('#g1Chips'),tC=$('#g1C');
  let mode=3;
  stepsEl.innerHTML=G1STEPS.map((S,i)=>`<button class="tab" role="tab" type="button" data-m="${i}" aria-selected="${i===mode}"><i>${i+1}</i><span>${S.n}</span></button>`).join('');
  const setMode=m=>{mode=m;stepsEl.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-selected',+b.dataset.m===m?'true':'false'));
    const S=G1STEPS[m];tT.textContent=`${m+1}. ${S.t}`;tX.textContent=S.x;tCh.innerHTML=S.chips.map(c=>`<span>${c}</span>`).join('');tC.innerHTML=hlPy(S.code);tC.parentElement.scrollTop=0;};
  stepsEl.addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b)return;auto=false;idleT=0;setMode(+b.dataset.m);});
  setMode(mode);
  const P={pos:new V3(1.5,0,-0.6),tgt:new V3(1.5,0,-0.6),head:-2.3,th:-2.3,ph:0,gait:0,fall:0};
  let fallen=false,dragging=false,auto=true,autoT=0,autoK=0,idleT=0,alertOn=false,alertT=0;
  const setFall=f=>{fallen=f;fb.textContent=f?'Get up':'Fall';fb.setAttribute('aria-pressed',f?'true':'false');P.tgt.copy(P.pos);
    if(f){/* fall away from the ottoman or the robot, whichever is closer */
      const a1=Math.hypot(P.pos.x-OB.x,P.pos.z-OB.z),a2=Math.hypot(P.pos.x-R.x,P.pos.z-R.z),cx=a1<a2?OB.x:R.x,cz=a1<a2?OB.z:R.z;
      if(Math.min(a1,a2)<2.0){const dx=P.pos.x-cx,dz=P.pos.z-cz,d=Math.hypot(dx,dz)||1;P.th=Math.atan2(-dz/d,dx/d);}}};
  fb.addEventListener('click',()=>{auto=false;idleT=0;setFall(!fallen);});
  const push=(q,cx,cz,rr)=>{const dx=q.x-cx,dz=q.z-cz,d=Math.hypot(dx,dz);if(d<rr){q.x=cx+dx/(d||1)*rr;q.z=cz+dz/(d||1)*rr;}};
  const bounds=q=>{q.x=clamp(q.x,-3.2,3.2);q.z=clamp(q.z,-1.55,2.3);if(q.x>0.7&&q.z<-1.55)q.z=-1.55;push(q,OB.x,OB.z,OB.r+0.3);q.y=0;return q;};
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),fpl=new THREE.Plane(new V3(0,1,0),0),hit=new V3();
  const floorAt=e=>{const r=cvs.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,v.camera);return ray.ray.intersectPlane(fpl,hit)?hit:null;};
  cvs.addEventListener('pointerdown',e=>{const h=floorAt(e);if(!h)return;dragging=true;auto=false;idleT=0;if(fallen)setFall(false);P.tgt.copy(bounds(h.clone()));cvs.style.cursor='grabbing';});
  cvs.addEventListener('pointermove',e=>{if(!dragging)return;const h=floorAt(e);if(h)P.tgt.copy(bounds(h.clone()));});
  const end=()=>{dragging=false;cvs.style.cursor='grab';};
  ['pointerup','pointercancel','pointerleave'].forEach(n=>cvs.addEventListener(n,end));
  const WAY=[[1.5,-0.6],[2.5,1.7],[0.6,-1.3],[1.1,1.9],[-1.3,-1.3],[2.6,0.1],[-0.6,1.9]];
  const tgt=new V3(-0.1,0.6,0.25);
  v.onResize=(w,h)=>{const a=w/h,k=a<1?Math.max(1,1.25/a):Math.max(1,1.6/a);v.camera.position.copy(tgt).add(new V3(1.9,3.6,6.0).multiplyScalar(k));v.camera.lookAt(tgt);};v.fit();
  const _t=new V3();let readT=0;
  v.update=(dt,t)=>{
    /* a short demo plays until someone touches it, and again after 14 s idle */
    if(!auto){idleT+=dt;if(idleT>14&&!dragging){auto=true;autoT=0;}}
    if(auto&&!reduce){autoT+=dt;if(!fallen){if(autoT>5.2){autoT=0;autoK++;if(autoK%4===3)setFall(true);else{const w=WAY[autoK%WAY.length];P.tgt.set(w[0],0,w[1]);}}}else if(autoT>7){autoT=0;autoK++;setFall(false);}}
    /* the person walks (slowly) */
    let moving=false;
    P.fall=clamp(P.fall+(fallen?dt/1.0:-dt/1.3),0,1);
    if(!fallen&&P.fall<0.02){const dx=P.tgt.x-P.pos.x,dz=P.tgt.z-P.pos.z,d=Math.hypot(dx,dz);if(d>0.05){const st=Math.min(d,0.8*dt);P.pos.x+=dx/d*st;P.pos.z+=dz/d*st;P.ph+=st*6;P.th=Math.atan2(dx,dz);moving=true;}}
    push(P.pos,OB.x,OB.z,OB.r+0.3);push(P.pos,R.x,R.z,0.5);
    P.gait+=((moving?1:0)-P.gait)*(1-Math.exp(-dt*8));P.head=lerpAngle(P.head,P.th,1-Math.exp(-dt*6));
    let pose=mixPose(PSTAND,personWalk(reduce?0:P.ph),P.gait);
    if(P.fall>0){const a=clamp(P.fall/0.35,0,1),b=clamp((P.fall-0.35)/0.65,0,1);pose=b>0?mixPose(STUMBLE,SIDE,ease(b)):mixPose(pose,STUMBLE,ease(a));}
    applyPerson(per,pose);per.root.position.copy(P.pos);per.root.rotation.y=P.head;
    per.root.updateMatrixWorld(true);per.spine.getWorldPosition(_t);
    /* where the person is, in the G1's own frame: x forward, y left */
    const sy=Math.sin(R.yaw),cy=Math.cos(R.yaw);
    const dx=_t.x-R.x,dz=_t.z-R.z,xf=dx*sy+dz*cy,yl=dx*cy-dz*sy;
    const dist=Math.hypot(xf,yl),bear=Math.atan2(yl,xf),seen=Math.abs(bear)<1.7&&dist<6.5;
    /* LiDAR: nearest thing straight ahead (the ottoman) */
    const ox=OB.x-R.x,oz=OB.z-R.z,oxf=ox*sy+oz*cy,oyl=ox*cy-oz*sy;
    const ahead=(oxf>0&&Math.abs(oyl)<OB.r+0.28)?Math.max(0,oxf-OB.r-0.22):9;
    /* the same controller as the code on the right */
    let vx=0,vyaw=0,stop=false;
    if(mode>=2){
      if(!seen)stop=true;
      else{vyaw=clamp(G1K.KYAW*bear,-G1K.VYAW,G1K.VYAW);
        if(mode>=3&&Math.abs(bear)<G1K.FACE&&dist>G1K.KEEP+G1K.DB&&ahead>G1K.STOP)vx=Math.min(G1K.VX,G1K.KX*(dist-G1K.KEEP));}
    }
    const kk=1-Math.exp(-dt*4);R.vx+=(vx-R.vx)*kk;R.vyaw+=(vyaw-R.vyaw)*kk;
    R.yaw+=R.vyaw*dt;R.x+=Math.sin(R.yaw)*R.vx*dt;R.z+=Math.cos(R.yaw)*R.vx*dt;
    R.x=clamp(R.x,-3.2,3.2);R.z=clamp(R.z,-1.5,2.3);{const q={x:R.x,z:R.z};push(q,OB.x,OB.z,OB.r+0.24);R.x=q.x;R.z=q.z;}
    const gaitT=clamp(Math.abs(R.vx)/0.3+Math.abs(R.vyaw)/1.0,0,1);R.gait+=(gaitT-R.gait)*(1-Math.exp(-dt*6));
    R.ph+=dt*(2.2+4.5*Math.abs(R.vx))*(R.gait>0.02?1:0);
    R.ny=lerpAngle(R.ny,clamp(bear,-0.9,0.9),1-Math.exp(-dt*5));R.nk=lerp(R.nk,P.fall>0.5?0.38:0.05,1-Math.exp(-dt*3));
    applyG1(g1,Object.assign({},GSTAND,{ny:R.ny,nk:R.nk}),reduce?0:R.ph,R.gait);
    g1.root.position.set(R.x,0,R.z);g1.root.rotation.y=R.yaw;
    zoneG.position.set(R.x,0,R.z);zoneG.rotation.y=R.yaw;zoneG.visible=mode>=3;
    const blocked=mode>=3&&ahead<=G1K.STOP&&seen;zoneM.color.setHex(blocked?0xff3b30:AMBER);zoneM.opacity=blocked?0.6:0.3;
    ring.visible=ringTag.visible=mode>=3;ring.position.x=P.pos.x;ring.position.z=P.pos.z;ringTag.position.set(P.pos.x+G1K.KEEP*0.71,0.05,P.pos.z+G1K.KEEP*0.71);
    /* fall: alert first, then speak */
    const isFall=P.fall>0.7;
    if(isFall!==alertOn){alertOn=isFall;alertT=0;}
    alertT+=dt;
    const alerting=isFall&&mode>=1;alertEl.classList.toggle('on',alerting);
    say.visible=alerting&&alertT>0.8;ledM.color.setHex(alerting?0xff3b30:GREEN);ledM.emissive.setHex(alerting?0xff3b30:GREEN);
    fallRing.visible=fallTag.visible=isFall;if(isFall){fallRing.position.x=P.pos.x;fallRing.position.z=P.pos.z;fallRing.material.opacity=0.5+0.4*Math.sin(t*6);fallTag.position.set(P.pos.x,0.75,P.pos.z);}
    /* readout, a few times a second */
    readT-=dt;if(readT<=0){readT=0.15;
      const deg=Math.round(Math.abs(bear)*180/PI),side=bear>=0?'left':'right';
      let line,cls='';
      if(mode<2)line='Watch only: no Move() sent';
      else if(!seen){line='StopMove(): person not in view';cls='stop';}
      else{const f2=x=>(Math.abs(x)<0.005?0:x).toFixed(2);line=`Move(${f2(vx)}, 0.00, ${f2(vyaw)})`;
        if(blocked){line+=` · ${ahead.toFixed(1)} m to obstacle, no step`;cls='stop';}
        else if(mode>=3&&dist<=G1K.KEEP+G1K.DB)line+=' · at 1.5 m';
        else if(mode>=3&&Math.abs(bear)>=G1K.FACE)line+=' · turning first';}
      readEl.innerHTML=`<b>Person ${dist.toFixed(1)} m · ${deg}° ${side}</b><code class="${cls}">${line}</code>`;}
  };
}
/* ================= HOW IT WORKS: built from the fall_response code ================= */
const SNIPS=[{"key": "main", "file": "main.py", "title": "The main loop", "text": "One frame through the whole pipeline: camera pose, pose model, fall logic, follow target, events.", "chips": ["camera rate", "q quit · r reset · x stop · f simulate fall"], "code": "bgr, depth_m, t = pkt\npose = camera_pose.at(t)\n...\nevents, tracks = detector.update(bgr, depth_m, source.intrinsics, t,\n                                 T_base_cam=pose.T_base_cam, use_T=True, paused=paused)\n\nif follower is not None:\n    st = follower.update(t, tracks, camera_pose.history.latest(), responder.active_track,\n                         frozen=pose.moving)\n    responder.follow(st.q_target, st.q_rate, st.t_target)\n\nfor ev in events:\n    ...\n    record_event(ev, bgr, events_dir)\n    responder.submit(ev)"}, {"key": "cam", "file": "camera.py", "title": "Camera frame", "text": "The Orbbec Gemini 335Lg sends color and depth. Depth is aligned to the color image and turned into meters.", "chips": ["1280x720 color", "30 fps", "depth 0.25 to 8 m"], "code": "self.pipeline.start(config)\n# Software depth-to-color alignment: depth pixels line up with color pixels, so the\n# color camera intrinsics are the ones to use for deprojection.\nself.align = ob.AlignFilter(align_to_stream=ob.OBStreamType.COLOR_STREAM)\n...\nframes = self.pipeline.wait_for_frames(timeout_ms)\n...\naligned = self.align.process(frames)\n...\nraw = np.frombuffer(depth.get_data(), dtype=np.uint16).reshape(dh, dw)\ndepth_m = raw.astype(np.float32) * (depth.get_depth_scale() / 1000.0)  # scale is mm per unit\ndepth_m[(depth_m < self.depth_min_m) | (depth_m > self.depth_max_m)] = 0.0"}, {"key": "pose", "file": "pose_detector.py", "title": "Pose model and tracking", "text": "YOLO11n-pose runs as a TensorRT engine with ByteTrack, so each person keeps an id. Each id gets its own fall state machine.", "chips": ["YOLO11n-pose", "TensorRT FP16", "ByteTrack", "17 keypoints"], "code": "res = self.model.track(bgr, **self.track_kwargs)[0]\n...\nfor i in range(len(xyxy)):\n    tid = int(ids[i])\n    kc = None if kconf is None else kconf[i]\n    obs = compute_observation(t, xyxy[i], kxy[i], kc, depth_m, intr, T, self.cfg)\n    trk = self.tracks.get(tid)\n    if trk is None:\n        trk = self.tracks[tid] = TrackFallLogic(tid, self.cfg)\n    trk.keypoints = (kxy[i], kc)\n    if paused:\n        trk.hold(obs)\n    else:\n        events.extend(trk.update(obs))"}, {"key": "torso", "file": "fall_logic.py · camera_pose.py", "title": "Torso in 3D", "text": "Shoulders and hips get their depth and move into the robot base frame. The camera pose comes from the live joint angles.", "chips": ["base frame", "torso height", "torso angle"], "code": "# camera_pose.py: the camera rides on the arm\nhit = self.history.lookup(t - self.latency_s)\n...\nq, speed = hit\nmoving = self.pause_speed > 0 and speed > self.pause_speed\nreturn PoseAtFrame(self.fk(q, self.model) @ self.cal.T, moving)\n\n# fall_logic.py: compute_observation()\nfor i in TORSO:\n    if ok(i):\n        u, v = float(kp_xy[i][0]), float(kp_xy[i][1])\n        z = sample_depth(depth_m, u, v)\n        if z > 0:\n            pts[i] = deproject(intr, u, v, z)\n...\nbase = {i: transform_point(T_base_cam, p) for i, p in pts.items()}\ncenter = np.mean(list(base.values()), axis=0)\nobs.position_base = center\nobs.torso_height_m = float(center[2] - cfg.floor_z_in_base_m)"}, {"key": "fall", "file": "fall_logic.py", "title": "Fall state machine", "text": "A fast drop and then staying down is a fall. Getting straight back up is a stumble. Upright for 2 s is a recovery.", "chips": ["drop 0.40 m in 1 s", "down: < 0.55 m or > 60°", "confirm 1.5 s", "lying 8 s", "recover 2 s"], "code": "if self.state == State.UPRIGHT:\n    if down and t - self._last_descent_t <= c.descent_grace_s:\n        self.state = State.FALLING\n        self._falling_since = t\n    elif down and c.prolonged_down_s > 0 and t - self._down_since >= c.prolonged_down_s:\n        events.append(self._declare_fall(o, f\"down for {c.prolonged_down_s:.0f}s (descent not seen)\"))\n\nelif self.state == State.FALLING:\n    if down and t - self._falling_since >= c.confirm_down_s:\n        events.append(self._declare_fall(o, f\"rapid descent, down {t - self._falling_since:.1f}s\"))\n    elif not down and t - self._not_down_since >= c.cancel_falling_s:\n        self.state = State.UPRIGHT  # got straight back up: stumble, not a fall"}, {"key": "follow", "file": "follower.py · robot_interface.py", "title": "Follow controller", "text": "Smooth the person, skip moves under 3 cm, place the camera on their bearing aimed at the torso, and solve IK near the current joints.", "chips": ["smoothing 0.4 s", "deadband 3 cm", "camera 0.45 m out, 0.60 m up", "hold if closer than 1.5 m"], "code": "p = np.asarray(trk.last_obs.position_base, dtype=float)\n...\n    a = 1.0 - math.exp(-dt / max(self.cfg.smoothing_s, 1e-3))\n    self._pos += a * (p - self._pos)\n\nif self._aim is not None and np.linalg.norm(self._pos - self._aim) < self.cfg.deadband_m:\n    ...\n    return self._status(\"on target\")\n\naction = self.policy.decide(self._pos)\n...\nq = ik_near(pose_to_matrix(action.pose), q_now, self.model)   # seed with the real arm: same configuration\n\n# robot_interface.py: look_at_pose()\ncam = np.array([self.cam_radius * math.cos(az), self.cam_radius * math.sin(az), self.cam_height])\nT_base_cam = np.eye(4)\nT_base_cam[:3, :3] = look_at_rotation(cam, person_base)\nT_base_cam[:3, 3] = cam\nreturn T_base_cam @ np.linalg.inv(self.T_flange_cam), cam"}, {"key": "servo", "file": "follower.py · robot_interface.py", "title": "Servo at 500 Hz", "text": "Robot control runs in its own process. Every 2 ms it steps toward the target with capped speed and acceleration, then sends servoJ.", "chips": ["servoJ 500 Hz", "speed ≤ 0.2 rad/s", "accel ≤ 0.4 rad/s²", "feed-forward"], "code": "# JointServo.step(): speed- and acceleration-limited\nerr = np.asarray(target, dtype=float) - self.q\nff = np.zeros(6) if target_rate is None else np.asarray(target_rate, dtype=float)\nv_des = np.clip(ff + self.gain * err, -self.vmax, self.vmax)\n...\ndv = np.clip(v_des - self.v, -self.amax * dt, self.amax * dt)\nself.v = self.v + dv\nself.q = self.q + self.v * dt\n\n# _follow_loop(): one servoJ per control period\nt0 = self.rc.initPeriod()\n...\nq = servo.step(q_t + rate * ahead, min(elapsed, dt), rate)\n...\nif not self.rc.servoJ(list(map(float, q)), 0.0, 0.0, dt, c.servo_lookahead_s, c.servo_gain):\n    log.error(\"servoJ refused; stopping follow\")\n    break\nself.rc.waitPeriod(t0)"}, {"key": "arm", "file": "camera_pose.py", "title": "UR5e and joint feedback", "text": "The arm moves, so the camera moves. Joint angles come back over RTDE at 125 Hz, and fall checks pause while the arm turns fast.", "chips": ["RTDE 125 Hz", "latency 30 ms", "pause above 0.3 rad/s"], "code": "q, qd = self._rr.getActualQ(), self._rr.getActualQd()\nt = time.monotonic()\nif len(q) == 6:\n    self.history.add(t, q, qd)\n    self.connected = True"}, {"key": "resp", "file": "robot_interface.py · main.py", "title": "Fall response and alerts", "text": "On a fall, the follower locks onto the fallen person. Each FALL and RECOVERED is saved as a snapshot and a line in events.csv, ready for the alert website.", "chips": ["RESPONDING: following fallen person", "events.csv", "snapshot .jpg"], "code": "action = self.policy.decide(ev.position_base)\nlog.warning(\"FALL track %s -> %s (%s)\", ev.track_id, action.kind.upper(), action.reason)\nif self.follow_enabled and action.kind == \"look_at\":\n    # The follower already aims the camera; lock it onto the fallen person instead of a moveJ.\n    self._last_action = action\n    self._active_track = ev.track_id\n    self._last_response_t = now\n    self._active.set()\n    self.status = f\"RESPONDING: following fallen person #{ev.track_id} - {action.reason}\"\n    return\n\n# main.py: record_event()\nimg_path = events_dir / f\"{stamp}_{ev.kind.lower()}_id{ev.track_id}.jpg\"\ncv2.imwrite(str(img_path), img)\n...\nwr.writerow([stamp, ev.kind, ev.track_id, ev.reason, pos, img_path.name])"}];
const PYKW=new Set('def class return if elif else for in while not and or is None True False import from as with try except finally break continue pass lambda raise yield'.split(' '));
function hlPy(code){
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const re=/(#[^\n]*)|([fFrRbB]?"(?:[^"\\\n]|\\.)*"|[fFrRbB]?'(?:[^'\\\n]|\\.)*')|(\b\d+(?:\.\d+)?(?:e-?\d+)?\b)|(\b[A-Za-z_]\w*\b)(?=\s*\()|(\b[A-Za-z_]\w*\b)|(^\s*\.\.\.$)/gm;
  let out='',last=0,m;
  while((m=re.exec(code))){out+=esc(code.slice(last,m.index));const t=esc(m[0]);
    if(m[1])out+=`<span class="tk-c">${t}</span>`;else if(m[2])out+=`<span class="tk-s">${t}</span>`;else if(m[3])out+=`<span class="tk-n">${t}</span>`;
    else if(m[4])out+=PYKW.has(m[0])?`<span class="tk-k">${t}</span>`:`<span class="tk-f">${t}</span>`;
    else if(m[5])out+=PYKW.has(m[0])?`<span class="tk-k">${t}</span>`:t;else if(m[6])out+=`<span class="tk-e">${t}</span>`;
    last=re.lastIndex;}
  return out+esc(code.slice(last));
}
function initArch(){
  const host=$('#flCv');if(!host)return;
  const v=makeView(host,{env:true,fov:30});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  const dark=isDark(),env=v.envTex;
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,1.0));
  const key=new THREE.DirectionalLight(0xffffff,1.55);key.position.set(4,9,6);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-7,right:7,top:7,bottom:-7});sc.add(key);
  cyl(6.2,6.3,0.08,M(dark?0x1a2329:0xe4ebe8,{roughness:.9}),sc,0,-0.04,0,120);
  const R=2.7,DEG=PI/180;
  /* process arcs: vision (green), command + servo (blue), arm + joint feedback (gray) */
  const arc=(a,b,col,op)=>{const g=grp(sc,0,0.03,0);g.rotation.y=(b-90)*DEG;const m=new THREE.Mesh(new THREE.TorusGeometry(R,0.026,8,120,(b-a)*DEG),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:op}));m.rotation.x=PI/2;g.add(m);};
  arc(165,360,GREEN,.55);arc(0,72,0x4f8fd0,.6);arc(72,165,0x9aa5a0,.5);
  const plM=M(dark?0x26323b:0xffffff,{roughness:.45}),actM=new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:1.2});
  const KEYS=['cam','pose','torso','fall','follow','servo','arm'],NAMES=['Camera frame','Pose + tracking','Torso in 3D','Fall check','Follow','Servo 500 Hz','UR5e + feedback'];
  const TH=[165,210,260,310,360,50,110].map(a=>a*DEG);
  let sel='main';
  const st=TH.map((a,i)=>{const g=grp(sc,R*Math.sin(a),0,R*Math.cos(a));cyl(0.46,0.5,0.1,plM,g,0,0.05,0,40);
    const hl=new THREE.Mesh(new THREE.TorusGeometry(0.5,0.02,8,60),actM);hl.rotation.x=PI/2;hl.position.y=0.1;hl.visible=false;g.add(hl);
    const lab=tag(`<i>${i+1}</i><b>${NAMES[i]}</b>`,'lbl st');lab.element.tabIndex=0;lab.element.setAttribute('role','button');lab.element.setAttribute('aria-label',`Show the code for ${NAMES[i]}`);lab.position.set(0,1.12,0);g.add(lab);
    const go=()=>show(KEYS[i]);lab.element.addEventListener('click',go);lab.element.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go();}});
    return {g,hl,lab,a,key:KEYS[i]};});
  /* 1 camera */
  {const g=st[0].g;cyl(0.02,0.02,0.45,M(0x8a949c,{metalness:.8,roughness:.3}),g,0,0.32,0,12);const dc=makeDepthCam(env);dc.g.scale.setScalar(0.5);dc.g.position.set(0,0.62,0);g.add(dc.g);st[0].ir=dc.ir;}
  /* 2 pose model */
  const nodeM=new THREE.MeshStandardMaterial({color:0x9fb8ad,emissive:GREEN,emissiveIntensity:0.15,roughness:.4});
  {const g=st[1].g,cols=[[3,-0.26],[4,0],[3,0.26]],pts=[],lines=[];
   cols.forEach(([n,x],c)=>{pts[c]=[];for(let k=0;k<n;k++){const y=0.6+(k-(n-1)/2)*0.16;sph(0.045,nodeM,g,x,y,0);pts[c].push(new V3(x,y,0));}});
   for(let c=0;c<2;c++)for(const p of pts[c])for(const q of pts[c+1])lines.push(p.x,p.y,p.z,q.x,q.y,q.z);
   const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));g.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:dark?0x6f8a80:0x9fb8ad,transparent:true,opacity:.7})));}
  /* 3 torso in 3D */
  {const g=st[2].g;const mini=makePerson({shirt:0x6f7a45,pants:0x9a9068,hair:0x1d1a18});mini.root.scale.setScalar(0.36);mini.root.position.y=0.1;applyPerson(mini,PSTAND);g.add(mini.root);
   [[0xe0483a,'x'],[0x2fbf8f,'y'],[0x4f8fd0,'z']].forEach(([c,ax])=>{const m=cyl(0.012,0.012,0.32,new THREE.MeshBasicMaterial({color:c}),g,0,0,0,8);if(ax==='x'){m.rotation.z=PI/2;m.position.set(0.18,0.12,0.18);}else if(ax==='y'){m.position.set(0.02,0.28,0.18);}else{m.rotation.x=PI/2;m.position.set(0.02,0.12,0.34);}});}
  /* 4 fall state machine: three states, the live one lit */
  const SM=[[0x2fbf8f,'UPRIGHT'],[0xf2a93b,'FALLING'],[0xff3b30,'FALLEN']].map(([c],k)=>{const m=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.1,roughness:.4,transparent:true,opacity:.45});box(0.56,0.13,0.08,m,st[3].g,0,0.82-k*0.18,0,0.04);return m;});
  cyl(0.02,0.02,0.4,M(0x8a949c,{metalness:.8,roughness:.3}),st[3].g,0,0.3,0,12);
  /* 5 follow: where the torso is vs the middle of the picture */
  let dot,arrow;
  {const g=st[4].g,fm=M(dark?0x9aa5a0:0x22282e,{roughness:.5});cyl(0.02,0.02,0.3,M(0x8a949c,{metalness:.8,roughness:.3}),g,0,0.25,0,12);
   const f=grp(g,0,0.66,0);box(0.74,0.5,0.02,new THREE.MeshStandardMaterial({color:dark?0x0e161b:0xf4f7f6,roughness:.6}),f,0,0,-0.012);
   for(const [w,h,x,y] of [[0.78,0.03,0,0.25],[0.78,0.03,0,-0.25],[0.03,0.5,-0.375,0],[0.03,0.5,0.375,0]])box(w,h,0.03,fm,f,x,y,0);
   box(0.12,0.008,0.01,fm,f,0,0,0.012);box(0.008,0.12,0.01,fm,f,0,0,0.012);
   dot=sph(0.035,new THREE.MeshBasicMaterial({color:0xff6a4d}),f,0,0,0.02);
   arrow=new THREE.Mesh(new THREE.CylinderGeometry(0.008,0.008,1,6),new THREE.MeshBasicMaterial({color:0xff6a4d}));f.add(arrow);}
  /* 6 servo: speed dial with the 0.2 rad/s cap as the green band */
  let needle;
  {const g=st[5].g;cyl(0.02,0.02,0.3,M(0x8a949c,{metalness:.8,roughness:.3}),g,0,0.25,0,12);
   const d=grp(g,0,0.68,0);const disk=cyl(0.3,0.3,0.03,M(dark?0x1a2228:0xffffff,{roughness:.4}),d,0,0,0,40);disk.rotation.x=PI/2;
   const band=new THREE.Mesh(new THREE.TorusGeometry(0.24,0.018,6,40,PI*0.66),new THREE.MeshBasicMaterial({color:0x4f8fd0}));band.rotation.z=PI/2-PI*0.33;band.position.z=0.02;d.add(band);
   needle=grp(d,0,0,0.03);box(0.02,0.22,0.01,M(0x22282e),needle,0,0.1,0);sph(0.03,M(0x22282e),d,0,0,0.03);}
  /* 7 arm joint + feedback */
  let jt;
  {const g=st[6].g,lk=M(0xd5dadf,{roughness:.35,metalness:.2}),jc=M(0x3b7fc4,{roughness:.4});cyl(0.13,0.14,0.16,lk,g,0,0.18,0,28);cyl(0.135,0.135,0.03,jc,g,0,0.27,0,28);
   jt=grp(g,0,0.3,0);const j2=cyl(0.1,0.1,0.18,lk,jt,0,0.1,0,24);j2.rotation.x=PI/2;cyl(0.05,0.05,0.4,lk,jt,0,0.34,0,16);const c2=cyl(0.102,0.102,0.03,jc,jt,0,0.1,0.09,24);c2.rotation.x=PI/2;}
  /* 8 fall response + alert website, off the ring, fed by the fall check */
  const pa=-27*DEG,PRr=4.05;const rG=grp(sc,PRr*Math.sin(pa),0,PRr*Math.cos(pa));cyl(0.5,0.53,0.08,plM,rG,0,0.04,0,36);
  const lap=makeLaptop(env);lap.g.scale.setScalar(0.85);lap.g.position.set(0,0.08,0);lap.g.rotation.y=0.45;rG.add(lap.g);lap.draw({fall:false,url:'localhost'});
  const rLab=tag('<i>8</i><b>Response + alert</b>','lbl st');rLab.element.tabIndex=0;rLab.element.setAttribute('role','button');rLab.position.set(0,1.0,0);rG.add(rLab);
  rLab.element.addEventListener('click',()=>show('resp'));rLab.element.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show('resp');}});
  const brCurve=new THREE.CatmullRomCurve3([st[3].g.position.clone().add(new V3(-0.1,0.95,0.1)),new V3((st[3].g.position.x+rG.position.x)/2,1.45,(st[3].g.position.z+rG.position.z)/2),rG.position.clone().add(new V3(0.05,0.62,-0.05))]);
  sc.add(new THREE.Mesh(new THREE.TubeGeometry(brCurve,60,0.014,8,false),new THREE.MeshBasicMaterial({color:CORAL,transparent:true,opacity:.4,depthWrite:false})));
  const brDot=sph(0.06,new THREE.MeshStandardMaterial({color:CORAL,emissive:CORAL,emissiveIntensity:2.2}),sc,0,0,0);brDot.visible=false;
  const pk=sph(0.075,new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:2.4}),sc,0,0,0);
  /* the robot in the middle, the person it follows */
  const blk=M(0x15191d,{roughness:.5,metalness:.3});cyl(0.42,0.44,0.04,blk,sc,0,0.02,0,40);cyl(0.07,0.07,0.5,M(0x8a949c,{metalness:.7,roughness:.35}),sc,0,0.27,0,20);cyl(0.15,0.15,0.04,blk,sc,0,0.54,0,24);
  const AY=0.56,S=1.45;const arm=makeURArm(env);arm.root.position.y=AY;arm.root.scale.setScalar(S);sc.add(arm.root);
  const cone=new THREE.Mesh(new THREE.ConeGeometry(1,1,24,1,true),new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:dark?.12:.1,depthWrite:false,side:THREE.DoubleSide}));sc.add(cone);
  const per=makePerson({shirt:0x6f7a45,pants:0x9a9068,hair:0x1d1a18});sc.add(per.root);
  const PR2=3.85;const P={a:75*DEG,dir:1,ph:0,fall:0,fallen:false,t:0};
  const tgt=new V3(0.45,0.35,0.75);v.controls.target.copy(tgt);v.controls.minPolarAngle=0.45;v.controls.maxPolarAngle=1.25;v.controls.minAzimuthAngle=-0.9;v.controls.maxAzimuthAngle=0.9;
  v.onResize=(w,h)=>{const a=w/h,k=Math.max(0.9,1.55/a);v.camera.position.copy(tgt).add(new V3(0,6.3,8.0).multiplyScalar(k));v.controls.update();};v.fit();
  /* code panel */
  const ORDER=SNIPS.map(s=>s.key),cF=$('#cFile'),cT=$('#cTitle'),cX=$('#cText'),cC=$('#cChips'),cCode=$('#cCode');
  function show(k){sel=k;const s=SNIPS.find(z=>z.key===k);if(!s)return;
    cF.textContent=s.file;cT.textContent=s.title;cX.textContent=s.text;cC.innerHTML=s.chips.map(c=>`<span>${c}</span>`).join('');cCode.innerHTML=hlPy(s.code);cCode.parentElement.scrollTop=0;
    st.forEach(z=>z.lab.element.classList.toggle('sel',z.key===k));rLab.element.classList.toggle('sel',k==='resp');}
  $('#cPrev').addEventListener('click',()=>show(ORDER[(ORDER.indexOf(sel)-1+ORDER.length)%ORDER.length]));
  $('#cNext').addEventListener('click',()=>show(ORDER[(ORDER.indexOf(sel)+1)%ORDER.length]));
  /* tap a block in 3D */
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),cvs=v.renderer.domElement;let dn=null;
  cvs.addEventListener('pointerdown',e=>{dn=[e.clientX,e.clientY];});
  cvs.addEventListener('pointerup',e=>{if(!dn)return;const mv=Math.hypot(e.clientX-dn[0],e.clientY-dn[1]);dn=null;if(mv>6)return;
    const r=cvs.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,v.renderCam||v.camera);
    let best=null,bd=1e9;[...st.map(z=>[z.g,z.key]),[rG,'resp']].forEach(([g,k])=>{const h=ray.intersectObject(g,true)[0];if(h&&h.distance<bd){bd=h.distance;best=k;}});if(best)show(best);});
  show('main');
  let yaw=0,aimY=1.1,errX=0,errY=0,cmd=0,phase=0,lapS=false;const _t=new V3(),_c=new V3(),_e=new V3(),_q=new V3();
  v.update=(dt,t)=>{
    const k=reduce?0:1;
    P.t+=dt;
    if(!P.fallen&&P.t>11&&k){P.fallen=true;P.t=0;}
    if(P.fallen&&P.t>4.5){P.fallen=false;P.t=0;}
    P.fall=clamp(P.fall+(P.fallen?dt/0.9:-dt/1.2),0,1);
    if(!P.fallen&&P.fall<0.02&&k){P.a+=P.dir*dt*0.3;if(P.a>118*DEG)P.dir=-1;if(P.a<58*DEG)P.dir=1;P.ph+=dt*0.3*PR2*5.4;}
    per.root.position.set(PR2*Math.sin(P.a),0,PR2*Math.cos(P.a));per.root.rotation.y=P.a+P.dir*PI/2;
    let pose=mixPose(PSTAND,personWalk(P.ph),(P.fall<0.02&&k)?1:0);
    if(P.fall>0){const a=clamp(P.fall/0.35,0,1),b=clamp((P.fall-0.35)/0.65,0,1);pose=b>0?mixPose(STUMBLE,PRONE,ease(b)):mixPose(pose,STUMBLE,ease(a));}
    applyPerson(per,pose);
    /* follow: capped turn toward the torso */
    per.spine.getWorldPosition(_t);
    const want=Math.atan2(-_t.z,_t.x);errX=((want-yaw+PI)%(2*PI)+2*PI)%(2*PI)-PI;
    cmd=clamp(errX*2.0,-0.6,0.6);if(Math.abs(errX)<0.02)cmd=0;yaw+=cmd*dt;arm.yaw.rotation.y=yaw;
    const ty=_t.y+0.1*(1-P.fall);errY=ty-aimY;aimY+=clamp(errY*2.0,-0.6,0.6)*dt;
    const u=Math.hypot(_t.x,_t.z)/S,vv=(aimY-AY)/S-0.23,low=clamp((1.05-aimY)/0.8,0,1),a1=lerp(-0.22,-0.75,low),a2=lerp(-1.2,-0.9,low);
    const eu=-0.42*Math.sin(a1),ev=0.42*Math.cos(a1),wu=eu-0.38*Math.sin(a1+a2),wv=ev+0.38*Math.cos(a1+a2);
    arm.sh.rotation.z=a1;arm.el.rotation.z=a2;arm.wr.rotation.z=Math.atan2(-(u-wu),vv-wv)-a1-a2;
    arm.root.updateMatrixWorld(true);arm.wr.localToWorld(_c.set(0,0.14,0));arm.wr.localToWorld(_e.set(0,1.14,0));_e.sub(_c).normalize();
    const L=_c.distanceTo(_t)*1.02;cone.scale.set(0.2*L,L,0.2*L);cone.position.copy(_c).addScaledVector(_e,L/2);cone.quaternion.setFromUnitVectors(UP,_q.copy(_e).negate());
    const ex=clamp(errX*0.9,-0.32,0.32),ey=clamp(errY*0.4,-0.2,0.2);dot.position.set(ex,ey,0.02);
    if(Math.hypot(ex,ey)>0.02){arrow.visible=true;orient(arrow,new V3(ex,ey,0.02),new V3(0,0,0.02));}else arrow.visible=false;
    needle.rotation.z=-cmd/0.6*PI*0.33;jt.rotation.y+=cmd*dt*3;
    /* state machine lights */
    const sIdx=P.fall>0.6?2:(P.fall>0.03&&P.fallen?1:0);SM.forEach((m,i)=>{m.emissiveIntensity=i===sIdx?1.3:0.08;m.opacity=i===sIdx?1:0.4;});
    /* packet around the ring */
    phase=(phase+dt*k/4.6)%1;const pa2=TH[0]+phase*2*PI;pk.position.set(R*Math.sin(pa2),0.08+0.04*Math.sin(t*8),R*Math.cos(pa2));
    let on=-1;st.forEach((s,i)=>{const d=Math.abs(((pa2-s.a+PI)%(2*PI)+2*PI)%(2*PI)-PI);const a=d<14*DEG;s.hl.visible=a||s.key===sel;s.lab.element.classList.toggle('on',a);if(a)on=i;});
    nodeM.emissiveIntensity=on===1?1.4:0.15;if(st[0].ir)st[0].ir.emissiveIntensity=on===0?1.6:0.5;
    nodeM.color.setHex(P.fall>0.6?0xff6a4d:0x9fb8ad);nodeM.emissive.setHex(P.fall>0.6?CORAL:GREEN);
    /* fall: coral dot to the alert website */
    const fp=P.fallen?clamp((P.t-0.6)/1.2,0,1):0;brDot.visible=P.fallen&&P.t>0.6&&fp<1;if(brDot.visible)brDot.position.copy(brCurve.getPoint(fp));
    const lw=P.fallen&&fp>=1;if(lw!==lapS){lapS=lw;lap.draw({fall:lw});}
    rLab.element.classList.toggle('on',lw);
  };
}
/* ================= SYNCED ROOM + ROBOT VIEW ================= */
function initSync(){
  const root=$('#sync');if(!root)return;
  const B='https://cdn.jsdelivr.net/gh/ZaidKamil1574/zrmap-assets@5d6e11ff6f3da5984a91b24652841c91850dca8a/grace-media/';
  const CH=[
   {n:'I walk',room:'rv-walk'},
   {n:'I fall',room:'rv-fall',f:1,ev:{t:1.9,html:'<b>FALL</b>events.csv · 16:30:44 · track #52 · rapid descent, down 1.6s'}},
   {n:'I get up',room:'rv-getup',ev:{t:5.7,html:'<b class="ok">RECOVERED</b>events.csv · 16:31:00 · track #52 · upright again'}},
   {n:'I sit, then lie down',room:'rv-sit2',ev:{t:10.2,html:'<b>FALL</b>events.csv · 16:31:50 · track #62 · down for 8s (descent not seen)'}},
   {n:'I walk up close',room:'rv-close2',ev:{t:1.2,html:'<b class="ok">RECOVERED</b>events.csv · 16:31:56 · track #62 · upright again'}}];
  const vR=$('#svRoom'),vB=$('#svRobot'),bar=$('#svBar'),evl=$('#evLine'),chaps=$('#chaps');
  chaps.innerHTML=CH.map((c,i)=>`<button class="chap${c.f?' f':''}" role="tab" type="button" data-k="${i}" aria-selected="false"><i>${i+1}</i>${c.n}</button>`).join('');
  let k=0,vis=false,shown=false,ready=0,need=1,gen=0,loaded=false;
  const play=()=>{if(reduce||ready<need)return;const p=[vB.play()];if(CH[k].room)p.push(vR.play());p.forEach(x=>x&&x.catch&&x.catch(()=>{}));};
  /* both clips wait until they can play, then start together; drift is fixed by nudging speed, not by seeking */
  function load(i){k=i;shown=false;evl.innerHTML='';loaded=true;const my=++gen;
    chaps.querySelectorAll('.chap').forEach(b=>b.setAttribute('aria-selected',+b.dataset.k===i?'true':'false'));
    const c=CH[i],rb=c.room||c.solo;root.classList.toggle('solo',!c.room);
    vB.pause();vR.pause();ready=0;need=c.room?2:1;vR.playbackRate=1;
    const ok=()=>{if(my!==gen)return;if(++ready===need){vB.currentTime=0;if(c.room)vR.currentTime=0;if(vis)play();}};
    vB.preload='auto';vB.poster=B+rb+'-robot.jpg';vB.src=B+rb+'-robot.mp4';vB.addEventListener('canplay',ok,{once:true});
    if(c.room){vR.preload='auto';vR.poster=B+c.room+'-room.jpg';vR.src=B+c.room+'-room.mp4';vR.addEventListener('canplay',ok,{once:true});}
    else{vR.removeAttribute('src');vR.removeAttribute('poster');vR.load();}
    bar.style.width='0';}
  vB.addEventListener('timeupdate',()=>{const c=CH[k];
    if(c.room&&vR.readyState>=2&&!vR.paused){const d=vB.currentTime-vR.currentTime;if(Math.abs(d)>0.6&&!vR.seeking)vR.currentTime=vB.currentTime;else vR.playbackRate=clamp(1+d*0.8,0.8,1.25);}
    bar.style.width=(vB.currentTime/(vB.duration||1)*100)+'%';
    if(c.ev&&!shown&&vB.currentTime>=c.ev.t){shown=true;evl.innerHTML=c.ev.html;}});
  vB.addEventListener('waiting',()=>{if(CH[k].room)vR.pause();});
  vB.addEventListener('playing',()=>{if(CH[k].room&&vis){const p=vR.play();if(p&&p.catch)p.catch(()=>{});}});
  vB.addEventListener('ended',()=>load((k+1)%CH.length));
  chaps.addEventListener('click',e=>{const b=e.target.closest('.chap');if(b)load(+b.dataset.k);});
  if(reduce){vB.controls=true;}
  new IntersectionObserver(es=>{vis=es[0].isIntersecting;if(vis){if(!loaded)load(0);else play();}else{vB.pause();vR.pause();}},{threshold:.2}).observe(root);
  chaps.querySelector('.chap').setAttribute('aria-selected','true');vB.poster=B+'rv-walk-robot.jpg';vR.poster=B+'rv-walk-room.jpg';
}

function initMap(){
  const host=$('#mapCv');const v=makeView(host,{env:true,fov:32});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,0.9));const d=new THREE.DirectionalLight(0xffffff,1.6);d.position.set(5,10,6);d.castShadow=true;d.shadow.mapSize.set(2048,2048);Object.assign(d.shadow.camera,{left:-9,right:9,top:9,bottom:-9});sc.add(d);
  cyl(6.7,6.8,0.12,M(isDark()?0x1a2329:0xe4ebe8,{roughness:.9}),sc,0,-0.06,0,96);
  cyl(0.95,1.05,0.5,new THREE.MeshStandardMaterial({color:0x101418,roughness:.3,metalness:.4}),sc,0,0.25,0,48);
  const ct=text3d('GRACE',{size:0.3,depth:0.08});ct.position.set(0,0.52,0.05);ct.rotation.x=-PI/2;sc.add(ct);
  const rp={};
  ROLE.forEach(([k,n],i)=>{const a=i/ROLE.length*PI*2;const p=new V3(Math.sin(a)*2.7,0,Math.cos(a)*2.7);rp[k]=p;cyl(0.45,0.45,0.5,new THREE.MeshStandardMaterial({color:COLX[i],emissive:COLX[i],emissiveIntensity:.25,roughness:.4}),sc,p.x,0.25,p.z,6);
    const l=tag(n,'lbl hot role');l.element.dataset.role=k;l.position.set(p.x,0.8,p.z);sc.add(l);});
  const links=[];
  EXP.forEach(([n,line,fits],i)=>{const a=(i+0.5)/EXP.length*PI*2;const p=new V3(Math.sin(a)*5.5,0,Math.cos(a)*5.5);
    const m=box(0.95,0.36,0.6,new THREE.MeshStandardMaterial({color:isDark()?0x2a353e:0xffffff,roughness:.5}),sc,p.x,0.18,p.z,0.1);m.lookAt(0,0.18,0);
    const l=tag(n,'lbl hot');l.element.dataset.exp=i;l.position.set(p.x,0.62,p.z);sc.add(l);
    fits.forEach(k=>{const A=new V3(p.x,0.3,p.z),B=rp[k].clone().setY(0.45);const C=A.clone().add(B).multiplyScalar(.5);C.y+=1.1;const cv=new THREE.QuadraticBezierCurve3(A,C,B);
      const mat=new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.35});sc.add(new THREE.Mesh(new THREE.TubeGeometry(cv,30,0.022,6,false),mat));
      const pk=new THREE.Mesh(new THREE.SphereGeometry(0.06,10,8),new THREE.MeshBasicMaterial({color:GREEN}));sc.add(pk);links.push({i,k,mat,cv,pk,o:Math.random()});});});
  const info=$('#mapInfo');let selE=null,selR=null;
  function show(){const any=selE!==null||selR!==null;
    links.forEach(L=>{const on=!any||L.i===selE||L.k===selR;L.mat.opacity=on?(any?0.95:0.35):0.06;L.pk.visible=on;});
    host.querySelectorAll('[data-exp]').forEach(el=>el.classList.toggle('on',+el.dataset.exp===selE||(selR!==null&&EXP[+el.dataset.exp][2].includes(selR))));
    host.querySelectorAll('[data-role]').forEach(el=>el.classList.toggle('on',el.dataset.role===selR||(selE!==null&&EXP[selE][2].includes(el.dataset.role))));
    if(selE!==null){const E=EXP[selE];info.innerHTML=`<b>${E[0]}</b>${E[1]}<span>Fits: ${E[2].map(k=>ROLE.find(r=>r[0]===k)[1]).join(', ')}</span>`;}
    else if(selR!==null){const R=ROLE.find(r=>r[0]===selR);info.innerHTML=`<b>${R[1]}</b>${EXP.filter(e=>e[2].includes(selR)).map(e=>e[0]).join(' · ')}`;}
    else info.innerHTML='<b>Tap a project or a skill</b>Each line shows where my past work fits this role.';}
  host.addEventListener('click',e=>{const t=e.target.closest('[data-exp],[data-role]');if(!t)return;if(t.dataset.exp!==undefined){const i=+t.dataset.exp;selE=selE===i?null:i;selR=null;}else{const k=t.dataset.role;selR=selR===k?null:k;selE=null;}show();v.controls.autoRotate=false;});
  v.controls.target.set(0,0.3,0);v.controls.autoRotate=!reduce;v.controls.autoRotateSpeed=0.4;v.controls.minPolarAngle=0.4;v.controls.maxPolarAngle=1.2;
  v.onResize=()=>{const k=Math.max(1,1.3/v.camera.aspect);v.camera.position.set(0,10.2*k,13.2*k);v.controls.update();};v.fit();
  show();
  v.update=(dt,t)=>{links.forEach(L=>{if(L.pk.visible)L.pk.position.copy(L.cv.getPoint(reduce?0.5:(t*0.25+L.o)%1));});};
}

/* ================= WORK CARDS ================= */
const WORK=[
 ['<30 ms','VR teleop of real robots','MindHome · UR arms + Unitree quadruped'],
 ['4 robots','Data center teleop simulator','Built as a demo for Droyd · Unity, WebGL, Quest 3','https://www.mzaidk.com/droyd','mzaidk.com/droyd'],
 ['IK','Surgical robot console in VR','Personal · IK, remote center of motion, proximity zones'],
 ['40%','Live sensors in 3D twins','z/R Map · Cisco LoRaWAN, Azure, Unity','https://www.zrmap.com','zrmap.com'],
 ['<60%','Voice guide that confirms when unsure','z/R Map · Azure speech, RAG, LLM'],
 ['90 FPS','Vision on smart glasses','Vuzix · OpenCV, ResNet face recognition'],
 ['98.4%','Brain MRI classifier','ResNet18 on an RTX 5090, tested on held-out scans','https://github.com/ZaidKamil1574/Brain-Tumor-Classification','GitHub'],
 ['0.73 px','Photos to 3D tours','Dinex · COLMAP, Gaussian splatting'],
 ['UR5e','ShiftDeck browser teleop','Personal · simulated arm in the browser','https://github.com/ZaidKamil1574/shiftdeck','GitHub'],
 ['45%','HoloLens learning study','Texas A&M · 3 cohorts, IEEE paper']
];
function initCards(){
  $('#cards').innerHTML=WORK.map(w=>`<article class="wc tilt"><b>${w[0].replace('<','&lt;')}</b><h3>${w[1]}</h3><p>${w[2]}</p>${w[3]?`<a href="${w[3]}">${w[4]}</a>`:''}</article>`).join('');
  if(reduce||coarse)return;
  document.addEventListener('pointermove',e=>{const el=e.target.closest&&e.target.closest('.tilt');document.querySelectorAll('.tilt').forEach(c=>{if(c!==el)c.style.transform='';});if(!el)return;const r=el.getBoundingClientRect();const x=(e.clientX-r.left)/r.width-0.5,y=(e.clientY-r.top)/r.height-0.5;const s=el.classList.contains('wc')?8:3;el.style.transform=`perspective(900px) rotateX(${(-y*s).toFixed(2)}deg) rotateY(${(x*s).toFixed(2)}deg)`;});
}

function initNori(){
  const host=$('#nrCv');if(!host)return;
  const B='https://cdn.jsdelivr.net/gh/ZaidKamil1574/zrmap-assets@265b51e36e9e113624532dce5dde8dc39e744267/grace-media/nori/';
  const KEEP=1.5,DB=0.12,VMAX=0.45,WMAX=1.1,LIFT_REST=0.30,LIFT_LOW=0.02,LIFT_SPD=0.12,WHEEL_R=0.0762,HALF_TRACK=0.15,DT=1/60,SAY='Are you okay? I have alerted your caregiver.';
  const v=makeView(host,{env:true,fov:34});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  const cvs=v.renderer.domElement;cvs.style.touchAction='pan-y';cvs.style.cursor='grab';
  const dark=isDark(),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const P=(x,y)=>new THREE.Vector3(x,0,-y);
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,0.9));
  const key=new THREE.DirectionalLight(0xffffff,1.7);key.position.set(3.5,7,4);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:1,far:20});key.shadow.bias=-0.0004;sc.add(key);
  const mesh=(g,m,x,y,z,par)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;(par||sc).add(o);return o;};
  const bx=(w,h,d,m,x,y,z)=>mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z);
  const floorM=M(dark?0x1b252c:0xece7df,{roughness:.9}),wallM=M(dark?0x222c33:0xf4f1ec,{roughness:.95}),rugM=M(dark?0x2b3a42:0xdcd6c9,{roughness:1}),fab=M(dark?0x34515f:0x8a96a6,{roughness:.95}),wood=M(dark?0x5a4636:0xb49c7c,{roughness:.7}),leaf=M(dark?0x3f6b48:0x5f8f62,{roughness:.9}),potM=M(dark?0x6b5d4c:0xc9b8a0);
  bx(7.2,0.1,6,floorM,0,-0.05,0);bx(7.2,1.1,0.08,wallM,0,0.55,-3);bx(0.08,1.1,6,wallM,-3.6,0.55,0);
  mesh(new THREE.BoxGeometry(3,0.01,1.9),rugM,0.3,0.005,-0.6);
  bx(2.3,0.42,0.85,fab,0.2,0.21,-2.45);bx(2.3,0.45,0.2,fab,0.2,0.6,-2.8);bx(0.2,0.55,0.85,fab,-0.95,0.27,-2.45);bx(0.2,0.55,0.85,fab,1.35,0.27,-2.45);
  bx(0.6,0.45,0.5,wood,2.2,0.225,-2.55);
  mesh(new THREE.CylinderGeometry(0.17,0.13,0.36,24),potM,2.95,0.18,-2.55);
  for(const[x,y,z,r]of[[0,0.62,0,0.26],[0.12,0.8,0.05,0.2],[-0.1,0.78,-0.06,0.19]])mesh(new THREE.SphereGeometry(r,20,14),leaf,2.95+x,y,-2.55+z);
  /* partner check: six 3D buttons on a board above the back wall; pressing one opens a panel */
  const PC=[['Integration ease','Open Python SDK, published protocol and a mock robot. Tested a driver and it passes all 33 tests.'],
    ['Hardware and tech','Wheels, 19 joints, two 1.5 kg arms, a lift rated to 55 kg, four cameras, lidar, microphones and a speaker. The computer is a Raspberry Pi 5: fine for light vision models, while heavier ones need an add-on Jetson.'],
    ['Affordability','Listed at $1,688 with no deposit, and repair parts are open source. An add-on Jetson adds a few hundred dollars. Fleet pricing to confirm.'],
    ['Customer service quality','Support today is Discord and the founder. The SDK docs are clear and come with a mock robot. No warranty or response time posted yet.'],
    ['Safety','Software e-stop and a watchdog that stops the robot if commands stop. No hardware e-stop or certification published yet.'],
    ['Data and privacy','Sessions start through Nori\'s cloud service. A fully offline mode is to confirm, and care data should stay Grace\'s.']];
  const txTex=(str,w,h,o={})=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');if(o.bg){x.fillStyle=o.bg;x.fillRect(0,0,w,h);}
    x.fillStyle=o.fg||'#101418';x.font=`${o.wt||800} ${o.px||46}px Manrope, system-ui, sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(str,w/2,h/2+2);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;};
  const board=new THREE.Group();board.position.set(-0.5,1.42,-2.93);board.scale.setScalar(0.85);sc.add(board);
  mesh(rbg(5.9,1.5,0.06,0.06),M(dark?0x1b252c:0xffffff,{roughness:.6}),0,0,0,board);
  {const tt=new THREE.Mesh(new THREE.PlaneGeometry(4.4,0.3),new THREE.MeshBasicMaterial({map:txTex('Partner check: tap a criterion',1024,72,{fg:dark?'#9eabb5':'#56616b',px:40,wt:700}),transparent:true}));tt.position.set(0,0.52,0.035);board.add(tt);}
  const pcBtns=PC.map(([n],i)=>{const g=new THREE.Group();g.position.set(-1.88+(i%3)*1.88,0.12-Math.floor(i/3)*0.56,0.03);board.add(g);
    const mat=new THREE.MeshStandardMaterial({color:dark?0x26323b:0xf3f6f5,roughness:.45,emissive:GREEN,emissiveIntensity:0});const body=mesh(rbg(1.76,0.44,0.1,0.06),mat,0,0,0.05,g);
    const face=new THREE.Mesh(new THREE.PlaneGeometry(1.68,0.4),new THREE.MeshBasicMaterial({map:txTex(n,1024,244,{fg:dark?'#eef2f4':'#101418',px:n.length>18?66:80}),transparent:true}));face.position.z=0.102;g.add(face);
    body.userData.pc=i;face.userData.pc=i;return{g,mat,body,face,z:0.03};});
  const pcCard=$('#nrInfo'),pcT=$('#nrInfoT'),pcX=$('#nrInfoX');let pcSel=-1;
  const pcPick=i=>{pcSel=pcSel===i?-1:i;pcBtns.forEach((b,k)=>{const on=k===pcSel;b.mat.emissiveIntensity=on?0.55:0;b.mat.color.set(on?GREEN:(dark?0x26323b:0xf3f6f5));});
    if(pcSel<0){pcCard.hidden=true;return;}pcT.textContent=PC[pcSel][0];pcX.textContent=PC[pcSel][1];pcCard.hidden=false;};
  $('#nrInfoC').addEventListener('click',()=>{if(pcSel>=0)pcPick(pcSel);});
  {const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();let dn=null;const hits=pcBtns.flatMap(b=>[b.body,b.face]);
   cvs.addEventListener('pointerdown',e=>{dn=[e.clientX,e.clientY];});
   cvs.addEventListener('pointerup',e=>{if(!dn)return;const mv=Math.hypot(e.clientX-dn[0],e.clientY-dn[1]);dn=null;if(mv>6)return;
     const r=cvs.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,v.camera);const h=ray.intersectObjects(hits,false)[0];if(h){pcBtns[h.object.userData.pc].z=-0.03;pcPick(h.object.userData.pc);}});
   cvs.addEventListener('pointermove',e=>{if(dn)return;const r=cvs.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,v.camera);cvs.style.cursor=ray.intersectObjects(hits,false).length?'pointer':'grab';});}
  const pcUpdate=dt=>{for(const b of pcBtns){b.g.position.z+=(b.z-b.g.position.z)*Math.min(1,dt*14);if(b.z<0.03)b.z=Math.min(0.03,b.z+dt*0.25);}};
  /* person */
  const person=(()=>{const g=new THREE.Group(),body=new THREE.Group();g.add(body);
    const skin=M(0xd6ae92),shirt=M(0x3c6db3),pants=M(0x2b3038),hair=M(0x2b2522),limb=(r,l)=>new THREE.CapsuleGeometry(r,l,4,10);
    const legs=[-1,1].map(s=>{const L=new THREE.Group();L.position.set(0,0.92,s*0.1);body.add(L);mesh(limb(0.065,0.74),pants,0,-0.45,0,L);mesh(new THREE.BoxGeometry(0.22,0.07,0.1),pants,0.05,-0.88,0,L);return L;});
    mesh(limb(0.15,0.36),shirt,0,1.24,0,body).scale.set(0.78,1,1.3);
    mesh(new THREE.SphereGeometry(0.105,20,16),skin,0.01,1.64,0,body);mesh(new THREE.SphereGeometry(0.108,20,16,0,Math.PI*2,0,Math.PI/2),hair,-0.01,1.655,0,body);
    const arms=[-1,1].map(s=>{const A=new THREE.Group();A.position.set(0,1.46,s*0.23);body.add(A);mesh(limb(0.045,0.5),shirt,0,-0.3,0,A);mesh(new THREE.SphereGeometry(0.045,12,10),skin,0,-0.6,0,A);return A;});
    sc.add(g);return{g,body,legs,arms};})();
  const ring=new THREE.Mesh(new THREE.RingGeometry(KEEP-0.012,KEEP+0.012,96),new THREE.MeshBasicMaterial({color:dark?0xeef2f4:0x101418,transparent:true,opacity:0.35}));ring.rotation.x=-Math.PI/2;sc.add(ring);
  const target=new THREE.Mesh(new THREE.RingGeometry(0.1,0.14,40),new THREE.MeshBasicMaterial({color:0xe0a800}));target.rotation.x=-Math.PI/2;target.visible=false;sc.add(target);
  /* the robot, from Nori's URDF */
  const holder=new THREE.Group(),zUp=new THREE.Group();zUp.rotation.x=-Math.PI/2;holder.add(zUp);sc.add(holder);
  const joints={},links={},nums=s=>(s||'0 0 0').trim().split(/\s+/).map(Number);
  const setO=(o,el)=>{if(!el)return;const p=nums(el.getAttribute('xyz')),r=nums(el.getAttribute('rpy'));o.position.set(p[0],p[1],p[2]);o.rotation.set(r[0],r[1],r[2],'ZYX');};
  const setJ=(n,x)=>{const j=joints[n];if(!j)return;if(j.type==='prismatic')j.m.position.copy(j.ax).multiplyScalar(x);else j.m.quaternion.setFromAxisAngle(j.ax,x);};
  const geoOf=e=>{const by=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;const q=new Uint16Array(by(e.pos)),ix=e.i32?new Uint32Array(by(e.idx)):new Uint16Array(by(e.idx)),pos=new Float32Array(q.length);
    for(let i=0;i<q.length;i++){const k=i%3;pos[i]=e.min[k]+q[i]*e.scale[k];}let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setIndex(new THREE.BufferAttribute(ix,1));g=g.toNonIndexed();g.computeVertexNormals();return g;};
  const load=$('#nrLoad');let got=0;const TOTAL=1539845;
  const prog=()=>{load.textContent='Loading the Nori A3 model: '+(got/1e6).toFixed(1)+' of '+(TOTAL/1e6).toFixed(1)+' MB';};
  async function bin(u){const r=await fetch(u);if(!r.ok)throw new Error(r.status);if(!r.body){const b=await r.arrayBuffer();got+=b.byteLength;prog();return b;}
    const rd=r.body.getReader(),parts=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;got+=value.length;prog();}
    const out=new Uint8Array(n);let o=0;for(const p of parts){out.set(p,o);o+=p.length;}return out.buffer;}
  async function loadRobot(){
    const pack=JSON.parse(new TextDecoder().decode(await bin(B+'nori_meshes.json')));
    const root=new DOMParser().parseFromString(await (await fetch(B+'nori.xml')).text(),'application/xml').documentElement,col={};
    for(const m of root.children)if(m.tagName==='material'){const c=m.querySelector('color');if(c)col[m.getAttribute('name')]=nums(c.getAttribute('rgba'));}
    for(const L of root.children){if(L.tagName!=='link')continue;const g=new THREE.Group();links[L.getAttribute('name')]=g;
      for(const vi of L.children){if(vi.tagName!=='visual')continue;const geo=vi.querySelector('geometry > *'),me=vi.querySelector('material');if(!geo)continue;
        const c=(me&&col[me.getAttribute('name')])||[0.6,0.6,0.6,1],mat=new THREE.MeshStandardMaterial({color:new THREE.Color().setRGB(c[0],c[1],c[2],THREE.SRGBColorSpace),roughness:c[0]<0.25?0.7:0.45,metalness:me&&/metal/.test(me.getAttribute('name'))?0.6:0});
        const h=new THREE.Group();setO(h,vi.querySelector('origin'));g.add(h);
        const put=gg=>{const o=new THREE.Mesh(gg,mat);o.castShadow=o.receiveShadow=true;h.add(o);return o;};
        if(geo.tagName==='mesh'){const e=pack[geo.getAttribute('filename')],s=nums(geo.getAttribute('scale')||'1 1 1');if(e)put(geoOf(e)).scale.set(s[0],s[1],s[2]);}
        else if(geo.tagName==='box'){const s=nums(geo.getAttribute('size'));put(new THREE.BoxGeometry(s[0],s[1],s[2]));}
        else if(geo.tagName==='cylinder'){put(new THREE.CylinderGeometry(+geo.getAttribute('radius'),+geo.getAttribute('radius'),+geo.getAttribute('length'),24)).rotation.x=Math.PI/2;}
        else if(geo.tagName==='sphere')put(new THREE.SphereGeometry(+geo.getAttribute('radius'),20,14));}}
    const kids=new Set();
    for(const J of root.children){if(J.tagName!=='joint')continue;const pa=J.querySelector('parent').getAttribute('link'),ch=J.querySelector('child').getAttribute('link'),f=new THREE.Group(),m=new THREE.Group();
      setO(f,J.querySelector('origin'));f.add(m);m.add(links[ch]);links[pa].add(f);kids.add(ch);const ax=J.querySelector('axis');
      joints[J.getAttribute('name')]={type:J.getAttribute('type'),m,ax:new THREE.Vector3(...nums(ax?ax.getAttribute('xyz'):'1 0 0')).normalize()};}
    zUp.add(links[Object.keys(links).find(n=>!kids.has(n))]);
    for(const[k,x]of Object.entries({left_shoulder_roll_joint:1.45,right_shoulder_roll_joint:-1.45,left_elbow_pitch_joint:0.35,right_elbow_pitch_joint:0.35}))setJ(k,x);
  }
  /* the controller, run once ahead of time */
  const WP=[[1.9,-0.6],[2.0,0.9],[0.6,1.2],[-0.9,0.6],[-1.4,-0.4]],T_FALL=13.2;
  const F=(()=>{const F={rx:[],ry:[],rp:[],wl:[],wr:[],lift:[],px:[],py:[],pp:[],ph:[],fall:[],st:[],cmd:[],d:[],v:[],tx:[],ty:[]};
    let rx=-2.3,ry=-1.9,rp=0.2,wl=0,wr=0,lift=LIFT_REST,px=0.6,py=-0.9,pp=Math.atan2(-1.9-py,-2.3-px),ph=0,wi=0,pause=0,st='WATCH',A=null,Fp=null,tC=0,tA=0;
    for(let i=0;i<34/DT;i++){const t=i*DT;let fall=0;
      if(t>=3&&t<T_FALL&&wi<WP.length){if(pause>0)pause-=DT;else{const[gx,gy]=WP[wi],dx=gx-px,dy=gy-py,dd=Math.hypot(dx,dy),step=0.6*DT;pp=Math.atan2(dy,dx);
        if(dd<=step){px=gx;py=gy;wi++;pause=0.6;}else{px+=dx/dd*step;py+=dy/dd*step;ph+=step*6.2;}}}
      if(t>=T_FALL)fall=Math.min(1,(t-T_FALL)/0.9);
      const ux=Math.cos(pp),uy=Math.sin(pp),cx=px+0.9*ux*fall,cy=py+0.9*uy*fall,dP=Math.hypot(cx-rx,cy-ry),bP=wrapA(Math.atan2(cy-ry,cx-rx)-rp);
      let v=0,w=0,cmd='';const lying=t>=T_FALL?cl((t-(T_FALL+0.5))/1.0,0,1):0;
      if(st==='WATCH'&&t>=3)st='FOLLOW';
      if(st==='FOLLOW'&&t>=T_FALL)st='FALL?';
      if(st==='FALL?'&&lying>=0.6){st='FALL';tC=t;}
      if(st==='FALL'&&t-tC>0.8){st='GO';let nx=-uy,ny=ux;if((rx-cx)*nx+(ry-cy)*ny<0){nx=-nx;ny=-ny;}A=[cx+0.85*nx,cy+0.85*ny];Fp=[cx+0.35*ux,cy+0.35*uy];}
      if(st==='WATCH'||st==='FOLLOW'){w=cl(1.8*bP,-WMAX,WMAX);if(st==='FOLLOW'&&Math.abs(dP-KEEP)>DB)v=cl(0.9*(dP-KEEP),-0.15,VMAX)*Math.max(0,Math.cos(bP))**2;
        cmd='move(vx='+v.toFixed(2)+', vyaw='+w.toFixed(2)+')';lift+=cl(LIFT_REST-lift,-LIFT_SPD*DT,LIFT_SPD*DT);}
      else if(st==='FALL?')cmd='move(vx=0.00, vyaw=0.00)\n<b># lying in '+Math.round(lying*100)+'% of the last second</b>';
      else if(st==='FALL')cmd='move(vx=0.00, vyaw=0.00)\n<b>alert(caregiver, snapshot=True)</b>';
      else if(st==='GO'){const dA=Math.hypot(A[0]-rx,A[1]-ry),bA=wrapA(Math.atan2(A[1]-ry,A[0]-rx)-rp),bF=wrapA(Math.atan2(Fp[1]-ry,Fp[0]-rx)-rp);
        if(dA>0.06){w=cl(2*bA,-WMAX,WMAX);v=cl(0.9*dA,0,VMAX)*Math.max(0,Math.cos(bA))**2;}else{w=cl(2*bF,-WMAX,WMAX);if(Math.abs(bF)<0.04&&lift<=LIFT_LOW+0.005){st='CHECK IN';tA=t;w=0;}}
        lift+=cl(LIFT_LOW-lift,-LIFT_SPD*DT,LIFT_SPD*DT);cmd='move(vx='+v.toFixed(2)+', vyaw='+w.toFixed(2)+')\nlift('+LIFT_LOW.toFixed(2)+')   # now '+lift.toFixed(2)+' m';}
      else cmd='move(vx=0.00, vyaw=0.00)\n<b>say("'+SAY+'")</b>';
      if(st==='CHECK IN'&&t-tA>7)break;
      rp=wrapA(rp+w*DT);rx+=v*Math.cos(rp)*DT;ry+=v*Math.sin(rp)*DT;wl+=(v-w*HALF_TRACK)/WHEEL_R*DT;wr+=(v+w*HALF_TRACK)/WHEEL_R*DT;
      const rec={rx,ry,rp,wl,wr,lift,px,py,pp,ph,fall,st,cmd,d:dP,v,tx:A?A[0]:NaN,ty:A?A[1]:NaN};for(const k in rec)F[k].push(rec[k]);}
    F.N=F.rx.length;return F;})();
  const STG={'WATCH':0,'FOLLOW':1,'FALL?':2,'FALL':2,'GO':3,'CHECK IN':4},starts=[0,1,2,3,4].map(s=>F.st.findIndex(x=>STG[x]===s));
  const ui={st:$('#nrSt'),d:$('#nrD'),v:$('#nrV'),l:$('#nrL'),al:$('#nrAl'),cmd:$('#nrCmd'),bb:$('#nrBb'),tm:$('#nrTm'),sc:$('#nrScrub'),play:$('#nrPlay'),spd:$('#nrSpd')};
  const steps=[...document.querySelectorAll('#nrSteps button')];ui.sc.max=F.N-1;
  let fr=0,lastSt='',ready=false,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,speed=1,acc=0,hold=0;
  const tgt=new THREE.Vector3(),hp=new THREE.Vector3();
  function apply(i){
    holder.position.copy(P(F.rx[i],F.ry[i]));holder.rotation.y=F.rp[i];setJ('left_wheel_joint',F.wl[i]);setJ('right_wheel_joint',F.wr[i]);setJ('lift_extension_joint',F.lift[i]);setJ('lift_middle_joint',F.lift[i]*0.5);
    person.g.position.copy(P(F.px[i],F.py[i]));person.g.rotation.y=F.pp[i];
    const f=F.fall[i],e=f*f*(3-2*f),sw=Math.sin(F.ph[i])*(1-f);person.body.rotation.z=-e*Math.PI/2;person.body.position.y=0.14*e;
    person.legs[0].rotation.z=0.45*sw;person.legs[1].rotation.z=-0.45*sw;person.arms[0].rotation.z=-0.35*sw;person.arms[1].rotation.z=0.35*sw;person.arms[0].rotation.x=0.55*e;person.arms[1].rotation.x=-0.55*e;
    const st=F.st[i];ring.position.copy(P(F.px[i],F.py[i]));ring.position.y=0.006;ring.visible=st==='WATCH'||st==='FOLLOW';
    target.visible=st==='GO';if(target.visible){target.position.copy(P(F.tx[i],F.ty[i]));target.position.y=0.007;}
    if(st!==lastSt){ui.st.textContent=st==='FALL?'?'POSSIBLE FALL':st==='FALL'?'FALL CONFIRMED':st==='GO'?'GOING TO PERSON':st;ui.st.classList.toggle('al',STG[st]>=2);
      steps.forEach((b,k)=>{b.classList.toggle('on',k===STG[st]);b.classList.toggle('al',k===STG[st]&&k>=2);});lastSt=st;}
    ui.d.textContent=F.d[i].toFixed(2)+' m';ui.v.textContent=Math.abs(F.v[i]).toFixed(2)+' m/s';ui.l.textContent=F.lift[i].toFixed(2)+' m';
    ui.al.hidden=STG[st]<2||st==='FALL?';ui.bb.hidden=st!=='CHECK IN';ui.cmd.innerHTML=F.cmd[i].replace(/\n/g,'<br>');ui.tm.textContent=(i*DT).toFixed(1)+' s';if(+ui.sc.value!==i)ui.sc.value=i;
  }
  const cam=v.camera,ctl=v.controls;
  const camAt=r=>{const d=cam.position.clone().sub(ctl.target).normalize();cam.position.copy(ctl.target).addScaledVector(d,r);};
  ctl.target.set(0,0.7,0);cam.position.set(6.5*Math.cos(0.42)*Math.sin(0.62),0.7+6.5*Math.sin(0.42),6.5*Math.cos(0.42)*Math.cos(0.62));
  ctl.minPolarAngle=0.3;ctl.maxPolarAngle=1.42;
  v.onResize=(w,h)=>camAt(w/h<1.1?8.4:6.5);
  const setPlay=p=>{playing=p;ui.play.textContent=p?'Pause':'Play';ui.play.setAttribute('aria-pressed',p);};setPlay(playing);
  ui.play.onclick=()=>setPlay(!playing);$('#nrRe').onclick=()=>{fr=0;hold=0;apply(0);setPlay(true);};
  ui.spd.onclick=()=>{speed=speed===1?2:1;ui.spd.setAttribute('aria-pressed',speed===2);};
  ui.sc.oninput=()=>{fr=+ui.sc.value;hold=0;apply(fr);};
  steps.forEach((b,k)=>b.onclick=()=>{if(starts[k]>=0){fr=starts[k];hold=0;apply(fr);}});
  v.update=dt=>{
    pcUpdate(dt);
    if(!ready)return;
    if(playing){if(fr>=F.N-1){hold+=dt;if(hold>2.5){fr=0;hold=0;}}else{acc+=dt*speed/DT;const n=Math.floor(acc);acc-=n;fr=Math.min(F.N-1,fr+n);}apply(fr);}
    tgt.copy(P((F.rx[fr]+F.px[fr])/2,(F.ry[fr]+F.py[fr])/2));tgt.y=0.7;const dlt=tgt.sub(ctl.target).multiplyScalar(0.05);ctl.target.add(dlt);cam.position.add(dlt);
    if(host.clientWidth/host.clientHeight<1.1){const sep=Math.hypot(F.rx[fr]-F.px[fr],F.ry[fr]-F.py[fr]),want=cl(3.8+sep*2.1,5,11),cur=cam.position.distanceTo(ctl.target);camAt(cur+(want-cur)*0.05);}
    if(!ui.bb.hidden&&links.head_link){links.head_link.getWorldPosition(hp);hp.y+=0.18;hp.project(cam);const w=host.clientWidth,h=host.clientHeight;
      ui.bb.style.left=cl((hp.x+1)/2*w,120,w-120)+'px';ui.bb.style.top=Math.max(60,(1-hp.y)/2*h)+'px';}
  };
  let started=false;
  v.onVisible=vis=>{if(!vis||started)return;started=true;prog();
    loadRobot().then(()=>{load.hidden=true;apply(0);ready=true;}).catch(e=>{started=false;load.textContent='The robot model did not load ('+e.message+'). Reload the page to try again.';});};
  v.fit();
}

/* ---------- Nori A3 + add-on Jetson: step-by-step install in 3D ---------- */
function initNoriJetson(){
  const host=$('#njCv');if(!host)return;
  const B='https://cdn.jsdelivr.net/gh/ZaidKamil1574/zrmap-assets@265b51e36e9e113624532dce5dde8dc39e744267/grace-media/nori/';
  const v=makeView(host,{env:true,fov:30});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  const dark=isDark(),cvs=v.renderer.domElement;cvs.style.cursor='grab';
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,0.95));
  const key=new THREE.DirectionalLight(0xffffff,1.6);key.position.set(-2.2,5,3.2);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-1.4,right:1.4,top:1.6,bottom:-1.2,near:0.5,far:12});key.shadow.bias=-0.0004;sc.add(key);
  const floor=new THREE.Mesh(new THREE.CircleGeometry(1.7,72),M(dark?0x1a2329:0xe4ebe8,{roughness:.9}));floor.rotation.x=-PI/2;floor.receiveShadow=true;sc.add(floor);
  /* robot: URDF is z-up with +x forward. Turned so its back faces the viewer. */
  const holder=grp(sc);holder.rotation.y=PI/2;const zUp=grp(holder);zUp.rotation.x=-PI/2;
  const kit=grp(holder);/* kit frame: x forward (rear is -x), y up, z to the robot's right */
  const joints={},links={},nums=s=>(s||'0 0 0').trim().split(/\s+/).map(Number);
  const setO=(o,el)=>{if(!el)return;const p=nums(el.getAttribute('xyz')),r=nums(el.getAttribute('rpy'));o.position.set(p[0],p[1],p[2]);o.rotation.set(r[0],r[1],r[2],'ZYX');};
  const setJ=(n,x)=>{const j=joints[n];if(!j)return;if(j.type==='prismatic')j.m.position.copy(j.ax).multiplyScalar(x);else j.m.quaternion.setFromAxisAngle(j.ax,x);};
  const geoOf=e=>{const by=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;const q=new Uint16Array(by(e.pos)),ix=e.i32?new Uint32Array(by(e.idx)):new Uint16Array(by(e.idx)),pos=new Float32Array(q.length);
    for(let i=0;i<q.length;i++){const k=i%3;pos[i]=e.min[k]+q[i]*e.scale[k];}let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setIndex(new THREE.BufferAttribute(ix,1));g=g.toNonIndexed();g.computeVertexNormals();return g;};
  async function loadRobot(){
    const [pack,xml]=await Promise.all([fetch(B+'nori_meshes.json').then(r=>{if(!r.ok)throw new Error(r.status);return r.json();}),fetch(B+'nori.xml').then(r=>{if(!r.ok)throw new Error(r.status);return r.text();})]);
    const root=new DOMParser().parseFromString(xml,'application/xml').documentElement,col={};
    for(const m of root.children)if(m.tagName==='material'){const c=m.querySelector('color');if(c)col[m.getAttribute('name')]=nums(c.getAttribute('rgba'));}
    for(const L of root.children){if(L.tagName!=='link')continue;const g=new THREE.Group();links[L.getAttribute('name')]=g;
      for(const vi of L.children){if(vi.tagName!=='visual')continue;const geo=vi.querySelector('geometry > *'),me=vi.querySelector('material');if(!geo)continue;
        const c=(me&&col[me.getAttribute('name')])||[0.6,0.6,0.6,1],mat=new THREE.MeshStandardMaterial({color:new THREE.Color().setRGB(c[0],c[1],c[2],THREE.SRGBColorSpace),roughness:c[0]<0.25?0.7:0.45,metalness:me&&/metal/.test(me.getAttribute('name'))?0.6:0});
        const h=new THREE.Group();setO(h,vi.querySelector('origin'));g.add(h);
        const put=gg=>{const o=new THREE.Mesh(gg,mat);o.castShadow=o.receiveShadow=true;h.add(o);return o;};
        if(geo.tagName==='mesh'){const e=pack[geo.getAttribute('filename')],s=nums(geo.getAttribute('scale')||'1 1 1');if(e)put(geoOf(e)).scale.set(s[0],s[1],s[2]);}
        else if(geo.tagName==='box'){const s=nums(geo.getAttribute('size'));put(new THREE.BoxGeometry(s[0],s[1],s[2]));}
        else if(geo.tagName==='cylinder'){put(new THREE.CylinderGeometry(+geo.getAttribute('radius'),+geo.getAttribute('radius'),+geo.getAttribute('length'),24)).rotation.x=PI/2;}
        else if(geo.tagName==='sphere')put(new THREE.SphereGeometry(+geo.getAttribute('radius'),20,14));}}
    const kids=new Set();
    for(const J of root.children){if(J.tagName!=='joint')continue;const pa=J.querySelector('parent').getAttribute('link'),ch=J.querySelector('child').getAttribute('link'),f=new THREE.Group(),m=new THREE.Group();
      setO(f,J.querySelector('origin'));f.add(m);m.add(links[ch]);links[pa].add(f);kids.add(ch);const ax=J.querySelector('axis');
      joints[J.getAttribute('name')]={type:J.getAttribute('type'),m,ax:new THREE.Vector3(...nums(ax?ax.getAttribute('xyz'):'1 0 0')).normalize()};}
    zUp.add(links[Object.keys(links).find(n=>!kids.has(n))]);
    for(const[k,x]of Object.entries({left_shoulder_roll_joint:1.45,right_shoulder_roll_joint:-1.45,left_elbow_pitch_joint:0.35,right_elbow_pitch_joint:0.35,lift_extension_joint:0.3,lift_middle_joint:0.15}))setJ(k,x);
    const fc=links.front_camera_mount_frame;if(fc){const t=tag('Cameras: frames go to the Pi','lbl njl');t.position.set(0.05,0,0.12);fc.add(t);items.push({step:5,lab:t,p:0});}
  }
  /* the add-on parts, in metres, sitting on the rear deck (deck top 0.201 m) */
  const DECK=0.201,items=[];
  const L=(txt,x,y,z,step,par=kit)=>{const t=tag(txt,'lbl njl');t.position.set(x,y,z);par.add(t);return t;};
  /* 1. plate + standoffs */
  const plateG=grp(kit,-0.255,DECK,0);
  {const pm=M(dark?0x55616a:0x9aa4ab,{metalness:.6,roughness:.35});box(0.16,0.004,0.22,pm,plateG,0,0.014,0,0.004);
   for(const[x,z]of[[-0.07,-0.1],[0.07,-0.1],[-0.07,0.1],[0.07,0.1]]){cyl(0.005,0.005,0.012,M(0xc9ced2,{metalness:.8,roughness:.3}),plateG,x,0.006,z,12);cyl(0.006,0.006,0.003,M(0x8a949c,{metalness:.8,roughness:.3}),plateG,x,0.0175,z,6);}}
  items.push({step:1,g:plateG,y0:DECK,p:0,lab:L('Mounting plate, 4 standoffs',-0.3,DECK+0.09,0.17,1)});
  /* 2. Jetson Orin Nano developer kit (about 100 x 79 mm) */
  const jet=grp(kit,-0.255,DECK+0.016,0.005);let led;
  {const g=jet;box(0.079,0.0035,0.1,M(0x1b2a33,{roughness:.6}),g,0,0.006,0,0.002);
   for(const[x,z]of[[-0.034,-0.045],[0.034,-0.045],[-0.034,0.045],[0.034,0.045]])cyl(0.0025,0.0025,0.005,M(0xc9ced2,{metalness:.8}),g,x,0.002,z,8);
   box(0.046,0.004,0.07,M(0x101418,{roughness:.5}),g,0.008,0.0095,-0.004,0.002);
   const al=M(0xb8bec4,{metalness:.75,roughness:.3});box(0.05,0.006,0.07,al,g,0.008,0.0145,-0.004);
   for(let i=0;i<10;i++)box(0.05,0.013,0.0024,al,g,0.008,0.024,-0.036+i*0.0072);
   const fan=cyl(0.021,0.021,0.007,M(0x15191d,{roughness:.6}),g,0.008,0.0345,-0.004,32);cyl(0.008,0.008,0.009,M(0x2a3238),g,0.008,0.0345,-0.004,20);
   const pt=M(0xd5dadf,{metalness:.8,roughness:.3});
   box(0.016,0.013,0.016,pt,g,-0.033,0.0145,-0.034);           /* Ethernet */
   box(0.014,0.015,0.013,pt,g,-0.033,0.0155,-0.016);box(0.014,0.015,0.013,pt,g,-0.033,0.0155,0.0);  /* USB */
   box(0.009,0.008,0.016,M(0x2a3238),g,-0.035,0.0115,0.018);   /* DisplayPort */
   const dc=cyl(0.0048,0.0048,0.012,M(0x15191d),g,-0.034,0.0125,0.038,16);dc.rotation.z=PI/2;
   led=sph(0.0022,new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:0}),g,-0.036,0.0095,0.03);}
  items.push({step:2,g:jet,y0:DECK+0.016,p:0,lab:L('Jetson Orin Nano: YOLO runs here',-0.26,DECK+0.13,-0.05,2)});
  /* 3. power: battery tap -> DC-DC converter -> Jetson DC jack */
  const conv=grp(kit,-0.205,DECK+0.018,0.085);
  {box(0.036,0.004,0.028,M(0x2f63a8,{roughness:.5}),conv,0,0.002,0);box(0.014,0.01,0.012,M(0x15191d),conv,0.004,0.009,0);cyl(0.004,0.004,0.008,M(0xd5dadf,{metalness:.8}),conv,-0.01,0.008,0.008,12);
   box(0.012,0.006,0.008,M(0x2b9a5a),conv,-0.013,0.006,-0.009);box(0.012,0.006,0.008,M(0x2b9a5a),conv,0.013,0.006,-0.009);}
  const tap=grp(kit,-0.343,0.15,0.06);box(0.012,0.02,0.03,M(0xe8c547,{roughness:.5}),tap,0,0,0,0.002);
  const tube=(pts,r,col)=>{const c=new THREE.CatmullRomCurve3(pts.map(p=>new V3(...p)));const g=new THREE.TubeGeometry(c,120,r,10,false);const m=new THREE.Mesh(g,M(col,{roughness:.55}));m.castShadow=true;kit.add(m);g.setDrawRange(0,0);return{m,g,c,n:g.index.count};};
  const pw=[[-0.35,0.15,0.06],[-0.37,0.17,0.075],[-0.36,0.205,0.085],[-0.33,0.225,0.09],[-0.27,0.226,0.09],[-0.223,0.224,0.085]];
  const pr=tube(pw,0.0026,0xd23f27),pb=tube(pw.map(([x,y,z])=>[x,y,z+0.006]),0.0026,0x22282e);
  const pj=tube([[-0.188,0.224,0.085],[-0.17,0.235,0.07],[-0.2,0.245,0.05],[-0.29,0.24,0.045],[-0.302,0.231,0.043]],0.0028,0x22282e);
  items.push({step:3,g:conv,y0:DECK+0.018,p:0,cables:[pr,pb,pj],tapG:tap,lab:L('DC-DC converter to 19 V',-0.17,DECK+0.075,0.16,3)});
  items.push({step:3,lab:L('Battery power tap (ask Nori)',-0.42,0.2,0.16,3),p:0});
  /* 4. Ethernet: Jetson port -> robot computer (Raspberry Pi 5) inside the base */
  const eport=grp(kit,-0.163,0.262,-0.03);box(0.006,0.016,0.018,M(0xd5dadf,{metalness:.7,roughness:.3}),eport,0,0,0);
  const eth=tube([[-0.298,0.229,-0.034],[-0.32,0.245,-0.05],[-0.315,0.29,-0.065],[-0.24,0.31,-0.06],[-0.185,0.28,-0.04],[-0.167,0.262,-0.03]],0.0032,0x3b7fc4);
  items.push({step:4,cables:[eth],g:eport,y0:0.262,p:0,lab:L('Ethernet to the robot computer, a Raspberry Pi 5',-0.2,0.38,-0.12,4)});
  /* 5. software: frames in, commands out */
  const pk=[];for(let i=0;i<10;i++){const c=i%2?AMBER:GREEN;const m=sph(0.0055,new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:2}),kit,0,0,0);m.visible=false;pk.push({m,u:i/10,dir:i%2?1:-1});}
  items.push({step:5,p:0,lab:L('Green: camera frames in · Amber: move and stop out, via nori-sdk',-0.33,0.43,0.02,5)});
  /* steps, camera and UI */
  const ui={steps:[...document.querySelectorAll('#njSteps button')],now:$('#njNow'),play:$('#njPlay'),reset:$('#njReset'),load:$('#njLoad')};
  const NOW=['Step 0 of 5: the A3 as it ships','Step 1 of 5: mounting plate','Step 2 of 5: Jetson on the plate','Step 3 of 5: power','Step 4 of 5: Ethernet to the Pi','Step 5 of 5: software running'];
  const VIEW=[{t:[0,0.6,0],d:2.7,az:0.75,el:0.3},{t:[0,0.23,0.24],d:1.0,az:0.55,el:0.55},{t:[0,0.24,0.25],d:0.95,az:0.5,el:0.5},{t:[-0.02,0.2,0.27],d:1.05,az:0.85,el:0.38},{t:[0.02,0.27,0.22],d:1.15,az:0.25,el:0.36},{t:[0,0.62,0.05],d:2.3,az:0.6,el:0.28}];
  let S=0,playing=false,pt=0,tw=null;const ctl=v.controls,cam=v.camera;
  ctl.enablePan=true;ctl.screenSpacePanning=true;ctl.minPolarAngle=0.15;ctl.maxPolarAngle=1.5;
  const camFor=(w)=>{const a=host.clientWidth/Math.max(1,host.clientHeight),k=a<1?1.7:1;return{t:new V3(...w.t),p:new V3(...w.t).add(new V3(Math.sin(w.az)*Math.cos(w.el),Math.sin(w.el),Math.cos(w.az)*Math.cos(w.el)).multiplyScalar(w.d*k))};};
  const go=(instant)=>{const g=camFor(VIEW[S]);if(instant||reduce){ctl.target.copy(g.t);cam.position.copy(g.p);ctl.update();tw=null;return;}tw={t0:ctl.target.clone(),p0:cam.position.clone(),t1:g.t,p1:g.p,u:0};};
  const setStep=(s,instant)=>{S=clamp(s,0,5);ui.now.textContent=NOW[S];ui.steps.forEach((b,k)=>b.classList.toggle('on',k+1===S));go(instant);};
  const setPlay=p=>{playing=p;pt=0;ui.play.setAttribute('aria-pressed',p);ui.play.textContent=p?'Pause':'Play the install';};
  ui.steps.forEach(b=>b.addEventListener('click',()=>{setPlay(false);setStep(+b.dataset.s);}));
  ui.play.addEventListener('click',()=>{if(playing){setPlay(false);return;}if(S>=5)setStep(0,true);setPlay(true);});
  ui.reset.addEventListener('click',()=>{setPlay(false);setStep(0);});
  const zoom=f=>{tw=null;const d=cam.position.clone().sub(ctl.target);const L2=clamp(d.length()*f,0.35,4.5);cam.position.copy(ctl.target).addScaledVector(d.normalize(),L2);};
  $('#njIn').addEventListener('click',()=>zoom(0.8));$('#njOut').addEventListener('click',()=>zoom(1.25));
  cvs.addEventListener('pointerdown',()=>{tw=null;});
  v.onResize=()=>{if(!tw)go(true);};
  setStep(0,true);
  for(const it of items)if(it.lab)it.lab.visible=false;
  v.update=(dt,t)=>{
    if(playing){pt+=dt;if(pt>(S===0?0.8:2.8)){pt=0;if(S<5)setStep(S+1);else setPlay(false);}}
    if(tw){tw.u=Math.min(1,tw.u+dt/0.9);const e=ease(tw.u);ctl.target.lerpVectors(tw.t0,tw.t1,e);cam.position.lerpVectors(tw.p0,tw.p1,e);if(tw.u>=1)tw=null;}
    for(const it of items){const want=S>=it.step?1:0;it.p=reduce?want:clamp(it.p+(want?dt/1.1:-dt/0.4),0,1);const e=ease(it.p);
      if(it.g){it.g.visible=it.p>0.001;it.g.position.y=it.y0+(1-e)*0.22;}
      if(it.tapG)it.tapG.visible=it.p>0.001;
      if(it.cables){const c=it.step===3?clamp((it.p-0.45)/0.55,0,1):it.p;for(const cb of it.cables)cb.g.setDrawRange(0,Math.floor(cb.n*c/30)*30);}
      if(it.lab)it.lab.visible=it.p>0.95&&it.step===S;}
    led.material.emissiveIntensity=S>=3?1.6+0.8*Math.sin(t*4):0;
    const on=S>=5;for(const q of pk){q.m.visible=on;if(!on)continue;q.u=(q.u+dt*0.35)%1;const u=q.dir>0?q.u:1-q.u;q.m.position.copy(eth.c.getPointAt(u));}
  };
  let started=false;
  v.onVisible=vis=>{if(!vis||started)return;started=true;
    loadRobot().then(()=>{ui.load.hidden=true;for(const it of items)if(it.lab&&it.step>S)it.lab.visible=false;}).catch(e=>{started=false;ui.load.textContent='The robot model did not load ('+e.message+'). Reload the page to try again.';});};
  v.fit();
}

/* ---------- what I built for Nori: the driver architecture in 3D ---------- */
const NXS=[
 {key:'main',file:'fall-follow → Nori A3',title:'What I built for the Nori A3',text:'I used the same vision program that spots a fall and follows the person. To run it on a Nori A3, I wrote a driver, tested it on Nori\'s mock robot, and added a simulated camera. Tap a block to see each part.',chips:['1 driver','40 / 40 tests','no real robot used'],
  plain:'video → pose model → fall + follow     my fall-follow program\n                         ↓\n           nori_link.py driver         new: what I wrote\n                         ↓\n           nori-sdk 1.1.0              Nori\'s code\n                         ↓\n           mock A3                     Nori\'s stand-in robot\n\n33 driver tests + 7 simulated-camera tests: all passed'},
 {key:'video',file:'fall video · 19 s',title:'1. A recorded video stands in for the camera',text:'The mock robot has no camera, so a phone video of a fall is played into the program frame by frame, the same way a live camera would be.',chips:['813 frames','19 s','no robot camera'],
  plain:'fall video, played frame by frame\n\nfall confirmed   5.97 s, about 1.4 m away\nback up          17.0 s'},
 {key:'pose',file:'YOLO pose + ByteTrack',title:'2. Find the person and their skeleton',text:'A YOLO pose model finds each person and 17 body points. ByteTrack keeps the same ID on the same person from frame to frame.',chips:['17 body points','ByteTrack IDs','YOLO pose'],
  plain:'each frame →\n  people found        YOLO pose model\n  17 body points      for each person\n  same ID over time   ByteTrack'},
 {key:'decide',file:'fall-follow program',title:'3. Decide: follow, or respond to a fall',text:'A state machine turns the skeleton into a decision. The detection and decision code did not change for Nori. Only a --robot nori option was added.',chips:['fall at 5.97 s','back up at 17.0 s','dry run by default'],
  plain:'standing  → turn toward them, step closer only\n            when they are within 20° of straight ahead\nfallen    → confirm, go to about 1.0 m, stay\nback up   → follow again\n\nnothing moves unless --armed is given'},
 {key:'driver',file:'nori_link.py · sketch',title:'4. The Nori A3 driver: the program\'s words into Nori\'s',text:'A driver is a translator. My program says move, stop or close. nori_link.py turns them into Nori jog commands and adds the safety rules. Below is a simplified sketch of the idea, not the full file.',chips:['read · move · stop · close','E-STOP','unarmed: sends nothing','older than 0.5 s: stop'],
  code:'# nori_link.py, simplified sketch (not the full file)\ndef move(self, forward, turn):\n    """Speeds in m/s and rad/s, from the fall-follow program."""\n    if not self.armed:\n        return                      # dry run: nothing is sent\n    jog = (JogBuilder(self.descriptor)\n           .base(linear=forward / FULL_SPEED,   # scaled to -1..1\n                 angular=turn / FULL_TURN)      # + turns left\n           .build())\n    self.robot.set_jog(jog)         # the SDK resends it every 50 ms\n    self.sent_at = time.monotonic() # older than 0.5 s becomes a stop'},
 {key:'sdk',file:'nori-sdk 1.1.0 (Nori\'s code)',title:'5. Nori\'s SDK sends it, 20 times a second',text:'Nori\'s own Python SDK packs each command into a protocol frame and resends the latest one every 50 ms, so the robot\'s safety watchdog stays fed. I did not change the SDK. These calls run as written against the mock.',chips:['pip install nori-sdk','20 Hz resend','worst gap 59 ms'],
  code:'from nori_sdk.motion import JogBuilder\nfrom nori_sdk.mock import mock_session, MockRobot, A3_DESCRIPTOR\n\nasync with mock_session(MockRobot(descriptor=A3_DESCRIPTOR)) as robot:\n    info = await robot.wait_ready()\n    jog = JogBuilder(info.descriptor).base(linear=0.0, angular=0.3).build()\n    robot.set_jog(jog)        # {\'base\': {\'linear\': 0.0, \'angular\': 0.3}}\n    await robot.stop_jog()    # one explicit zero frame\n    robot.estop()             # latched until reset_latch()'},
 {key:'mock',file:'nori_sdk/mock/robot.py (Nori\'s code)',title:'6. Nori\'s mock robot receives every command',text:'The SDK ships a stand-in robot that speaks the same protocol as an A3. Its watchdog warns after 150 ms without a command and stops the robot after 500 ms. Every move in the replay above is one this mock received. Press Stall the sender to watch it.',chips:['A3_DESCRIPTOR','watchdog 150 / 500 ms','813 frames received'],
  code:'# from Nori\'s SDK: the watchdog limits, in milliseconds\nWATCHDOG_PROFILES = {"lan": (150.0, 500.0), "wan": (300.0, 1000.0)}\n# warn after 150 ms of silence, safe hold (stop) after 500 ms'},
 {key:'tests',file:'pytest',title:'7. 33 automatic checks, all passed',text:'A test is a small program that runs the driver against the mock robot and checks one thing. All 33 driver tests passed, twice in a row. 7 more tests cover the simulated camera.',chips:['33 / 33 driver','7 / 7 simulated camera','protocol JSON Schema'],
  plain:'What the 33 driver tests check\n  ✓ every frame matches Nori\'s protocol JSON Schema\n  ✓ resends always arrive inside 150 ms\n  ✓ stop and E-STOP reach the mock\n  ✓ the robot stops on close, on a crash and on Ctrl-C\n\nWhat the 7 simulated-camera tests cover\n  ✓ sim_camera.py, which moves each person to where\n    the robot\'s camera would see them\n\n40 passed'},
 {key:'sim',file:'sim_camera.py',title:'8. A simulated camera closes the loop',text:'A video cannot turn with the robot, so the person stayed off to the side and the robot kept turning: 758°. sim_camera.py works out where the robot faces from the commands the mock received and moves the person in each frame to match. The turn then settles in about 1.3 s.',chips:['--sim-camera','−758° → −53°','settles in 1.3 s'],
  code:'# the idea behind sim_camera.py, simplified\nheading += turn * dt                  # from the commands the mock received\nbearing = person_bearing - heading    # where the person now appears\nx_pixel = center + focal * tan(bearing)\n# outside the 120° view: the person is dropped'},
 {key:'real',file:'not tested yet',title:'9. Next: the real A3',text:'The same driver would connect to a real A3 through the same SDK, over WebRTC, with Nori\'s cloud signaling to set up the session. I have not connected to a real robot.',chips:['WebRTC','cloud signaling','needs hardware'],
  plain:'Same driver, different session\n  mock:  mock_session(MockRobot(descriptor=A3_DESCRIPTOR))\n  real:  a WebRTC session set up through Nori\'s cloud\n\nNeeds measuring on the robot\n  speed at full rate, acceleration,\n  camera height and angle'}
];
function initNoriArch(){
  const host=$('#nxCv');if(!host)return;
  const v=makeView(host,{env:true,fov:30});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  const dark=isDark();
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,1.0));
  const key=new THREE.DirectionalLight(0xffffff,1.5);key.position.set(3,9,7);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8});sc.add(key);
  const CX=-0.95,CZ=1.15;
  box(10.6,0.08,7.2,M(dark?0x1a2329:0xe4ebe8,{roughness:.9}),sc,CX,-0.04,CZ,0.03);
  const POS={video:[-3,-1.3],pose:[0,-1.3],decide:[3,-1.3],driver:[3,1.3],sdk:[0,1.3],mock:[-3,1.3],tests:[1.6,3.5],sim:[-5.0,0],real:[-3.2,3.7]};
  const NAMES={video:'Video in',pose:'Find the person',decide:'Decide',driver:'Nori A3 driver',sdk:'Nori SDK',mock:'Nori mock robot',tests:'33 tests',sim:'Simulated camera',real:'Real A3 (next)'};
  const ORDER=['video','pose','decide','driver','sdk','mock','tests','sim','real'];
  const plM=M(dark?0x26323b:0xffffff,{roughness:.45}),ghM=new THREE.MeshStandardMaterial({color:dark?0x26323b:0xffffff,roughness:.5,transparent:true,opacity:.4});
  const metal=M(0x8a949c,{metalness:.7,roughness:.35}),actM=new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:1.2});
  const st={};let sel='main';
  ORDER.forEach((k,i)=>{const[x,z]=POS[k],gh=k==='real';const g=grp(sc,x,0,z);cyl(0.5,0.54,0.1,gh?ghM:plM,g,0,0.05,0,40);
    const hl=new THREE.Mesh(new THREE.TorusGeometry(0.54,0.02,8,60),actM);hl.rotation.x=PI/2;hl.position.y=0.1;hl.visible=false;g.add(hl);
    const lab=tag(`<i>${i+1}</i><b>${NAMES[k]}</b>`,'lbl st'+(gh?' gh':''));lab.element.tabIndex=0;lab.element.setAttribute('role','button');lab.element.setAttribute('aria-label','Show details for '+NAMES[k]);lab.position.set(0,(k==='mock'||k==='real')?1.55:1.15,0);g.add(lab);
    const go=()=>show(k);lab.element.addEventListener('click',go);lab.element.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go();}});
    st[k]={g,lab,hl};});
  /* 1 video: a screen showing a fallen person with the pose skeleton */
  {const c=document.createElement('canvas');c.width=320;c.height=208;const x=c.getContext('2d');
   x.fillStyle='#1d2730';x.fillRect(0,0,320,208);x.fillStyle='#2c3a44';x.fillRect(0,150,320,58);
   x.strokeStyle='#ff6a4d';x.lineWidth=3;x.strokeRect(62,104,222,64);
   x.strokeStyle='#2fbf8f';x.lineWidth=5;x.lineCap='round';
   const seg=(a,b)=>{x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke();};
   seg([104,138],[188,144]);seg([118,139],[142,118]);seg([142,118],[160,122]);seg([120,140],[132,160]);seg([188,144],[230,132]);seg([230,132],[268,146]);seg([188,146],[228,154]);seg([228,154],[268,156]);
   x.fillStyle='#e8eef1';for(const p of[[104,138],[118,139],[142,118],[188,144],[230,132],[268,146],[228,154],[268,156],[132,160]]){x.beginPath();x.arc(p[0],p[1],4,0,7);x.fill();}
   x.beginPath();x.arc(88,134,13,0,7);x.fill();
   x.fillStyle='#ff6a4d';x.font='bold 22px sans-serif';x.fillText('FALL',16,34);x.fillStyle='#ff3b30';x.beginPath();x.arc(296,24,7,0,7);x.fill();
   const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
   const g=st.video.g;cyl(0.02,0.02,0.32,metal,g,0,0.26,0,12);box(0.96,0.66,0.05,M(0x15191d,{roughness:.5}),g,0,0.72,0,0.03);
   const scr=new THREE.Mesh(new THREE.PlaneGeometry(0.88,0.572),new THREE.MeshBasicMaterial({map:tex}));scr.position.set(0,0.72,0.027);g.add(scr);}
  /* 2 pose model: a small network */
  {const g=st.pose.g,nodeM=new THREE.MeshStandardMaterial({color:0x9fb8ad,emissive:GREEN,emissiveIntensity:0.15,roughness:.4}),cols=[[3,-0.28],[4,0],[3,0.28]],pts=[],lines=[];
   cols.forEach(([n,xx],c)=>{pts[c]=[];for(let k=0;k<n;k++){const y=0.62+(k-(n-1)/2)*0.17;sph(0.05,nodeM,g,xx,y,0);pts[c].push(new V3(xx,y,0));}});
   for(let c=0;c<2;c++)for(const p of pts[c])for(const q of pts[c+1])lines.push(p.x,p.y,p.z,q.x,q.y,q.z);
   const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));g.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:dark?0x6f8a80:0x9fb8ad,transparent:true,opacity:.7})));}
  /* 3 decide: two state lights, FOLLOW and FALL */
  const SM=[GREEN,0xff3b30].map((c,k)=>{const m=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.1,roughness:.4,transparent:true,opacity:.5});box(0.62,0.17,0.08,m,st.decide.g,0,0.8-k*0.22,0,0.04);return m;});
  cyl(0.02,0.02,0.4,metal,st.decide.g,0,0.3,0,12);
  /* 4 driver: a chip */
  let drvLed;
  {const g=st.driver.g;box(0.7,0.15,0.48,M(0x1b2328,{roughness:.5}),g,0,0.22,0,0.03);const pin=M(0xc9ced2,{metalness:.8,roughness:.3});
   for(let i=0;i<5;i++)for(const s of[-1,1])box(0.05,0.03,0.08,pin,g,-0.24+i*0.12,0.16,s*0.27);
   box(0.52,0.012,0.06,new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:.6}),g,0,0.302,0.13);
   drvLed=sph(0.04,new THREE.MeshStandardMaterial({color:AMBER,emissive:AMBER,emissiveIntensity:1.5}),g,0.24,0.31,-0.13);}
  /* 5 sdk: three layers */
  {const g=st.sdk.g;[0,1,2].forEach(k=>box(0.66-k*0.09,0.08,0.5-k*0.07,M(k===2?0x4f8fd0:(dark?0x3a4650:0xdfe5e8),{roughness:.45}),g,0,0.16+k*0.1,0,0.02));}
  /* robot builder for the mock and the real A3 */
  const robot=(par,mat,dk,acc)=>{const r=grp(par);cyl(0.3,0.32,0.13,dk,r,0,0.17,0,32);box(0.1,0.5,0.1,mat,r,0,0.48,0,0.02);box(0.44,0.3,0.26,mat,r,0,0.86,0,0.05);box(0.24,0.17,0.2,mat,r,0,1.12,0,0.05);box(0.17,0.06,0.02,acc,r,0,1.13,0.1,0.01);
    for(const s of[-1,1]){const a=cyl(0.037,0.037,0.4,mat,r,0.27*s,0.8,0.05,12);a.rotation.x=-0.2;}return r;};
  const bot=robot(st.mock.g,M(dark?0xdfe5e8:0xf4f6f7,{roughness:.4}),M(0x22282e,{roughness:.5}),new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:.8}));
  const ringM=new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.85});const wdRing=new THREE.Mesh(new THREE.TorusGeometry(0.46,0.025,8,64),ringM);wdRing.rotation.x=PI/2;wdRing.position.y=0.13;st.mock.g.add(wdRing);
  const gm=new THREE.MeshStandardMaterial({color:dark?0x9aa5a0:0xb8c2c8,transparent:true,opacity:.35,roughness:.5});robot(st.real.g,gm,gm,gm);
  /* 7 tests: 33 driver tiles (green) + 7 simulated-camera tiles (blue) */
  const tiles=[];
  {const g=st.tests.g;cyl(0.05,0.05,0.22,metal,g,0,0.2,0,12);const top=grp(g,0,0.33,0);top.rotation.x=0.5;box(0.98,0.05,0.66,M(dark?0x2b363e:0xf4f7f6,{roughness:.5}),top,0,0,0,0.02);
   for(let i=0;i<40;i++){const c=i%8,r=Math.floor(i/8),m=new THREE.MeshStandardMaterial({color:dark?0x3a4650:0xcfd7dc,emissive:0x000000,roughness:.5});box(0.085,0.02,0.085,m,top,-0.36+c*0.103,0.035,-0.22+r*0.11);tiles.push({m,col:i<33?GREEN:0x4f8fd0});}}
  /* 8 simulated camera */
  {const g=st.sim.g;cyl(0.02,0.02,0.45,metal,g,0,0.32,0,12);const c=grp(g,0,0.62,0);c.rotation.y=PI/2;box(0.32,0.22,0.24,M(0x4f8fd0,{roughness:.4}),c,0,0,0,0.04);const ln=cyl(0.075,0.085,0.1,M(0x15191d),c,0,0,0.16,20);ln.rotation.x=PI/2;}
  /* links between stations */
  const P3=k=>new V3(POS[k][0],0,POS[k][1]);
  const link=(a,b,h=0.32,y0=0.2)=>{const A=P3(a),Bv=P3(b),d=Bv.clone().sub(A).normalize();const p0=A.clone().addScaledVector(d,0.6).setY(y0),p2=Bv.clone().addScaledVector(d,-0.6).setY(y0);const p1=p0.clone().add(p2).multiplyScalar(0.5).setY(y0+h);const c=new THREE.QuadraticBezierCurve3(p0,p1,p2);c.L=c.getLength();return c;};
  const tubeOf=(c,col,op,r=0.018)=>sc.add(new THREE.Mesh(new THREE.TubeGeometry(c,48,r,8,false),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:op,depthWrite:false})));
  const dashG=new THREE.CylinderGeometry(0.016,0.016,1,6);
  const dashes=(c,col,op,n)=>{const m=new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:op,depthWrite:false});for(let i=0;i<n;i++){const s=new THREE.Mesh(dashG,m);orient(s,c.getPointAt(i/n),c.getPointAt((i+0.55)/n));sc.add(s);}};
  const C={vp:link('video','pose'),pd:link('pose','decide'),dd:link('decide','driver'),ds:link('driver','sdk'),sm:link('sdk','mock'),ms:link('mock','sim'),sv:link('sim','video'),td:link('tests','driver',0.25),ts:link('tests','sdk',0.25)};
  {const a=P3('sdk'),b=P3('real'),d=b.clone().sub(a).normalize();const p0=a.clone().addScaledVector(d,0.6).setY(0.2),p2=b.clone().addScaledVector(d,-0.6).setY(0.2),mid=p0.clone().add(p2).multiplyScalar(0.5).setY(0.95);C.sr=new THREE.CatmullRomCurve3([p0,mid,p2]);C.sr.L=C.sr.getLength();
   const cl=grp(sc,mid.x,mid.y+0.08,mid.z);const cm=M(dark?0x9aa5a0:0xffffff,{roughness:.7,transparent:true,opacity:.75});for(const[x,y,r]of[[-0.16,0,0.13],[0,0.06,0.17],[0.17,0,0.12]])sph(r,cm,cl,x,y,0);
   const t=tag('WebRTC · cloud signaling','lbl nxsm');t.position.set(0.9,-0.1,0.2);cl.add(t);}
  tubeOf(C.vp,GREEN,.5);tubeOf(C.pd,GREEN,.5);tubeOf(C.dd,AMBER,.55);tubeOf(C.ds,AMBER,.55);tubeOf(C.sm,AMBER,.55);
  dashes(C.ms,0x4f8fd0,.8,16);dashes(C.sv,0x4f8fd0,.8,16);dashes(C.sr,0x9aa5a0,.7,22);tubeOf(C.td,0x9aa5a0,.35,0.01);tubeOf(C.ts,0x9aa5a0,.35,0.01);
  /* packets */
  const pg=new THREE.SphereGeometry(1,12,8),PM={};
  for(const[k,c]of Object.entries({g:GREEN,a:AMBER,b:0x4f8fd0,r:0xff3b30,w:0xe8eef1,x:0x9aa5a0}))PM[k]=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:k==='x'?0.3:2});
  const live=[],pool=[];
  const send=(path,col,spd,size,onEnd)=>{let m=pool.pop();if(!m){m=new THREE.Mesh(pg,PM[col]);sc.add(m);}m.material=PM[col];m.visible=true;m.scale.setScalar(size);m.position.copy(path[0].getPointAt(0));live.push({m,path,i:0,u:0,spd,onEnd});};
  /* watchdog, E-STOP, stall, tests */
  const ui={stall:$('#nxStall'),stop:$('#nxStop'),test:$('#nxTest'),wd:$('#nxWd')};
  let simT=0,lastFed=0,stalled=false,latched=false,drvStopped=false,pending=false,w=0,bump=0,wdState='',wdTxt=0;
  const fed=()=>{lastFed=simT;bump=1;};
  ui.stall.addEventListener('click',()=>{stalled=!stalled;ui.stall.setAttribute('aria-pressed',stalled);ui.stall.textContent=stalled?'Resume the sender':'Stall the sender';});
  ui.stop.addEventListener('click',()=>{if(pending)return;pending=true;
    if(!latched){drvStopped=true;send([C.ds,C.sm],'r',5,0.075,()=>{latched=true;pending=false;ui.stop.textContent='Reset latch';});}
    else send([C.ds,C.sm],'w',5,0.06,()=>{latched=false;drvStopped=false;pending=false;lastFed=simT;ui.stop.textContent='E-STOP';});});
  let testing=false,ti=0,tt=0,ran=false;
  const runTests=()=>{if(testing)return;testing=true;ti=0;tt=0;ran=true;for(const z of tiles){z.m.color.set(dark?0x3a4650:0xcfd7dc);z.m.emissive.set(0x000000);}st.tests.lab.element.querySelector('b').textContent='33 tests';};
  ui.test.addEventListener('click',runTests);
  v.onVisible=vis=>{if(vis&&!ran&&!reduce)setTimeout(runTests,900);};
  /* camera */
  const tgt=new V3(CX-0.25,0.2,CZ-0.35);v.controls.target.copy(tgt);v.controls.minPolarAngle=0.35;v.controls.maxPolarAngle=1.2;v.controls.minAzimuthAngle=-0.9;v.controls.maxAzimuthAngle=0.9;
  v.onResize=(wd,ht)=>{const a=wd/ht,d=Math.max(11,5.2/(0.268*a));v.camera.position.copy(tgt).add(new V3(0,0.7,0.72).normalize().multiplyScalar(d));v.controls.update();};v.fit();
  /* panel */
  const KEYS=NXS.map(s=>s.key),cF=$('#nxFile'),cT=$('#nxTitle'),cX=$('#nxText'),cC=$('#nxChips'),cCode=$('#nxCode');
  function show(k){sel=k;const s=NXS.find(z=>z.key===k);if(!s)return;cF.textContent=s.file;cT.textContent=s.title;cX.textContent=s.text;cC.innerHTML=s.chips.map(c=>`<span>${c}</span>`).join('');
    if(s.code)cCode.innerHTML=hlPy(s.code);else cCode.textContent=s.plain||'';cCode.parentElement.scrollTop=0;
    for(const z of ORDER){st[z].lab.element.classList.toggle('sel',z===k);st[z].hl.visible=z===k;}}
  $('#nxPrev').addEventListener('click',()=>show(KEYS[(KEYS.indexOf(sel)-1+KEYS.length)%KEYS.length]));
  $('#nxNext').addEventListener('click',()=>show(KEYS[(KEYS.indexOf(sel)+1)%KEYS.length]));
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),cvs=v.renderer.domElement;let dn=null;
  cvs.addEventListener('pointerdown',e=>{dn=[e.clientX,e.clientY];});
  cvs.addEventListener('pointerup',e=>{if(!dn)return;const mv=Math.hypot(e.clientX-dn[0],e.clientY-dn[1]);dn=null;if(mv>6)return;
    const r=cvs.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,v.camera);
    let best=null,bd=1e9;for(const k of ORDER){const h=ray.intersectObject(st[k].g,true)[0];if(h&&h.distance<bd){bd=h.distance;best=k;}}if(best)show(best);});
  show('main');
  /* how I built it: seven steps that light up the parts they touch */
  const STEPS=[
   {k:['mock','real'],c:'No Nori robot here, so the rule was: only Nori\'s mock robot, never a real one.',t:'1. Ground rules first',x:'A project rule file says no Nori robot is connected: use only the SDK\'s mock robot, and never connect to a real robot or to Nori\'s cloud.',ch:['mock only','no real robot','no cloud'],pl:'Allowed:  Nori\'s mock robot\nBlocked:  a real robot, cloud signaling,\n          --armed on hardware'},
   {k:['sdk'],c:'Nori\'s SDK drives the base with two numbers, forward and turn, 20 times a second.',t:'2. Read Nori\'s SDK',x:'nori-sdk 1.1.0 from PyPI. Driving is a jog: forward and turn, each from -1 to 1. If commands stop for 150 ms the robot warns, and at 500 ms it stops.',ch:['nori-sdk 1.1.0','-1 to 1','150 / 500 ms'],key:'sdk'},
   {k:['driver'],c:'The Nori A3 driver turns the program\'s move, stop and close into Nori\'s commands.',t:'3. Write the driver',x:'nori_link.py turns my program\'s move, stop and close into Nori jog commands. Unarmed, it sends nothing. A command older than 0.5 s becomes a stop.',ch:['nori_link.py','unarmed: silent','0.5 s: stop'],key:'driver'},
   {k:['tests','driver','sdk','mock'],c:'33 small automatic checks run the driver against the mock. All passed.',t:'4. 33 automatic tests',x:'Each test runs the driver against the mock robot and checks one thing: the format, the timing, stop and E-STOP, and stopping when the program closes or crashes.',ch:['33 / 33 passed','pytest'],key:'tests',act:'test'},
   {k:['video','pose','decide'],c:'A phone video of a fall stands in for the camera. Same pose model, same fall rules.',t:'5. A video as the camera',x:'The mock has no camera, so a recorded fall goes through the same YOLO pose model and fall rules. Its decisions go to the mock robot.',ch:['813 frames','fall at 5.97 s','up at 17.0 s'],key:'video'},
   {k:['sdk','mock'],c:'First run: a model download froze the sender, and the watchdog stopped the robot. Watch the ring.',t:'6. A bug the mock caught',x:'On the first run, downloading the model held up the resend for 9.8 s, so a real robot would have stopped. Loading the model first fixed it: worst gap 59 ms.',ch:['9.8 s stall','fixed: 59 ms'],key:'mock',act:'stall'},
   {k:['sim','mock','video'],c:'The video cannot turn with the robot. A simulated camera fixes that: the turn settles in 1.3 s.',t:'7. A simulated camera',x:'sim_camera.py moves the person in each frame to where the robot\'s camera would see them after each move. Turning now re-centres the person.',ch:['--sim-camera','-758° to -53°','1.3 s'],key:'sim'}];
  const sBtns=[...document.querySelectorAll('#nxSteps button[data-s]')],sPlay=$('#nxPlay'),cap=$('#nxCap');let sCur=-1,sPlaying=false,sT=0,stallT=0;
  function step(i){sCur=i;const S=STEPS[i];sBtns.forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
    const base=S.key?NXS.find(z=>z.key===S.key):null;cF.textContent=base?base.file:'project rules';cT.textContent=S.t;cX.textContent=S.x;cC.innerHTML=S.ch.map(c=>`<span>${c}</span>`).join('');
    if(base&&base.code)cCode.innerHTML=hlPy(base.code);else cCode.textContent=S.pl||(base&&base.plain)||'';cCode.parentElement.scrollTop=0;
    for(const z of ORDER){const on=S.k.includes(z);st[z].hl.visible=on;st[z].lab.element.classList.toggle('sel',on);}
    cap.textContent=S.c;cap.hidden=false;
    if(S.act==='test')runTests();
    if(S.act==='stall'&&!stalled){ui.stall.click();stallT=2.6;}}
  sBtns.forEach(b=>b.addEventListener('click',()=>{sPlaying=false;sPlay.setAttribute('aria-pressed','false');sPlay.textContent='Play';step(+b.dataset.s);}));
  sPlay.addEventListener('click',()=>{sPlaying=!sPlaying;sT=0;sPlay.setAttribute('aria-pressed',sPlaying);sPlay.textContent=sPlaying?'Pause':'Play';if(sPlaying)step(sCur>=6?0:sCur+1);});
  const showStation=show;show=k=>{cap.hidden=true;sBtns.forEach(b=>b.setAttribute('aria-pressed','false'));showStation(k);};
  /* timers */
  let tG=0,tJ=0,tB=0,tX=0;
  v.update=(dt,t)=>{
    simT+=dt;
    if(stallT>0){stallT-=dt;if(stallT<=0&&stalled)ui.stall.click();}
    if(sPlaying){sT+=dt;if(sT>6){sT=0;if(sCur<6)step(sCur+1);else{sPlaying=false;sPlay.setAttribute('aria-pressed','false');sPlay.textContent='Play';}}}
    if((tG+=dt)>0.32){tG=0;send([C.vp,C.pd],'g',1.7,0.045,()=>send([C.dd],'a',1.7,0.04));}
    if(!stalled&&!drvStopped){tJ+=dt;while(tJ>=0.05){tJ-=0.05;send([C.ds,C.sm],'a',2.4,0.03,()=>{if(!latched)fed();});}}else tJ=0;
    if((tB+=dt)>0.5){tB=0;send([C.ms,C.sv],'b',1.3,0.035);}
    if((tX+=dt)>1.3){tX=0;send([C.sr],'x',1.1,0.035);}
    for(let i=live.length-1;i>=0;i--){const p=live[i];p.u+=dt*p.spd/p.path[p.i].L;
      while(p.u>=1&&p.i<p.path.length){p.u-=1;p.i++;if(p.i<p.path.length)p.u*=p.path[p.i-1].L/p.path[p.i].L;}
      if(p.i>=p.path.length){p.m.visible=false;pool.push(p.m);live.splice(i,1);p.onEnd&&p.onEnd();continue;}
      p.m.position.copy(p.path[p.i].getPointAt(Math.min(1,p.u)));}
    /* watchdog */
    const sil=simT-lastFed,stt=latched?'latch':sil>0.5?'hold':sil>0.15?'warn':'fed';
    const wT=(stt==='fed'||stt==='warn')&&!reduce?0.55:0;w+=(wT-w)*Math.min(1,dt*(wT?3:10));bot.rotation.y+=w*dt;
    ringM.color.set(stt==='fed'?GREEN:stt==='warn'?AMBER:0xff3b30);bump=Math.max(0,bump-dt*8);wdRing.scale.setScalar(1+0.05*bump);
    drvLed.material.emissiveIntensity=(!stalled&&!drvStopped)?(Math.sin(t*126)>0?2.2:0.4):0.15;
    if((wdTxt+=dt)>0.12||stt!==wdState){wdTxt=0;wdState=stt;ui.wd.dataset.s=stt;
      ui.wd.textContent=stt==='latch'?'Mock A3: E-STOP latched, stopped until the latch is reset':stt==='hold'?`Mock A3: safe hold, stopped. No command for ${sil.toFixed(1)} s`:stt==='warn'?`Mock A3: watchdog warning. No command for ${sil.toFixed(2)} s`:`Mock A3: moving. Last command ${sil.toFixed(2)} s ago`;}
    /* decide station lights */
    const fall=(t%12)>6&&(t%12)<10;SM[0].emissiveIntensity=fall?0.1:1.1;SM[0].opacity=fall?0.4:0.95;SM[1].emissiveIntensity=fall?1.3:0.1;SM[1].opacity=fall?0.95:0.4;
    /* tests */
    if(testing){tt+=dt;while(tt>=0.07&&ti<tiles.length){tt-=0.07;const z=tiles[ti];z.m.color.set(z.col);z.m.emissive.set(z.col);z.m.emissiveIntensity=0.5;if(ti<33)send([C.td],'w',3,0.03);ti++;}
      if(ti>=tiles.length){testing=false;st.tests.lab.element.querySelector('b').textContent='33 / 33 passed';}}
  };
}

/* ---------- Nori in the Grace platform: how it fits, use cases, roadmap (3D) ---------- */
const PLAN={
 plat:{n:'How it fits',t:'Grace Core works with any robot',a:'Grace Core is the care software, and it runs once: vision, fall rules, voice and alerts. Any robot plugs in through a small driver, so adding Nori means writing its driver, not rebuilding the care features.',
  l:['Nori A3: a driver on Nori\'s SDK, tested on their mock robot (33 tests).','Unitree Go2 and G1: each has its own driver to the same Grace Core.','Any new robot: write its driver, and it passes the same safety tests.'],g:'Every driver: dry run by default, E-STOP always works.'},
 fall:{n:'Use case 1',t:'Fall response',a:'The camera sees a fall, the caregiver is alerted first, and the A3 goes to the person and checks in.',
  l:['Follows at 1.5 m while the person walks.','Confirms the fall over about a second, then alerts the caregiver with a skeleton image, no face.','Drives to about 1 m, lowers its lift to eye level, and asks if they are okay.'],g:'The alert never depends on the robot.'},
 talk:{n:'Use case 2',t:'Companion and two-way voice',a:'The A3 has a microphone array and a speaker, so it can talk with the person: reminders, check-ins and simple conversation.',
  l:['Microphone, then speech to text (for example Whisper).','A language model decides the reply, with the care plan as context.','Text to speech through the robot\'s speaker.','Anything worrying in the conversation goes to the caregiver.'],g:'To confirm: two-way audio is not in Nori\'s SDK yet. Ask when it lands, and whether speech runs on the robot or in the cloud.'},
 tidy:{n:'Use case 3',t:'Clear trip hazards',a:'YOLO spots a box or other clutter on the floor, and the A3 picks it up and puts it by the wall before someone trips.',
  l:['Detect: YOLO on the Jetson finds the object and checks it is on the floor.','Drive: turn, then go forward, stopping about half a metre away.','Pick and place: arm targets through the SDK, light items only (1.5 kg per arm).'],g:'To confirm: arm targets on the A3, and testing in dry run first, E-STOP in hand.'},
 r0:{n:'Roadmap',t:'From the mock robot to one supervised pilot',a:'About 10 weeks, with a go or no-go gate after each phase. The timing is my estimate and depends on Nori\'s answers.',
  l:['Week 1: prove the software path, no hardware.','Weeks 2 and 3: one A3 in the lab, made safe and measured.','Weeks 4 to 6: the full fall response in lab scenarios.','Weeks 7 to 10: one supervised pilot.'],g:'A go or no-go gate after every phase.'},
 r1:{n:'Phase 1 · Week 1',t:'Prove the software path, no hardware',a:'Most of this is already done: the driver runs on Nori\'s mock robot with the same fall detection as the Go2 and UR5e.',
  l:['Done: Nori driver on the mock, 33 tests passed.','Send Nori our questions: top speed, camera field of view, hardware E-STOP, power and Ethernet for a Jetson, offline mode, data ownership, two-way voice.','Generate training images in a simulated home: random lighting, furniture, clothes and camera heights.'],g:'Gate: Nori answers clearly and quickly enough to work with.'},
 r2:{n:'Phase 2 · Weeks 2 and 3',t:'One A3 in the lab: make it safe and measure it',a:'Safety first, then the numbers the mock could not give us.',
  l:['Start pose, E-STOP and dry run on day one, with a physical stop within reach.','Mount the Jetson on the rear deck, power it, cable it to the Pi.','Measure the real top speed, camera latency and field of view, and recalibrate distance.'],g:'Gate: real numbers recorded, and a hardware stop plan agreed with Nori.'},
 r3:{n:'Phase 3 · Weeks 4 to 6',t:'The full fall response in the lab',a:'Staged falls onto a mattress, start to finish, and a count of every false alarm.',
  l:['Confirm the fall, alert the dashboard, drive to about 1 m, lower the lift, check in by voice once the SDK supports audio.','Follow at 1.5 m in a furnished room, with sitting, bending and lying-in-bed clips to count false alarms.','Track falls caught, false alarms per day, seconds to alert and seconds to reach the person.'],g:'Gate: safety score of 3 or more, and a false-alarm rate the care team accepts.'},
 r4:{n:'Phase 4 · Weeks 7 to 10',t:'One supervised pilot',a:'One care-home room or a staff area, with staff present. The caregiver alert stays the main safety net, and the robot is the second.',
  l:['Weekly review of every alert.','Each caregiver confirm or dismiss becomes a new training label.','Report: what worked, the real numbers, what Nori must change.'],g:'Gate: go to more rooms, keep testing in the lab, or pause.'}
};
function initPlanView(C){
  const host=$(C.cv);if(!host)return;const want=k=>C.keys.includes(k);
  const v=makeView(host,{env:true,fov:30}),dark=isDark(),env=v.envTex;
  const glow=c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:1.4});
  const plM=M(dark?0x26323b:0xffffff,{roughness:.45}),metal=M(0x8a949c,{metalness:.7,roughness:.35}),floorM=M(dark?0x1a2329:0xe4ebe8,{roughness:.9});
  const mk=(n,w=10.4,d=7.8)=>{const sc=v.addLayer(n).scene;sc.environment=env;sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,1));const k=new THREE.DirectionalLight(0xffffff,1.5);k.position.set(3,9,6);k.castShadow=true;k.shadow.mapSize.set(2048,2048);Object.assign(k.shadow.camera,{left:-7,right:7,top:7,bottom:-7});sc.add(k);
    const f=box(w,0.08,d,floorM,sc,0,-0.04,0.1,0.03);f.castShadow=false;return sc;};
  const lab=(p,html,x,y,z,cls='lbl qal')=>{const t=tag(html,cls);t.position.set(x,y,z);p.add(t);return t;};
  /* a Nori-like robot with arms that can reach */
  const bot=(par,s,ghost)=>{const r=grp(par);r.scale.setScalar(s);const w=ghost?new THREE.MeshStandardMaterial({color:0xb8c2c8,transparent:true,opacity:.35}):M(0xf4f6f7,{roughness:.4}),k=ghost?w:M(0x22282e,{roughness:.5});
    cyl(0.3,0.32,0.13,k,r,0,0.17,0,32);r.lift=grp(r,0,0,0);box(0.1,0.5,0.1,w,r,0,0.48,0,0.02);const top=grp(r,0,0,0);r.top=top;box(0.44,0.3,0.26,w,top,0,0.86,0,0.05);box(0.24,0.17,0.2,w,top,0,1.12,0,0.05);
    box(0.17,0.06,0.02,ghost?w:glow(GREEN),top,0,1.13,0.1,0.01);r.arms=[-1,1].map(sd=>{const a=grp(top,0.27*sd,0.97,0.02);const c=cyl(0.037,0.037,0.42,w,a,0,-0.2,0,12);return a;});return r;};
  const jet=(par,x,y,z,s=1)=>{const g=grp(par,x,y,z);g.scale.setScalar(s);box(0.24,0.02,0.3,M(0x1b2a33),g,0,0.01,0);const al=M(0xb8bec4,{metalness:.75,roughness:.3});for(let i=0;i<8;i++)box(0.16,0.05,0.008,al,g,0,0.05,-0.1+i*0.028);cyl(0.06,0.06,0.02,M(0x15191d),g,0,0.085,0,24);return g;};
  const phone=(par,x,y,z)=>{const g=grp(par,x,y,z);box(0.3,0.58,0.04,M(0x15191d,{roughness:.4}),g,0,0,0,0.04);const s=new THREE.Mesh(new THREE.PlaneGeometry(0.25,0.5),new THREE.MeshBasicMaterial({color:GREEN}));s.position.z=0.022;g.add(s);g.scr=s;return g;};
  const ring=(par,r,c,op=.7)=>{const m=new THREE.Mesh(new THREE.RingGeometry(r-0.025,r+0.025,80),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:op}));m.rotation.x=-PI/2;m.position.y=0.012;par.add(m);return m;};
  const L={};
  /* ---- how it fits: Grace core in the middle, robots on drivers around it ---- */
  if(want('plat')){const sc=mk('plat');const core=grp(sc,0,0,0.1);cyl(0.95,1.0,0.12,plM,core,0,0.06,0,60);
   [[GREEN,'Vision'],[0xff6a4d,'Fall rules'],[0x4f8fd0,'Voice'],[AMBER,'Alerts']].forEach(([c,n],k)=>{box(0.9-k*0.08,0.12,0.6-k*0.05,M(c,{roughness:.45}),core,0,0.2+k*0.14,0,0.03);});
   lab(core,'<b>Grace Core</b><span>vision · fall rules · voice · alerts<br>plugs into any robot through a driver</span>',0,1.55,-0.2,'lbl qal g plcore');
   const ph=phone(sc,0,0.55,2.2);ph.rotation.x=-0.2;lab(sc,'Caregiver app',0,1.0,2.2);
   const RB=[['Nori A3','Nori A3 driver',-2.9,1.2],['Unitree Go2','Go2 driver',2.9,1.2],['Unitree G1','G1 driver',2.9,-1.6],['Any robot','New driver',-2.9,-1.6]];
   const lines=[];
   RB.forEach(([n,d,x,z],i)=>{const g=grp(sc,x,0,z);cyl(0.62,0.66,0.1,plM,g,0,0.05,0,48);
     if(i===0){const b=bot(g,0.8);b.position.y=0.1;b.rotation.y=Math.atan2(-x,-z+0.1);}
     if(i===1){const go=grp(g,0,0.1,0);go.rotation.y=Math.atan2(-x,-z);const gy=M(dark?0x9aa5a0:0x5b6066,{roughness:.45}),gk=M(0x1d2226,{roughness:.5});const body=grp(go,0,0.38,0);box(0.62,0.16,0.26,gy,body,0,0,0,0.05);box(0.15,0.13,0.21,gk,body,0,0,0.36,0.04);
       for(const[a,b2]of[[0.15,0.22],[-0.15,0.22],[0.15,-0.22],[-0.15,-0.22]]){const t=cyl(0.03,0.025,0.36,gk,body,a,-0.2,b2,10);}}
     if(i===2){const g1=makeG1(env);g1.root.scale.setScalar(0.72);g1.root.position.y=0.1;g1.root.rotation.y=Math.atan2(-x,-z+0.1);g.add(g1.root);}
     if(i===3){const b=bot(g,0.75,true);b.position.y=0.1;}
     lab(g,`<b>${n}</b>`,0,(i===2)?1.4:1.25,0,'lbl qal');
     const a=new V3(x,0.2,z),c=new V3(0,0.25,0.1),mid=a.clone().lerp(c,0.5);const cv=new THREE.LineCurve3(a.clone().lerp(c,0.18),c.clone().lerp(a,0.25));
     sc.add(new THREE.Mesh(new THREE.TubeGeometry(cv,20,0.02,8,false),new THREE.MeshBasicMaterial({color:i===3?0x9aa5a0:GREEN,transparent:true,opacity:.5})));
     const dg=grp(sc,mid.x,0.2,mid.z);box(0.36,0.1,0.26,M(i===3?0x9aa5a0:0x1b2328,{roughness:.5}),dg,0,0.05,0,0.02);box(0.26,0.012,0.04,glow(i===3?0x9aa5a0:GREEN),dg,0,0.106,0.06);
     lab(dg,d,0,0.3,0,'lbl qal'+(i===3?'':' g'));lines.push(cv);});
   const dots=[];for(let i=0;i<12;i++)dots.push(sph(0.045,glow(i%2?AMBER:GREEN),sc,0,0,0));
   L.plat={sc,t:[0,0.3,0.0],o:[0,7.6,10.2],up:(dt,t)=>{dots.forEach((d,i)=>{const cv=lines[i%3],u=((t*0.35)+i*0.17)%1;d.position.copy(cv.getPointAt(i%2?u:1-u));});ph.scr.material.color.set(Math.sin(t*2)>0.8?0xff6a4d:GREEN);}};}
  /* ---- use case 1: fall response ---- */
  if(want('fall')){const sc=mk('fall',8,6);const per=makePerson({shirt:0x6f7a45,pants:0x9a9068,hair:0xdadada});sc.add(per.root);const b=bot(sc,0.9);
   const rg=ring(sc,1.5,dark?0xeef2f4:0x101418,.4);const rl=lab(sc,'1.5 m while following',0,0.05,0);
   const ph=phone(sc,2.6,0.9,0.3);ph.rotation.y=-0.5;const al=lab(sc,'Caregiver alerted first',2.6,1.4,0.3,'lbl qal r');const say=lab(sc,'"Are you okay? I have alerted your caregiver."',0,1.5,0,'lbl qal g');
   const S={x:-1.4,dir:1,ph:0,t:0,f:0,mode:'walk'},bp=new V3(-1.4,0,1.4);
   L.fall={sc,t:[0.3,0.4,0],o:[0,4.4,6.2],up:(dt)=>{S.t+=dt;
     if(S.mode==='walk'){S.x+=S.dir*0.45*dt;S.ph+=dt*5.2;if(S.x>1.3)S.dir=-1;if(S.x<-1.3)S.dir=1;if(S.t>8){S.mode='fall';S.t=0;}}else if(S.mode==='fall'&&S.t>6){S.mode='up';S.t=0;}else if(S.mode==='up'&&S.f<=0.01){S.mode='walk';S.t=0;}
     S.f=clamp(S.f+(S.mode==='fall'?dt/0.9:S.mode==='up'?-dt/1.2:0),0,1);
     let pose=mixPose(PSTAND,personWalk(S.ph),S.mode==='walk'?1:0);if(S.f>0){const a=clamp(S.f/0.35,0,1),c=clamp((S.f-0.35)/0.65,0,1);pose=c>0?mixPose(STUMBLE,PRONE,ease(c)):mixPose(pose,STUMBLE,ease(a));}
     applyPerson(per,pose);per.root.position.set(S.x,0,-0.3);per.root.rotation.y=S.dir>0?PI/2:-PI/2;
     const keep=S.f>0.5?1.0:1.5,pp=new V3(S.x,0,-0.3),d=bp.clone().sub(pp);d.y=0;const Ld=d.length()||1;bp.lerp(pp.clone().addScaledVector(d,keep/Ld),Math.min(1,dt*1.6));b.position.copy(bp);b.rotation.y=Math.atan2(pp.x-bp.x,pp.z-bp.z);
     const low=S.mode==='fall'&&S.t>2.5;b.top.position.y=lerp(b.top.position.y,low?-0.25:0,Math.min(1,dt*2));
     const r=lerp(1.5,1.0,clamp(S.f*2-1,0,1));rg.scale.setScalar(r/1.5);rg.position.set(S.x,0.012,-0.3);rg.material.color.set(S.f>0.5?0xff6a4d:(dark?0xeef2f4:0x101418));
     rl.position.set(S.x,0.05,-0.3+r+0.12);rl.element.textContent=S.f>0.5?'1.0 m after a fall':'1.5 m while following';
     const on=S.f>0.9;ph.scr.material.color.set(on?0xff6a4d:GREEN);al.visible=on;say.visible=low;say.position.set(bp.x,1.45,bp.z);}};}
  /* ---- use case 2: companion and two-way voice ---- */
  if(want('talk')){const sc=mk('talk',7,5.4);const chair=grp(sc,-0.9,0,0);const wd=M(dark?0x5a4636:0xb49c7c,{roughness:.7});box(0.6,0.08,0.6,wd,chair,0,0.46,0,0.02);box(0.6,0.6,0.08,wd,chair,0,0.78,-0.28,0.02);for(const[a,c]of[[-0.26,-0.26],[0.26,-0.26],[-0.26,0.26],[0.26,0.26]])box(0.05,0.46,0.05,wd,chair,a,0.23,c);
   const per=makePerson({shirt:0x3c6db3,pants:0x2b3038,hair:0xdadada});per.root.position.set(-0.9,0,0.02);per.root.rotation.y=PI/2;sc.add(per.root);
   applyPerson(per,Object.assign({},PSTAND,{ground:0,py:0.55,lhx:-1.5,rhx:-1.5,lkx:1.5,rkx:1.5,lsx:-0.3,rsx:-0.3}));
   const b=bot(sc,1.0);b.position.set(0.9,0,0.1);b.rotation.y=-PI/2;b.top.position.y=-0.18;
   const waves=[];const wm=c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.6,side:THREE.DoubleSide});
   for(let i=0;i<3;i++){const w1=new THREE.Mesh(new THREE.TorusGeometry(0.12,0.008,6,40),wm(GREEN));w1.position.set(0.72,0.95,0.1);w1.rotation.y=PI/2;sc.add(w1);const w2=new THREE.Mesh(new THREE.TorusGeometry(0.12,0.008,6,40),wm(0x4f8fd0));w2.position.set(-0.62,1.15,0.02);w2.rotation.y=PI/2;sc.add(w2);waves.push([w1,w2]);}
   const b1=lab(sc,'"Can you remind me about my pills?"',-0.9,1.55,0,'lbl qal');const b2=lab(sc,'"Yes, at 6 PM. I will tell you then."',0.9,1.45,0.1,'lbl qal g');
   const steps=[['Mic array',-0.2,-1.3],['Speech to text',0.6,-1.3],['Language model',1.4,-1.3],['Text to speech',2.2,-1.3],['Speaker',3.0,-1.3]].map(([n,x,z])=>{const g=grp(sc,x-1.4,0,z);box(0.5,0.12,0.36,M(dark?0x26323b:0xffffff,{roughness:.45}),g,0,0.06,0,0.03);const t=lab(g,n,0,0.42,0,'lbl qal');return{g,t};});
   lab(sc,'Two-way audio is not in Nori\'s SDK yet: ask Nori',0,0.25,1.6,'lbl qal r');
   L.talk={sc,t:[0,0.6,0],o:[0.4,2.6,5.2],up:(dt,t)=>{const c=(t%6)/6,who=c<0.5?1:0;b1.visible=who===1;b2.visible=who===0;
     waves.forEach(([w1,w2],i)=>{const u=((t*0.9)+i/3)%1;const w=who?w2:w1,o=who?w1:w2;w.visible=true;o.visible=false;w.scale.setScalar(1+u*2.2);w.material.opacity=0.6*(1-u);w.position.x=who?-0.62+u*0.25:0.72-u*0.25;});
     const k=Math.floor(((t%6)/6)*5);steps.forEach((s,i)=>s.t.element.dataset.s=i===k?'ok':'');}};}
  /* ---- use case 3: clear trip hazards ---- */
  if(want('tidy')){const sc=mk('tidy',8,6);const wall=box(5.6,0.8,0.08,M(dark?0x222c33:0xf4f1ec,{roughness:.95}),sc,0,0.4,-1.9);
   const bx=grp(sc,0.3,0,0.5);box(0.34,0.26,0.28,M(0xc79a5b,{roughness:.8}),bx,0,0.13,0,0.01);box(0.345,0.02,0.06,M(0xe2c48f),bx,0,0.265,0);
   const det=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.46,0.38,0.4)),new THREE.LineBasicMaterial({color:GREEN}));det.position.set(0,0.19,0);bx.add(det);
   const dl=lab(bx,'YOLO: box on the floor',0,0.6,0,'lbl qal g');
   const b=bot(sc,0.95);const home=new V3(-2.0,0,1.2),spot=new V3(1.9,0,-1.45);b.position.copy(home);
   const per=makePerson({shirt:0x6f7a45,pants:0x9a9068,hair:0xdadada});per.root.position.set(2.2,0,1.4);per.root.rotation.y=-2.3;sc.add(per.root);applyPerson(per,PSTAND);
   lab(sc,'Walking path',1.2,0.05,1.0,'lbl qal');const path=new THREE.Mesh(new THREE.PlaneGeometry(4.2,0.5),new THREE.MeshBasicMaterial({color:AMBER,transparent:true,opacity:.18}));path.rotation.x=-PI/2;path.rotation.z=0.25;path.position.set(0.2,0.011,0.8);sc.add(path);
   const cap=lab(sc,'',0,1.95,-0.4,'lbl qal sb');
   const P0=new V3(0.3,0,0.5);
   L.tidy={sc,t:[0,0.4,0],o:[0,4.8,7.2],up:(dt,t)=>{const c=t%13;let msg='';const reach=k=>{b.arms.forEach(a=>a.rotation.x=-k*1.1);};
     const near=P0.clone().add(new V3(-0.62,0,0.1));
     if(c<2){msg='1. Detect: YOLO finds a box in the walking path';b.position.copy(home);bx.position.copy(P0);bx.rotation.y=0;reach(0);det.visible=Math.sin(t*8)>-0.3;dl.visible=true;}
     else if(c<5){msg='2. Drive: turn, then stop about half a metre away';const u=ease((c-2)/3);b.position.lerpVectors(home,near,u);det.visible=true;dl.visible=true;}
     else if(c<6.5){msg='3. Pick: arm targets through the SDK, under 1.5 kg per arm';b.position.copy(near);reach(ease((c-5)/1.5));dl.visible=false;det.visible=false;}
     else if(c<9.5){msg='4. Carry it to the wall';const u=ease((c-6.5)/3);const p=near.clone().lerp(spot.clone().add(new V3(-0.62,0,0.25)),u);b.position.copy(p);reach(1);const h=Math.atan2(spot.x-p.x,spot.z-p.z);bx.position.set(p.x+0.5*Math.sin(h),0.32,p.z+0.5*Math.cos(h));bx.rotation.y=h;}
     else if(c<10.5){msg='5. Put it down, out of the way';reach(1-ease((c-9.5)/1));const p=b.position,h=b.rotation.y;bx.position.set(p.x+0.5*Math.sin(h),0.32*(1-ease((c-9.5)/1)),p.z+0.5*Math.cos(h));}
     else{msg='6. Back to watching';const u=ease((c-10.5)/2.5);b.position.lerpVectors(spot.clone().add(new V3(-0.62,0,0.25)),home,u);reach(0);}
     const tgt=c<6.5?P0:spot;b.rotation.y=Math.atan2(tgt.x-b.position.x,tgt.z-b.position.z);if(c>=10.5)b.rotation.y=Math.atan2(home.x-b.position.x,home.z-b.position.z)+PI;
     if(cap.element.textContent!==msg)cap.element.textContent=msg;}};}
  /* ---- roadmap: four phases on a road with gates ---- */
  if(want('road')){const sc=mk('road');const PP=[[-2.3,-1.6],[2.3,-1.6],[2.3,1.9],[-2.3,1.9]],GT=[[0,-1.6],[4.0,0.15],[0,1.9],[-4.3,1.9]];
   const rp=[[-4.3,-1.6],PP[0],GT[0],PP[1],[3.7,-1.2],GT[1],[3.7,1.5],PP[2],GT[2],PP[3],GT[3]].map(([x,z])=>new V3(x,0.03,z));
   const road=new THREE.CatmullRomCurve3(rp,false,'catmullrom',0.2);const rm=new THREE.Mesh(new THREE.TubeGeometry(road,200,0.22,10,false),M(dark?0x2f3c45:0xd3dbd8,{roughness:.8}));rm.scale.y=0.12;rm.receiveShadow=true;sc.add(rm);
   const st=[];PP.forEach(([x,z],i)=>{const g=grp(sc,x,0,z);cyl(1.05,1.1,0.12,plM,g,0,0.06,0,60);const hl=new THREE.Mesh(new THREE.TorusGeometry(1.1,0.03,8,80),glow(GREEN));hl.rotation.x=PI/2;hl.position.y=0.12;hl.visible=false;g.add(hl);
     const lb=tag(`<i>${i+1}</i><b>${PLAN['r'+(i+1)].n}</b>`,'lbl st');lb.element.tabIndex=0;lb.element.setAttribute('role','button');lb.position.set(0,1.75,0);g.add(lb);const go=()=>pick('r'+(i+1));lb.element.addEventListener('click',go);lb.element.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go();}});st.push({g,hl,lb});});
   const gm=glow(AMBER);gm.emissiveIntensity=0.5;
   GT.forEach(([x,z],i)=>{const g=grp(sc,x,0,z);g.rotation.y=(i===1)?0:PI/2;for(const s of[-1,1])cyl(0.04,0.04,0.95,gm,g,0,0.475,0.42*s,10);box(0.08,0.08,0.92,gm,g,0,0.95,0);
     const t=tag(['Gate 1: Nori answers','Gate 2: numbers and a hardware stop','Gate 3: safety 3+, false alarms OK','Gate 4: expand, test more, or pause'][i],'lbl qal gate');t.position.set(0,1.25,0);g.add(t);});
   {const g=st[0].g;const lap=makeLaptop(env);lap.g.scale.setScalar(0.7);lap.g.position.set(-0.35,0.12,0.2);lap.g.rotation.y=0.5;g.add(lap.g);lap.draw({fall:false,url:'nori mock: 33 passed'});const gb=bot(g,0.75,true);gb.position.set(0.45,0.12,-0.25);
    const q=grp(g,0.5,1.25,0.35);const cm=M(0xffffff,{roughness:.7});for(const[x,y,r]of[[-0.12,0,0.1],[0,0.05,0.13],[0.13,0,0.09]])sph(r,cm,q,x,y,0);st[0].q=q;}
   let p2;{const g=st[1].g;p2=bot(g,0.85);p2.position.set(0,0.12,0);jet(p2,0,0.24,-0.22,0.85);const jl=tag('Jetson added','lbl qal g');jl.position.set(0,0.55,-0.3);p2.add(jl);
    const es=grp(g,0.7,0.12,0.45);box(0.22,0.14,0.22,M(0xf2c230),es,0,0.07,0,0.03);cyl(0.08,0.08,0.06,M(0xff3b30,{roughness:.4}),es,0,0.17,0,24);for(let i=0;i<8;i++)box(0.1,0.006,0.05,M(i%2?0xf2c230:0x22282e),g,-0.75+i*0.1,0.125,0.7);}
   let p3={};{const g=st[2].g;box(1.0,0.14,0.7,M(0x4f8fd0,{roughness:.8}),g,-0.25,0.19,0.1,0.06);const per=makePerson({shirt:0x6f7a45,pants:0x9a9068,hair:0xdadada});per.root.scale.setScalar(0.62);per.root.position.set(-0.55,0.12,0.1);per.root.rotation.y=PI/2;g.add(per.root);
    const b=bot(g,0.62);b.position.set(0.75,0.12,-0.3);const rr=ring(g,0.64,0xff6a4d);rr.position.set(-0.25,0.13,0.1);p3={per,b,rr};}
   let p4={};{const g=st[3].g;box(0.9,0.22,0.55,M(dark?0x5a4636:0xb49c7c,{roughness:.7}),g,-0.4,0.23,-0.45,0.03);box(0.86,0.1,0.5,M(0xe8edf0,{roughness:.9}),g,-0.4,0.39,-0.45,0.04);
    const per=makePerson({shirt:0x3c6db3,pants:0x2b3038,hair:0xdadada});per.root.scale.setScalar(0.62);per.root.position.set(0.15,0.12,0.25);g.add(per.root);const b=bot(g,0.6);b.position.set(0.75,0.12,-0.25);const ph=phone(g,-0.75,0.75,0.45);ph.scale.setScalar(0.75);ph.rotation.y=0.4;p4={per,b,ph};}
   const tok=sph(0.11,glow(GREEN),sc,0,0,0);
   const uOf=PP.map(([x,z])=>{let best=0,bd=1e9;for(let k=0;k<=400;k++){const p=road.getPointAt(k/400);const d=(p.x-x)**2+(p.z-z)**2;if(d<bd){bd=d;best=k/400;}}return best;});let tu=0;
   L.road={sc,st,PP,t:[-0.1,0.3,0.25],o:[0,9.6,12.4],up:(dt,t)=>{const ph=+cur.slice(1)||0;const goal=ph===0?(t*0.05)%1:uOf[ph-1];tu+=ph===0?0:(goal-tu)*Math.min(1,dt*2);const p=road.getPointAt(clamp(ph===0?goal:tu,0,1));tok.position.set(p.x,0.28+0.05*Math.sin(t*4),p.z);
     st[0].q.position.y=1.25+0.06*Math.sin(t*2);p2.rotation.y=PI+(reduce?0:0.5*Math.sin(t*0.7));
     {const c=(t%7)/7,f=clamp((c-0.15)/0.12,0,1),e=ease(f);const pose=mixPose(PSTAND,PRONE,e);pose.oy=lerp(0,0.28,e);applyPerson(p3.per,pose);const a=clamp((c-0.4)/0.3,0,1);p3.b.position.set(lerp(1.2,0.55,ease(a)),0.12,lerp(-0.55,-0.1,ease(a)));p3.b.rotation.y=-2.1;p3.rr.visible=c>0.3;}
     {const c=(t%8)/8,x=lerp(-0.15,0.35,0.5+0.5*Math.sin(c*PI*2));applyPerson(p4.per,mixPose(PSTAND,personWalk(t*5),1));p4.per.root.position.x=x;p4.per.root.rotation.y=Math.cos(c*PI*2)>0?PI/2:-PI/2;p4.b.position.x=x+0.6;p4.b.rotation.y=-PI/2;p4.ph.scr.material.color.set(Math.sin(t*3)>0.6?0xff6a4d:GREEN);}}};}
  /* ---- picker ---- */
  const btns=[...document.querySelectorAll(C.pick+' button[data-k]')],playB=$(C.play),cN=$('#'+C.p+'N'),cT=$('#'+C.p+'T'),cA=$('#'+C.p+'A'),cL=$('#'+C.p+'L'),cG=$('#'+C.p+'G');
  let cur=C.order[0],tw=null,playing=false,pt=0;const ctl=v.controls,cam=v.camera;
  const view=k=>{const a=host.clientWidth/Math.max(1,host.clientHeight),m=Math.max(1,1.3/a);const lay=k[0]==='r'?L.road:L[k];
    if(k[0]==='r'&&k!=='r0'){const[x,z]=lay.PP[+k.slice(1)-1],t=new V3(x,0.5,z);return{t,p:t.clone().add(new V3(0,2.6,4.2).multiplyScalar(m))};}
    const t=new V3(...lay.t);return{t,p:t.clone().add(new V3(...lay.o).multiplyScalar(m))};};
  const go=inst=>{const w=view(cur);if(inst||reduce){ctl.target.copy(w.t);cam.position.copy(w.p);ctl.update();tw=null;return;}tw={t0:ctl.target.clone(),p0:cam.position.clone(),t1:w.t,p1:w.p,u:0};};
  function pick(k,inst){const was=cur[0]==='r'?'road':cur;cur=k;const lay=k[0]==='r'?'road':k;if(lay!==was)inst=true;v.use(lay);const d=PLAN[k];cN.textContent=d.n;cT.textContent=d.t;cA.textContent=d.a;cL.innerHTML=d.l.map(x=>`<li>${x}</li>`).join('');cG.textContent=d.g;
    btns.forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===k));if(L.road)L.road.st.forEach((s,i)=>{s.hl.visible=k==='r'+(i+1);s.lb.element.classList.toggle('sel',k==='r'+(i+1));});go(inst);}
  const ORDER=C.order;
  const setPlay=p=>{playing=p;pt=0;playB.setAttribute('aria-pressed',p);playB.textContent=p?'Pause':'Play all';};
  btns.forEach(b=>b.addEventListener('click',()=>{setPlay(false);pick(b.dataset.k);}));
  playB.addEventListener('click',()=>{if(playing){setPlay(false);return;}setPlay(true);const i=ORDER.indexOf(cur);pick(ORDER[i>=ORDER.length-1?0:i+1]);});
  ctl.minPolarAngle=0.3;ctl.maxPolarAngle=1.35;
  host.addEventListener('pointerdown',()=>{tw=null;});
  v.onResize=()=>{if(!tw)go(true);};
  pick(C.order[0],true);
  v.update=(dt,t)=>{
    if(playing){pt+=dt;const hold=['fall','tidy'].includes(cur)?12:7;if(pt>hold){pt=0;const i=ORDER.indexOf(cur);if(i<ORDER.length-1)pick(ORDER[i+1]);else setPlay(false);}}
    if(tw){tw.u=Math.min(1,tw.u+dt/1.0);const e=ease(tw.u);ctl.target.lerpVectors(tw.t0,tw.t1,e);cam.position.lerpVectors(tw.p0,tw.p1,e);if(tw.u>=1)tw=null;}
    const lay=cur[0]==='r'?L.road:L[cur];if(lay&&lay.up)lay.up(reduce?0:dt,t);
  };
  v.fit();
}
function initPlan(){
  initPlanView({cv:'#pfCv',pick:'#pfPick',play:'#pfPlay',p:'pf',keys:['plat','fall','talk','tidy'],order:['plat','fall','talk','tidy']});
  initPlanView({cv:'#plCv',pick:'#plPick',play:'#plPlay',p:'pl',keys:['road'],order:['r0','r1','r2','r3','r4']});
}

/* mock run: a short panel in the 3D view explains the selected mode */
function initNoriModeInfo(){
  const el=$('#nModeInfo');if(!el)return;
  const T={sim:['Simulated camera (--sim-camera)','Moves the people in each video frame to where the robot\'s camera would see them after the moves the mock received, so turning re-centres the person.'],
    replay:['Mock replay','Uses the recorded video as the camera. That camera never turned, so the program kept seeing the person about 30° off to the side and kept turning.']};
  const set=m=>{const d=T[m];if(!d)return;el.dataset.m=m;el.querySelector('b').textContent=d[0];el.querySelector('span').textContent=d[1];};
  document.querySelectorAll('[data-nmode]').forEach(b=>b.addEventListener('click',()=>set(b.dataset.v)));
  const on=document.querySelector('[data-nmode][aria-pressed="true"]');set(on?on.dataset.v:'sim');
}
/* mock run: the numbers panel inside the view */
function initNoriNums(){
  const btn=$('#nNumBtn'),pn=$('#nNums');if(!btn||!pn)return;
  const set=o=>{pn.hidden=!o;btn.setAttribute('aria-pressed',o);};
  btn.addEventListener('click',()=>set(pn.hidden));$('#nNumX').addEventListener('click',()=>set(false));
}
/* ---------- Dec 8: the fall program on a real Unitree G1 ---------- */
function initG1Live(){
  const host=$('#glCv');if(!host)return;
  const v=makeView(host,{env:true,fov:32});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  const dark=isDark();
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,0.95));
  const key=new THREE.DirectionalLight(0xffffff,1.6);key.position.set(3,8,5);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6});sc.add(key);
  const floorM=M(dark?0x3a2f25:0xc9a47a,{roughness:.8}),wallM=M(dark?0x222c33:0xf4f1ec,{roughness:.95}),blk=M(0x15191d,{roughness:.5,metalness:.4}),wood=M(dark?0x5a4636:0x8a6a4c,{roughness:.7}),matM=M(dark?0x2b4a5a:0x7fb0c8,{roughness:1});
  box(8,0.1,6.4,floorM,sc,0,-0.05,0).receiveShadow=true;
  box(8,2.6,0.1,wallM,sc,0,1.3,-3.2);box(0.1,2.6,6.4,wallM,sc,-4,1.3,0);
  const FRONT=[0.75,0.1],CH=[1.25,0.57],MAT=[0,1.2],DESK=[-2.2,0.75],DOOR=[2.9,2.0];
  box(2.0,0.05,0.95,matM,sc,MAT[0],0.025,MAT[1],0.02);
  box(0.46,0.05,0.46,wood,sc,CH[0],0.45,0.95,0.01);box(0.46,0.5,0.05,wood,sc,CH[0],0.72,1.17,0.01);for(const[x,z]of[[-1,-1],[1,-1],[-1,1],[1,1]])box(0.04,0.44,0.04,wood,sc,CH[0]+0.2*x,0.22,0.95+0.2*z);
  box(0.95,0.04,0.5,wood,sc,-2.2,0.74,0.2,0.01);for(const[x,z]of[[-1,-1],[1,-1],[-1,1],[1,1]])box(0.04,0.72,0.04,wood,sc,-2.2+0.42*x,0.36,0.2+0.2*z);
  box(0.34,0.02,0.23,blk,sc,-2.2,0.77,0.24);{const scr=box(0.34,0.22,0.015,M(0x2a7fb0,{emissive:0x2a7fb0,emissiveIntensity:.6}),sc,-2.2,0.88,0.1);scr.rotation.x=-0.25;}
  /* the room, from the session photos: window, two round speakers, a whiteboard on the floor */
  {const fr=M(0x15191d,{roughness:.4}),pane=M(dark?0x2c4a5c:0x9fd0e6,{roughness:.15,metalness:.1,emissive:dark?0x10202a:0x3a6f8a,emissiveIntensity:.35});
   box(2.4,1.3,0.02,pane,sc,0.9,1.75,-3.14);for(const x of[-1.2,0,1.2])box(0.06,1.42,0.06,fr,sc,0.9+x,1.75,-3.12);for(const y of[-0.65,0,0.65])box(2.46,0.06,0.06,fr,sc,0.9,1.75+y,-3.12);
   for(const x of[2.05,2.5]){cyl(0.17,0.17,0.34,M(0x1b1d20,{roughness:.6}),sc,x,0.17,-2.95,28);cyl(0.12,0.12,0.005,M(0x2c3035,{roughness:.9}),sc,x,0.345,-2.95,24);}
   const wb=grp(sc,3.25,0,-2.95);box(1.0,0.66,0.025,M(0xf4f6f6,{roughness:.3}),wb,0,0.36,0);for(const y of[0.03,0.69])box(1.04,0.03,0.04,M(0xb8bec4,{metalness:.6,roughness:.3}),wb,0,y,0);for(const x of[-0.52,0.52])box(0.03,0.7,0.04,M(0xb8bec4,{metalness:.6,roughness:.3}),wb,x,0.36,0);wb.rotation.x=-0.16;}
  const lapTag=tag('My Mac · SSH','lbl sm');lapTag.position.set(-2.2,1.12,0.2);sc.add(lapTag);
  /* gantry on wheels, with the strap */
  const gan=grp(sc);box(0.08,2.1,0.08,blk,gan,-0.8,1.05,-0.6);box(0.08,0.08,1.5,blk,gan,-0.8,0.06,0);box(0.08,0.08,1.5,blk,gan,0.8,0.06,0);box(1.68,0.08,0.08,blk,gan,0,0.06,-0.72);
  {const arm=mesh(new THREE.CylinderGeometry(0.04,0.04,1,10),blk,gan,0,0,0);orient(arm,new V3(-0.8,2.1,-0.6),new V3(0,2.05,0));}
  sph(0.05,M(0xd0342c,{roughness:.4}),gan,0,2.0,0);box(0.16,0.22,0.12,M(0xe6b422,{roughness:.5}),gan,-0.8,1.35,-0.5,0.02);{const ck=cyl(0.012,0.012,0.16,blk,gan,-0.8,1.35,-0.4,8);ck.rotation.x=PI/2;}
  const strap=mesh(new THREE.CylinderGeometry(0.012,0.012,1,6),blk,sc,0,0,0);
  const g1=makeG1(v.envTex);sc.add(g1.root);
  {const scrub=M(0x55ad9c,{roughness:.92}),dkS=M(0x16191c,{roughness:.4}),steel=M(0xc9cfd4,{metalness:.8,roughness:.25});
   box(0.37,0.38,0.23,scrub,g1.chest,0,0.15,0,0.05);box(0.34,0.2,0.22,scrub,g1.pelvis,0,-0.02,0,0.05);
   for(let i=0;i<2;i++){const sg=i?1:-1;box(0.105,0.14,0.105,scrub,g1.sh[i],0.01*sg,-0.07,0,0.03);
     box(0.14,0.31,0.15,scrub,g1.hip[i],0,-0.15,0,0.04);box(0.135,0.3,0.145,scrub,g1.kn[i],0,-0.16,0,0.04);}
   const st=new THREE.Mesh(new THREE.TorusGeometry(0.085,0.009,8,30,PI*1.25),dkS);st.rotation.set(PI/2,0,-PI*0.12);st.position.set(0,0.33,0.02);g1.chest.add(st);
   const tube=cyl(0.008,0.008,0.3,dkS,g1.chest,0.06,0.2,0.125,8);tube.rotation.z=0.08;const bell=cyl(0.03,0.03,0.012,steel,g1.chest,0.07,0.05,0.13,20);bell.rotation.x=PI/2;
   const face=new THREE.Mesh(new THREE.TorusGeometry(0.078,0.009,8,40),g1.glow);face.position.set(0,0.105,0.09);g1.head.add(face);}
  const LEDBLUE=0x2f9bff;
  const coneL=3.2,coneG=new THREE.ConeGeometry(coneL*Math.tan(0.48),coneL,4,1,true);coneG.translate(0,-coneL/2,0);coneG.rotateX(-PI/2);coneG.rotateZ(PI/4);
  const cone=new THREE.Mesh(coneG,new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.1,depthWrite:false,side:THREE.DoubleSide}));cone.position.set(0,0.12,0.09);g1.head.add(cone);
  const patch=new THREE.Mesh(new THREE.PlaneGeometry(2.3,2.95),new THREE.MeshBasicMaterial({color:GREEN,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide}));patch.rotation.x=-PI/2;patch.position.set(0,0.012,0.55+1.475);g1.root.add(patch);
  const camTag=tag('Head camera · 1.27 m up · 45° down','lbl sm g');camTag.position.set(0.55,0.42,0);g1.head.add(camTag);
  const flTag=tag('Floor in view from 0.55 m','lbl sm');flTag.position.set(1.0,0.05,0.7);g1.root.add(flTag);
  const sayTag=tag('','lbl c');sayTag.position.set(0,1.72,0);sayTag.visible=false;g1.root.add(sayTag);
  const per=makePerson({shirt:0x5a2230,pants:0x1f2a44,hair:0x15110f});sc.add(per.root);
  const perTag=tag('','lbl');perTag.visible=false;sc.add(perTag);
  const fallRing=new THREE.Mesh(new THREE.RingGeometry(0.62,0.72,56),new THREE.MeshBasicMaterial({color:0xff3b30,transparent:true,side:THREE.DoubleSide,depthWrite:false}));fallRing.rotation.x=-PI/2;fallRing.position.y=0.06;fallRing.visible=false;sc.add(fallRing);
  const stopRing=new THREE.Mesh(new THREE.RingGeometry(1.685,1.715,96),new THREE.MeshBasicMaterial({color:AMBER,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false}));stopRing.rotation.x=-PI/2;stopRing.position.set(MAT[0],0.058,MAT[1]);stopRing.visible=false;sc.add(stopRing);
  const stopTag=tag('stop at 1.7 m','lbl sm');stopTag.position.set(1.25,0.1,MAT[1]-1.2);stopTag.visible=false;sc.add(stopTag);
  const LIMP=G({cr:0.2,lean:0.28,nk:0.5,lsz:0.04,rsz:-0.04,lex:-0.05,rex:-0.05,swing:0});
  const R={z:-1.6,hang:1,hangT:1,ph:0,gait:0,led:false,walk:false,arr:false};
  const P={pos:new V3(DESK[0],0,DESK[1]),tgt:new V3(DESK[0],0,DESK[1]),post:'stand',sit:0,fall:0,th:PI,head:PI,ph:0,gait:0};
  const modeEl=$('#glMode'),termEl=$('#glTerm'),stepsEl=$('#glSteps'),playB=$('#glPlay'),nowEl=$('#glNow');
  const go=(x,z,post)=>{P.tgt.set(x,0,z);P.post=post;};
  const snap=(x,z,post)=>{P.pos.set(x,0,z);go(x,z,post);P.sit=post==='sit'?1:0;P.fall=post==='lie'?1:0;};
  const setMode=(t,st)=>{modeEl.textContent=t;modeEl.dataset.s=st||'';};
  const term=t=>{termEl.textContent=t;};
  const say=t=>{sayTag.element.textContent=t||'';sayTag.visible=!!t;};
  const lab=(t,c)=>{perTag.element.textContent=t||'';perTag.element.className='lbl '+(c||'');perTag.visible=!!t;};
  const show=(c,f)=>{cone.visible=camTag.visible=!!c;patch.visible=flTag.visible=!!f;};
  const base=()=>{R.z=-1.6;R.hangT=1;R.led=false;R.walk=false;R.arr=false;say('');lab('');stopRing.visible=stopTag.visible=false;};
  const STEPS=[
   {b:'1. Connect',s:'SSH from my Mac to the G1\'s Jetson over Ethernet.',dur:7,ev:[
     [0,()=>{base();snap(...DESK,'stand');show(0,0);setMode('G1 on the gantry, hanging limp');term('$ ping 192.168.123.164\n3 packets received, 0.0% packet loss');}],
     [3.5,()=>term('$ ssh unitree@192.168.123.164\nWelcome to Ubuntu 20.04.6 LTS (aarch64)')]]},
   {b:'2. Deploy',s:'Ubuntu 20.04, Python 3.8, no internet. I copied the code and libraries over and installed them offline.',dur:9,ev:[
     [0,()=>{base();snap(...DESK,'stand');show(0,0);setMode('Deploying to the G1');term('Jetson: Ubuntu 20.04, Python 3.8, no internet\ncopy one bundle over SSH, install in my own folder');}],
     [4.5,()=>term('installed: PyTorch, YOLO, RealSense, Unitree SDK\ncamera found: RealSense D435i in the head')]]},
   {b:'3. Dry run',s:'Commands are printed, not sent. Camera: 1.27 m up, 45° down.',dur:11,ev:[
     [0,()=>{base();snap(...DESK,'stand');show(1,1);setMode('Dry run: commands are printed, not sent');term('VIEW CHECK: head camera 1.27 m above the floor,\npitched 45 deg down; nearest floor in view: 0.55 m');}],
     [3.5,()=>go(...FRONT,'stand')],
     [7,()=>{lab('person in view','g');term('dry  Move(0.00, 0.00, 0.50)  FOLLOW: turning first');}]]},
   {b:'4. Stand, sit, fall',s:'First try called a fall from legs alone. Fix: measure height above the floor in 3D.',dur:19,ev:[
     [0,()=>{base();snap(...FRONT,'stand');show(1,1);setMode('Dry run');R.led=true;lab('FALL? the 2D rule saw only legs','fall');term('False fall at 13 s: up close, the tilted\ncamera sees legs only');}],
     [4,()=>{R.led=false;lab('STAND · hips 0.9 m above the floor','g');term('Fix: fit the floor from depth, then measure\nhow high the body is above it');}],
     [7,()=>{lab('');go(...CH,'sit');}],
     [9.5,()=>lab('SIT · hips 0.5 m','g')],
     [12,()=>{lab('');go(...MAT,'lie');}],
     [15.5,()=>{R.led=true;lab('FALL · shoulders 0.41 m','fall');term('FALL: caught about 1.5 s after lying down\nno false alarm while walking or sitting');}]]},
   {b:'5. Speech',s:'A greeting, a line when I sit, and a help loop with a red light when I fall.',dur:26,ev:[
     [0,()=>{base();snap(...DOOR,'stand');show(1,0);setMode('Dry run: voice and light are on');term('waiting: nobody in view');go(...FRONT,'stand');}],
     [4,()=>{say('Hi, this is Grace. It is nice to meet you.');term('GREET');}],
     [7,()=>{say('');go(...CH,'sit');}],
     [9,()=>{say('Glad you are rested in the chair.');term('SIT');}],
     [12,()=>{say('');go(...MAT,'lie');}],
     [15.5,()=>{R.led=true;lab('FALL','fall');say('Are you okay? Grace is here to help you.');term('FALL\n[led] LedControl(255, 0, 0)');}],
     [18.5,()=>say('Help is on the way.')],
     [21,()=>{lab('');go(...MAT,'stand');}],
     [23,()=>{R.led=false;say('Glad you are okay.');term('RECOVERED\n[led] off');}]]},
   {b:'6. Armed, no walk',s:'The walk command was sent, but the robot stood still. Four wrong modes in a row.',dur:15,ev:[
     [0,()=>{base();snap(...MAT,'lie');show(1,0);R.led=true;lab('FALL','fall');stopRing.visible=stopTag.visible=true;setMode('error 3102: debug mode, walking is off','bad');term('SEND Move(0.15, 0.00, 0.00)  FALL_GO: to 1.7 m\ndistance stays at 2.0 m: the robot does not move');}],
     [3.5,()=>setMode('mode 0: zero torque, motors limp','bad')],
     [7,()=>{R.hangT=0;setMode('mode 4: locked standing, ignores walking','bad');}],
     [10.5,()=>setMode('mode 801: Running Mode, still no steps','bad')]]},
   {b:'7. Walk mode',s:'Switched to walk mode (500) with the remote. It walked to me at 0.15 m/s and stopped 1.7 m away.',dur:19,ev:[
     [0,()=>{base();R.hang=0;R.hangT=0;snap(...MAT,'lie');show(1,0);R.led=true;lab('FALL','fall');stopRing.visible=stopTag.visible=true;setMode('mode 500: walk mode, set with the remote','ok');term('GetFsmId -> 500\nSEND Move(0.15, 0.00, 0.03)  FALL_GO: to 1.7 m');say('I am coming to you now.');R.walk=true;}],
     [13,()=>{lab('');go(...MAT,'stand');}],
     [15,()=>{R.led=false;R.walk=false;say('Glad you are okay.');term('RECOVERED: track 1 is up again\nSetVelocity reply codes: {0: 477}  (0 = accepted)');}]]}];
  stepsEl.innerHTML=STEPS.map((S,i)=>`${i?'<i class="njarr" aria-hidden="true"></i>':''}<button type="button" data-s="${i}"><b>${S.b}</b><span>${S.s}</span></button>`).join('');
  const btns=[...stepsEl.querySelectorAll('button')];
  let cur=0,tau=0,ei=0,playing=false,started=false;
  const enter=i=>{cur=i;tau=0;ei=0;btns.forEach((b,k)=>b.classList.toggle('on',k===i));nowEl.textContent=`Step ${i+1} of ${STEPS.length}`;if(matchMedia('(max-width:760px)').matches)btns[i].scrollIntoView({block:'nearest',inline:'center'});};
  const setPlay=p=>{playing=p;playB.setAttribute('aria-pressed',p);playB.textContent=p?'Pause':'Play';};
  stepsEl.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;setPlay(false);started=true;enter(+b.dataset.s);});
  playB.addEventListener('click',()=>{started=true;if(!playing&&cur===STEPS.length-1&&tau>=STEPS[cur].dur)enter(0);setPlay(!playing);});
  $('#glReset').addEventListener('click',()=>{started=true;setPlay(false);enter(0);});
  v.onVisible=vis=>{if(vis&&!started&&!reduce){started=true;setPlay(true);}};
  enter(0);
  const tgt=new V3(-0.75,0.8,-0.1);v.controls.target.copy(tgt);v.controls.minPolarAngle=0.5;v.controls.maxPolarAngle=1.45;v.controls.minAzimuthAngle=-0.5;v.controls.maxAzimuthAngle=1.25;
  v.onResize=(w,h)=>{const a=w/h,k=a<1?Math.max(1,1.3/a):Math.max(1,1.55/a);tgt.x=a<1?0:-0.75;v.controls.target.copy(tgt);v.camera.position.copy(tgt).add(new V3(3.6,2.5,5.6).multiplyScalar(k));v.controls.update();};v.fit();
  const _a=new V3(),_b=new V3();let camUp=false;
  const cable=mesh(new THREE.CylinderGeometry(0.012,0.012,1,6),blk,sc,0,0,0);const pk=sph(0.05,new THREE.MeshStandardMaterial({color:AMBER,emissive:AMBER,emissiveIntensity:2}),sc,0,0,0);
  v.update=(dt,t)=>{
    const S=STEPS[cur];tau+=dt;
    _a.set(-1.78,0.02,0.2);_b.set(-0.1,0.02,R.z-0.15);orient(cable,_a,_b);pk.visible=cur===1;if(pk.visible)pk.position.lerpVectors(_a,_b,(t*0.7)%1).setY(0.08);
    while(ei<S.ev.length&&tau>=S.ev[ei][0]){S.ev[ei][1]();ei++;}
    if(playing&&tau>=S.dur){if(cur<STEPS.length-1)enter(cur+1);else setPlay(false);}
    /* the person */
    const dx=P.tgt.x-P.pos.x,dz=P.tgt.z-P.pos.z,d=Math.hypot(dx,dz);let moving=false;
    const want=d>0.04?'stand':P.post;
    P.sit=clamp(P.sit+(want==='sit'?dt/0.7:-dt/0.6),0,1);P.fall=clamp(P.fall+(want==='lie'?dt/1.0:-dt/1.2),0,1);
    if(d>0.04){if(P.sit<0.05&&P.fall<0.05){const st=Math.min(d,0.95*dt);P.pos.x+=dx/d*st;P.pos.z+=dz/d*st;P.ph+=st*6;P.th=Math.atan2(dx,dz);moving=true;}}
    else P.th=Math.atan2(-P.pos.x,R.z-P.pos.z);
    P.gait+=((moving?1:0)-P.gait)*(1-Math.exp(-dt*8));P.head=lerpAngle(P.head,P.th,1-Math.exp(-dt*6));
    let pose=mixPose(PSTAND,personWalk(reduce?0:P.ph),P.gait);
    if(P.sit>0)pose=mixPose(pose,SIT,ease(P.sit));
    if(P.fall>0){const a=clamp(P.fall/0.35,0,1),b=clamp((P.fall-0.35)/0.65,0,1);pose=b>0?mixPose(STUMBLE,SIDE,ease(b)):mixPose(pose,STUMBLE,ease(a));}
    applyPerson(per,pose);per.root.position.copy(P.pos);per.root.position.x+=0.8*ease(P.fall);per.root.rotation.y=P.head;
    perTag.position.set(P.pos.x,P.fall>0.5?0.85:P.sit>0.5?1.5:1.95,P.pos.z);
    fallRing.visible=R.led&&P.fall>0.7;if(fallRing.visible){fallRing.position.x=P.pos.x;fallRing.position.z=P.pos.z;fallRing.material.opacity=0.5+0.4*Math.sin(t*6);}
    /* the robot */
    R.hang+=(R.hangT-R.hang)*(1-Math.exp(-dt*2.5));
    const stopZ=MAT[1]-1.7;let vz=0;
    if(R.walk){if(R.z<stopZ)vz=0.15;else if(!R.arr){R.arr=true;term('SEND Move(0.00, 0.00, 0.01)  WITH_PERSON: at 1.7 m');say('Stay calm. I am right here with you.');}}
    R.z+=vz*dt;R.gait+=((vz>0?1:0)-R.gait)*(1-Math.exp(-dt*6));R.ph+=dt*3.0*(R.gait>0.02?1:0);
    applyG1(g1,mixPose(GSTAND,LIMP,R.hang),reduce?0:R.ph,R.gait);
    g1.root.position.set(0,0,R.z);const freeW=cur===STEPS.length-1;strap.visible=!freeW;
    if(!freeW){gan.position.set(0,0,R.z);g1.root.updateMatrixWorld(true);g1.neck.getWorldPosition(_b);_a.set(0,1.97,R.z);orient(strap,_a,_b);}
    cone.rotation.x=lerp(0.3,0.2,R.hang);const up=R.hang<0.5;if(up!==camUp){camUp=up;camTag.element.textContent=up?'Head camera · 1.25 m up · 26° down':'Head camera · 1.27 m up · 45° down';flTag.element.textContent=up?'Floor in view from 1.19 m':'Floor in view from 0.55 m';}
    const col=R.led?0xff3b30:LEDBLUE;g1.glow.color.setHex(col);g1.glow.emissive.setHex(col);
  };
}
const GAS=[
 {key:'cam',sn:'Camera',n:'Head camera',file:'fall_follow.py · G1Link',title:'Head RealSense D435i',text:'Colour and depth, lined up pixel for pixel, 30 times a second. The program reads the camera\'s own lens numbers, so the field of view is measured, not guessed.',chips:['640 x 480','30 fps','1.27 m up','45° down'],code:`def _start_camera(self):
    import pyrealsense2 as rs
    self.pipe = rs.pipeline()
    cfg = rs.config()
    cfg.enable_stream(rs.stream.color, 640, 480, rs.format.bgr8, 30)
    cfg.enable_stream(rs.stream.depth, 640, 480, rs.format.z16, 30)
    prof = self.pipe.start(cfg)
    self.align = rs.align(rs.stream.color)
    it = prof.get_stream(rs.stream.color).as_video_stream_profile().get_intrinsics()
    self.fx, self.fy, self.ppx, self.ppy = it.fx, it.fy, it.ppx, it.ppy
    self.hfov_deg = math.degrees(2 * math.atan(it.width / 2 / it.fx))`},
 {key:'pose',sn:'Person',n:'Find the person',file:'YOLO11n-pose + ByteTrack',title:'Find the person and their joints',text:'The same pretrained pose model I use on the Go2 and the UR5e. It gives 17 body points per person, and a tracker keeps the same person from frame to frame.',chips:['17 keypoints','14.9 fps on the Jetson','no retraining'],plain:`G1 head RealSense: colour+depth 640x480@30, fx 606.2 -> hfov 55.7 deg
G1 settings: keep 1.50 m, near 1.20 m, vmax 0.20 m/s,
  fall approach 0.15 m/s, max turn 0.50 rad/s, person-conf 0.50`},
 {key:'floor',sn:'Floor 3D',n:'Floor in 3D',file:'fall_follow.py · fit_floor',title:'Find the floor from depth',text:'A plane is fitted through the depth points. After that, any body point has a height above the floor. This replaced the 2D rule that called a fall from legs alone.',chips:['RANSAC plane','camera height + tilt','refit in the background'],code:`def fit_floor(pts, iters=150, tol=0.03, rng=None):
    """RANSAC plane through Nx3 camera-frame points.
    Returns (n, d) with n.p + d = 0 on the floor, n pointing up."""
    best, best_n = None, 0
    for _ in range(iters):
        a, b, c = pts[rng.choice(len(pts), 3, replace=False)]
        n = np.cross(b - a, c - a)
        n = n / np.linalg.norm(n)
        if abs(n[1]) < 0.4:      # floor normal must be mostly vertical
            continue
        d = -float(n @ a)
        inl = np.abs(pts @ n + d) < tol
        if int(inl.sum()) > best_n:
            best, best_n = inl, int(inl.sum())`},
 {key:'rules',sn:'Fall?',n:'Stand · sit · fall',file:'fall_follow.py · Follower',title:'Decide: standing, sitting or fallen',text:'Standing: hips about 0.9 m up. Sitting: hips at chair height with the thighs level. Fallen: shoulders and hips under 0.5 m for about a second. A fall always wins, and every person in view is checked, after one run where it watched a bystander.',chips:['lying below 0.50 m','fall caught in about 1.5 s','couch and bed do not count'],plain:`[  6.46] GREET
[ 26.70] SIT
FALL: {"track": 4, "distance_m": 1.41, "kind": "FALL", "source": "g1"}
[ 47.99] RECOVERED: track 4 is up again`},
 {key:'voice',sn:'Voice',n:'Voice + light',file:'voice worker',title:'Speak and turn the light red',text:'English clips made on my Mac and played through the G1 speaker, because its built-in voice is Chinese. One background worker handles the voice and the head light, so the control loop never waits.',chips:['PlayStream','LedControl','fall interrupts everything'],plain:`[voice] greet1: "Hi, this is Grace. It is nice to meet you."
[voice] sit1:   "Glad you are rested in the chair."
[voice] fall:   "Are you okay? Grace is here to help you."
[led]   LedControl(255, 0, 0)
[voice] loop1:  "Help is on the way."
[voice] loop2:  "I am coming to you now."
[voice] loop3:  "I am contacting your care circle."
[voice] ok:     "Glad you are okay."
[led]   LedControl(0, 0, 0)`},
 {key:'follow',sn:'Walk to',n:'Where to walk',file:'fall_follow.py · Follower',title:'Work out the walk command',text:'After a fall: walk toward the person at 0.15 m/s, turning to face them, and stop where they are still in the camera view. With the robot standing, that came out at 1.7 m. Distance comes from depth at the torso.',chips:['0.15 m/s','stop at 1.7 m','falls seen at 2.4 to 2.7 m'],plain:`FALL: {"track": 12, "distance_m": 2.59, "kind": "FALL", "source": "g1"}
[ 96.43] SEND Move(0.15, 0.00, 0.03)  FALL_GO: to 1.7 m
[ 99.65] SEND Move(0.15, 0.00, 0.06)  FALL_GO: to 1.7 m
[100.28] SEND Move(0.12, 0.00, -0.03)  FALL_GO: to 1.7 m
[100.81] SEND Move(0.00, 0.00, 0.01)  WITH_PERSON: at 1.7 m
[107.13] RECOVERED: track 12 is up again

SetVelocity reply codes over the run: {0: 477}  (0 = accepted)`},
 {key:'driver',sn:'Driver',n:'G1 driver',file:'fall_follow.py · G1Link',title:'The G1 driver: the only part that is new',text:'It turns move and stop into Unitree commands. Nothing is sent unless I add --armed. Each command lasts one second, so the robot stops by itself if the program or the cable dies. It never walks backwards.',chips:['dry run by default','1 s per command','speed capped'],code:`def move(self, vx, vyaw):
    if not self.armed:
        return
    # never backwards: it cannot see behind
    vx = 0.0 if self.turn_only else clamp(float(vx), 0.0, self.vx_max)
    vyaw = clamp(float(vyaw), -self.vyaw_max, self.vyaw_max)
    code = self.loco.SetVelocity(vx, 0.0, vyaw, 1.0)
    if code:
        print(f"SetVelocity(...) returned code {code}", flush=True)

def stop(self):
    if not self.armed:
        return
    self.loco.StopMove()`},
 {key:'loco',sn:'G1 walk',n:'G1 walking controller',file:'Unitree G1 · walking service',title:'The robot\'s own walking controller',text:'Unitree\'s controller keeps the balance and takes the steps. It only obeys walk commands in walk mode. This is where the afternoon went: four wrong modes before the right one.',chips:['3102 debug','0 zero torque','4 locked stand','801 running','500 walk'],plain:`error 3102   debug mode: walking controller is off
             fix: power the robot off and on
mode 0       zero torque: motors are limp
             fix: stand it up with the remote
mode 4       locked standing: balances, ignores walking
mode 801     Running Mode: command sent, no steps
             fix: switch to walk mode with the remote
mode 500     walk mode: the same command moves the robot

G1 LocoClient (read only): GetFsmId -> 500
SetVelocity reply codes over the run: {0: 477}`},
 {key:'view',sn:'Live view',n:'Live view',file:'--stream 8080',title:'Watch what the robot sees',text:'The annotated camera view, with boxes, state and distance, streams to a browser on my Mac while the program runs.',chips:['about 10 fps','does not slow the robot'],plain:`python3 fall_follow.py --robot g1 --iface eth0 \\
    --fall-only --seconds 1800 --stream 8080

stream: http://<robot ip>:8080  (MJPEG, about 10 fps)`},
 {key:'next',sn:'Listen',n:'Next: listen',file:'not built yet',title:'Next: a companion you can talk to',text:'Today Grace only speaks. Next I would let the person answer: the G1 microphones, Whisper for speech to text, a language model for the reply, then the same voice worker.',chips:['Whisper','language model','care plan as context','not built yet'],plain:`microphone array on the G1 head
  -> Whisper: speech to text
  -> language model: decides the reply,
     with the care plan as context
  -> voice worker: speaks through the G1

"Are you able to move?"  ->  "No, my leg hurts."
  -> tell the care circle what the person said`}];
function initG1LiveArch(){
  const host=$('#gaCv');if(!host)return;
  const v=makeView(host,{env:true,fov:30});const sc=v.addLayer('main').scene;sc.environment=v.envTex;
  const dark=isDark();
  sc.add(new THREE.HemisphereLight(0xffffff,0x9aa5a0,1.0));
  const key=new THREE.DirectionalLight(0xffffff,1.5);key.position.set(3,9,7);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8});sc.add(key);
  box(10.2,0.08,7.6,M(dark?0x1a2329:0xe4ebe8,{roughness:.9}),sc,0,-0.04,0.9,0.03);
  const POS={cam:[-3.6,-1.4],pose:[-1.2,-1.4],floor:[1.2,-1.4],rules:[3.6,-1.4],voice:[3.6,1.4],follow:[1.2,1.4],driver:[-1.2,1.4],loco:[-3.6,1.4],view:[3.6,3.6],next:[1.2,3.6]};
  const ORDER=GAS.map(s=>s.key);
  const plM=M(dark?0x26323b:0xffffff,{roughness:.45}),metal=M(0x8a949c,{metalness:.7,roughness:.35}),dk=M(0x15191d,{roughness:.4}),actM=new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:1.2});
  const st={};let sel='cam';
  GAS.forEach((s,i)=>{const[x,z]=POS[s.key];const g=grp(sc,x,0,z);cyl(0.55,0.6,0.1,plM,g,0,0.05,0,40);
    const hl=new THREE.Mesh(new THREE.TorusGeometry(0.6,0.022,8,60),actM);hl.rotation.x=PI/2;hl.position.y=0.1;hl.visible=false;g.add(hl);
    const lb=tag(`<i>${i+1}</i><b>${s.n}</b><em>${s.sn}</em>`,'lbl st');lb.element.tabIndex=0;lb.element.setAttribute('role','button');lb.element.setAttribute('aria-label','Show details for '+s.n);lb.position.set(0,s.key==='loco'?1.5:1.1,0);g.add(lb);
    const go=()=>show(s.key);lb.element.addEventListener('click',go);lb.element.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go();}});
    st[s.key]={g,lb,hl};});
  /* props */
  {const g=st.cam.g;cyl(0.02,0.02,0.4,metal,g,0,0.3,0,12);const c=grp(g,0,0.56,0);c.rotation.set(0.5,PI/2,0,'YXZ');box(0.36,0.1,0.1,dk,c,0,0,0,0.03);for(const x of[-0.11,0,0.11]){const l=cyl(0.026,0.026,0.02,M(0x163447,{emissive:0x2a7fb0,emissiveIntensity:.8}),c,x,0,0.055,16);l.rotation.x=PI/2;}}
  {const g=st.pose.g;const c=document.createElement('canvas');c.width=256;c.height=192;const x=c.getContext('2d');x.fillStyle='#1d2730';x.fillRect(0,0,256,192);x.strokeStyle='#2fbf8f';x.lineWidth=5;x.lineCap='round';
   const seg=(a,b)=>{x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke();};seg([128,50],[128,105]);seg([100,62],[156,62]);seg([100,62],[92,100]);seg([156,62],[164,100]);seg([128,105],[112,160]);seg([128,105],[144,160]);x.fillStyle='#2fbf8f';x.beginPath();x.arc(128,34,12,0,7);x.fill();x.strokeStyle='#ff6a4d';x.lineWidth=3;x.strokeRect(78,14,100,160);
   const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;cyl(0.02,0.02,0.3,metal,g,0,0.25,0,12);box(0.7,0.52,0.04,dk,g,0,0.66,0,0.02);const scr=new THREE.Mesh(new THREE.PlaneGeometry(0.64,0.46),new THREE.MeshBasicMaterial({map:tx}));scr.position.set(0,0.66,0.022);g.add(scr);}
  {const g=st.floor.g;const pl=new THREE.Mesh(new THREE.PlaneGeometry(0.8,0.6,8,6),new THREE.MeshBasicMaterial({color:GREEN,wireframe:true,transparent:true,opacity:.8}));pl.rotation.x=-PI/2+0.25;pl.position.y=0.3;g.add(pl);for(let i=0;i<14;i++)sph(0.018,actM,g,(Math.sin(i*2.4))*0.34,0.3+Math.cos(i*2.4)*0.06+0.012,(Math.cos(i*1.7))*0.24);}
  const LT=[];{const g=st.rules.g;[[GREEN,-0.26],[0x4f8fd0,0],[0xff3b30,0.26]].forEach(([c,x])=>{const m=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.15,transparent:true,opacity:.5});cyl(0.02,0.02,0.3,metal,g,x,0.25,0,10);sph(0.1,m,g,x,0.48,0);LT.push(m);});}
  const spkRing=new THREE.MeshStandardMaterial({color:GREEN,emissive:GREEN,emissiveIntensity:1.4});
  {const g=st.voice.g;const b=box(0.36,0.5,0.3,dk,g,0,0.36,0,0.05);const c1=cyl(0.1,0.1,0.02,metal,g,0,0.44,0.155,24);c1.rotation.x=PI/2;const c2=cyl(0.06,0.06,0.02,metal,g,0,0.24,0.155,24);c2.rotation.x=PI/2;const r=new THREE.Mesh(new THREE.TorusGeometry(0.21,0.02,8,40),spkRing);r.rotation.x=PI/2;r.position.y=0.64;g.add(r);}
  const arrow=grp(st.follow.g,0,0.4,0);{const sh=cyl(0.035,0.035,0.5,M(AMBER,{emissive:AMBER,emissiveIntensity:.5}),arrow,-0.1,0,0,12);sh.rotation.z=PI/2;const hd=mesh(new THREE.ConeGeometry(0.11,0.24,16),M(AMBER,{emissive:AMBER,emissiveIntensity:.5}),arrow,-0.42,0,0);hd.rotation.z=PI/2;}
  const drvLed=new THREE.MeshStandardMaterial({color:AMBER,emissive:AMBER,emissiveIntensity:.3});
  {const g=st.driver.g;box(0.6,0.3,0.42,M(dark?0x34424c:0xdfe6ea,{roughness:.4}),g,0,0.27,0,0.05);box(0.1,0.03,0.02,drvLed,g,0.18,0.36,0.215);box(0.3,0.02,0.02,dk,g,-0.1,0.3,0.215);}
  const mini=makeG1(v.envTex);mini.root.scale.setScalar(0.62);mini.root.position.y=0.1;mini.root.rotation.y=PI/2;st.loco.g.add(mini.root);
  const badRing=new THREE.Mesh(new THREE.TorusGeometry(0.6,0.03,8,60),new THREE.MeshStandardMaterial({color:0xff3b30,emissive:0xff3b30,emissiveIntensity:1.5,transparent:true,opacity:0}));badRing.rotation.x=PI/2;badRing.position.y=0.11;st.loco.g.add(badRing);
  {const g=st.view.g;box(0.5,0.03,0.34,dk,g,0,0.13,0.05,0.01);const s2=box(0.5,0.32,0.02,M(0x2a7fb0,{emissive:0x2a7fb0,emissiveIntensity:.5}),g,0,0.3,-0.13,0.01);s2.rotation.x=-0.2;}
  /* links */
  const P3=k=>new V3(POS[k][0],0,POS[k][1]);
  const link=(a,b,h=0.3)=>{const A=P3(a),Bv=P3(b),d=Bv.clone().sub(A).normalize();const p0=A.clone().addScaledVector(d,0.66).setY(0.2),p2=Bv.clone().addScaledVector(d,-0.66).setY(0.2);const p1=p0.clone().add(p2).multiplyScalar(0.5).setY(0.2+h);const c=new THREE.QuadraticBezierCurve3(p0,p1,p2);c.L=c.getLength();return c;};
  const tubeOf=(c,col,op,r=0.018)=>sc.add(new THREE.Mesh(new THREE.TubeGeometry(c,40,r,8,false),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:op,depthWrite:false})));
  const C={cp:link('cam','pose'),pf:link('pose','floor'),fr:link('floor','rules'),rv:link('rules','voice'),rf:link('rules','follow',0.5),fd:link('follow','driver'),dl:link('driver','loco'),vw:link('rules','view',0.2)};
  tubeOf(C.cp,GREEN,.5);tubeOf(C.pf,GREEN,.5);tubeOf(C.fr,GREEN,.5);tubeOf(C.rv,0xff6a4d,.5);tubeOf(C.rf,AMBER,.55);tubeOf(C.fd,AMBER,.55);tubeOf(C.dl,AMBER,.55);tubeOf(C.vw,0x9aa5a0,.35,0.01);C.nv=link('next','voice',0.25);tubeOf(C.nv,0x4f8fd0,.45,0.012);
  {const g=st.next.g;cyl(0.02,0.02,0.34,metal,g,0,0.27,0,12);const m=mesh(new THREE.CapsuleGeometry(0.07,0.12,6,16),M(0x4f8fd0,{roughness:.35}),g,0,0.54,0);for(const r of[0.16,0.24]){const w=new THREE.Mesh(new THREE.TorusGeometry(r,0.012,6,30,PI),new THREE.MeshBasicMaterial({color:0x4f8fd0,transparent:true,opacity:.7}));w.position.set(0,0.54,0);w.rotation.z=PI;g.add(w);}}
  const pg=new THREE.SphereGeometry(1,12,8),PM={};
  for(const[k,c]of Object.entries({g:GREEN,a:AMBER,r:0xff3b30,c:0xff6a4d,x:0x9aa5a0,b:0x4f8fd0}))PM[k]=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:k==='x'?0.3:2});
  const live=[],pool=[];
  const send=(path,col,spd,size,onEnd)=>{let m=pool.pop();if(!m){m=new THREE.Mesh(pg,PM[col]);sc.add(m);}m.material=PM[col];m.visible=true;m.scale.setScalar(size);m.position.copy(path[0].getPointAt(0));live.push({m,path,i:0,u:0,spd,onEnd});};
  /* dry run or armed, and the robot mode */
  const armB=$('#gaArm'),stEl=$('#gaSt'),mBtns=[...document.querySelectorAll('#gaStage [data-m]')];
  let armed=false,mode='walk',bad=0,walkG=0,ph=0;
  const MSG={debug:'error 3102: debug mode. The walking controller is off, so the command is ignored.',zero:'mode 0: zero torque. The motors are limp, so the robot cannot step.',run:'mode 801: Running Mode. The command was sent, but the robot took no steps.',lock:'mode 4: locked standing. It balances in place and ignores walk commands.',walk:'mode 500: walk mode. All 477 commands accepted, and the G1 walks to the person at 0.15 m/s.'};
  const upd=()=>{armB.textContent=armed?'Armed':'Dry run';armB.setAttribute('aria-pressed',armed);mBtns.forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===mode));
    stEl.textContent=armed?MSG[mode]:'Dry run: commands are printed, not sent. Nothing reaches the robot.';stEl.dataset.s=!armed?'dry':mode==='walk'?'':'bad';};
  armB.addEventListener('click',()=>{armed=!armed;upd();});
  mBtns.forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.m;if(!armed)armed=true;upd();show('loco');}));
  upd();
  /* panel */
  const cF=$('#gaFile'),cT=$('#gaTitle'),cX=$('#gaText'),cC=$('#gaChips'),cCode=$('#gaCode');
  function show(k){sel=k;const s=GAS.find(z=>z.key===k);cF.textContent=s.file;cT.textContent=s.title;cX.textContent=s.text;cC.innerHTML=s.chips.map(c=>`<span>${c}</span>`).join('');
    if(s.code)cCode.innerHTML=hlPy(s.code);else cCode.textContent=s.plain||'';cCode.parentElement.scrollTop=0;
    for(const z of ORDER){st[z].lb.element.classList.toggle('on',z===k);st[z].hl.visible=z===k;}}
  $('#gaPrev').addEventListener('click',()=>show(ORDER[(ORDER.indexOf(sel)-1+ORDER.length)%ORDER.length]));
  $('#gaNext').addEventListener('click',()=>show(ORDER[(ORDER.indexOf(sel)+1)%ORDER.length]));
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),cvs=v.renderer.domElement;let dn=null;
  cvs.addEventListener('pointerdown',e=>{dn=[e.clientX,e.clientY];});
  cvs.addEventListener('pointerup',e=>{if(!dn)return;const mv=Math.hypot(e.clientX-dn[0],e.clientY-dn[1]);dn=null;if(mv>6)return;
    const r=cvs.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,v.camera);
    let best=null,bd=1e9;for(const k of ORDER){const h=ray.intersectObject(st[k].g,true)[0];if(h&&h.distance<bd){bd=h.distance;best=k;}}if(best)show(best);});
  show('cam');
  const tgt=new V3(0,0.2,0.55);v.controls.target.copy(tgt);v.controls.minPolarAngle=0.35;v.controls.maxPolarAngle=1.2;v.controls.minAzimuthAngle=-0.9;v.controls.maxAzimuthAngle=0.9;
  v.onResize=(wd,ht)=>{const a=wd/ht,d=Math.max(11.5,5.6/(0.268*a));v.camera.position.copy(tgt).add(new V3(0,0.74,0.68).normalize().multiplyScalar(d));v.controls.update();};v.fit();
  let tG=0,tA=0,tV=0,tW=0;
  v.update=(dt,t)=>{
    const fall=(t%14)>5;
    if((tG+=dt)>0.3){tG=0;send([C.cp,C.pf,C.fr],'g',2.2,0.045);}
    if((tW+=dt)>1.1){tW=0;send([C.vw],'x',1.4,0.035);send([C.nv],'b',1.2,0.035);}
    if(fall){if((tV+=dt)>1.3){tV=0;send([C.rv],'c',1.6,0.05);}
      if((tA+=dt)>0.16){tA=0;send([C.rf,C.fd],'a',2.6,0.035,()=>{if(!armed)return;send([C.dl],'a',2.6,0.035,()=>{if(mode!=='walk')bad=1;});});}}
    for(let i=live.length-1;i>=0;i--){const p=live[i];p.u+=dt*p.spd/p.path[p.i].L;
      while(p.u>=1&&p.i<p.path.length){p.u-=1;p.i++;if(p.i<p.path.length)p.u*=p.path[p.i-1].L/p.path[p.i].L;}
      if(p.i>=p.path.length){p.m.visible=false;pool.push(p.m);live.splice(i,1);p.onEnd&&p.onEnd();continue;}
      p.m.position.copy(p.path[p.i].getPointAt(Math.min(1,p.u)));}
    LT[0].emissiveIntensity=fall?0.1:1.2;LT[0].opacity=fall?0.4:0.95;LT[1].emissiveIntensity=0.1;LT[2].emissiveIntensity=fall?1.5:0.1;LT[2].opacity=fall?0.95:0.4;
    const red=fall?0xff3b30:GREEN;spkRing.color.setHex(red);spkRing.emissive.setHex(red);
    arrow.visible=fall;drvLed.emissiveIntensity=fall&&armed?(Math.sin(t*60)>0?2.2:0.4):0.2;
    bad=Math.max(0,bad-dt*2.5);badRing.material.opacity=bad;
    const walking=fall&&armed&&mode==='walk';walkG+=((walking?1:0)-walkG)*(1-Math.exp(-dt*5));ph+=dt*3.4*(walkG>0.02?1:0);
    const limp=mode==='zero'||mode==='debug';
    applyG1(mini,limp?G({cr:0.2,lean:0.28,nk:0.5,swing:0}):GSTAND,reduce?0:ph,walkG);
    mini.glow.color.setHex(red);mini.glow.emissive.setHex(red);
  };
}
for(const f of[initG1Live,initG1LiveArch,initNori,initNoriModeInfo,initNoriNums,initNoriJetson,initNoriArch,initPlan,initEquip,initSim,initBuild,initArch,initFollow,initG1,initGuiClips,initSync,initCamera,initStudio,initWifi,initArchViewer,initTeleop,initMap]){try{f();}catch(e){console.error(f.name,e);}}
requestAnimationFrame(loop);
