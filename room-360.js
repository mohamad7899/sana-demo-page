(() => {
"use strict";
const main=document.querySelector("main");
if(!main||main.dataset.sdSpherical==="1")return;
const hero=main.querySelector(".hero-section");
const dashboard=main.querySelector("#dashboard");
const speed=main.querySelector("#speed-test");
if(!dashboard)return;
main.dataset.sdSpherical="1";
const stage=document.createElement("div");
stage.className="sd-universe";
stage.innerHTML=`
 <div class="sd-universe-hud"><span class="sd-universe-label">SANADEMO • 360° DIGITAL UNIVERSE</span><span class="sd-universe-help">برای دیدن بخش‌های دیگر، کره را در هر جهت بچرخان</span></div>
 <div class="sd-universe-viewport" tabindex="0" role="application" aria-label="وب‌سایت کروی سه‌بعدی؛ با ماوس یا لمس در همه جهت‌ها بچرخان">
  <canvas class="sd-universe-canvas" aria-hidden="true"></canvas>
  <div class="sd-universe-world">
   <div class="sd-universe-planet-label">SanaDemo</div>
   <div class="sd-universe-panels"></div>
  </div>
 </div>
 <div class="sd-universe-controls"><button type="button" class="sd-world-auto" aria-pressed="true">توقف چرخش</button><button type="button" class="sd-world-home">نمای آغازین</button><span class="sd-world-status">● جهان زنده فعال است</span></div>`;
const panels=stage.querySelector(".sd-universe-panels");
const panelDefs=[
 {el:dashboard,name:"داشبورد",lon:0,lat:0,cls:"sd-world-panel-dashboard"},
 ...(speed?[{el:speed,name:"آزمایشگاه سرعت اینترنت",lon:-1.35,lat:0,cls:"sd-world-panel-speed"}]:[])
];
main.insertBefore(stage,hero||dashboard);
if(hero)hero.remove();
panelDefs.forEach((p,i)=>{
 const panel=document.createElement("section");
 panel.className="sd-world-panel "+p.cls;
 panel.setAttribute("aria-label",p.name);
 panel.dataset.lon=String(p.lon);panel.dataset.lat=String(p.lat);
 panel.appendChild(p.el);
 panels.appendChild(panel);
});
const hidden=main.querySelector("#home-cms-extra");
if(hidden)panels.appendChild(hidden);
const viewport=stage.querySelector(".sd-universe-viewport"),world=stage.querySelector(".sd-universe-world");
const autoBtn=stage.querySelector(".sd-world-auto");
let yaw=0,pitch=0,targetYaw=0,targetPitch=0,drag=false,lastX=0,lastY=0,lastT=0,vx=0,vy=0,auto=true;
let raf=0,last=performance.now(),renderer=null,scene=null,camera=null,planet=null,resizeObserver=null,keyLight=null,violetLight=null,rimLight=null;
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
if(reduced){auto=false;autoBtn.textContent="شروع چرخش";autoBtn.setAttribute("aria-pressed","false");}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function layout(){
 const radius=Math.max(690,Math.min(980,innerWidth*.78));
 stage.style.setProperty("--sd-world-radius",radius+"px");
 [...panels.children].filter(x=>x.classList.contains("sd-world-panel")).forEach(p=>{
  const lon=+p.dataset.lon,lat=+p.dataset.lat;
  p.style.transform="translate(-50%,-50%) rotateY("+lon+"rad) rotateX("+(-lat)+"rad) translateZ("+radius+"px)";
 });
}
function applyRotation(){
 world.style.transform="rotateX("+pitch+"rad) rotateY("+yaw+"rad)";
}
function init3D(){
 const canvas=stage.querySelector("canvas"),script=document.createElement("script");
 script.src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
 script.onload=()=>{
  const T=window.THREE;if(!T)return;
  try{
   renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
   renderer.setSize(viewport.clientWidth,viewport.clientHeight,false);
   scene=new T.Scene();camera=new T.PerspectiveCamera(48,viewport.clientWidth/viewport.clientHeight,.1,3500);camera.position.z=1300;
   planet=new T.Group();scene.add(planet);
   planet.add(new T.Mesh(new T.SphereGeometry(520,96,72),new T.MeshPhongMaterial({color:0x102e69,emissive:0x071633,shininess:70,transparent:true,opacity:.88})));
   planet.add(new T.Mesh(new T.SphereGeometry(524,56,42),new T.MeshBasicMaterial({color:0x14dfff,wireframe:true,transparent:true,opacity:.2})));
   planet.add(new T.Mesh(new T.SphereGeometry(545,64,48),new T.MeshBasicMaterial({color:0x258cff,transparent:true,opacity:.065,side:T.BackSide})));
   for(let i=0;i<5;i++){const ring=new T.Mesh(new T.TorusGeometry(620+i*30,1.5,8,200),new T.MeshBasicMaterial({color:i%2?0x8866ff:0x20dfff,transparent:true,opacity:.36}));ring.rotation.x=.38+i*.31;ring.rotation.y=i*.62;planet.add(ring);}
   const starGeo=new T.BufferGeometry(),pts=[];
   for(let i=0;i<2400;i++)pts.push((Math.random()-.5)*3000,(Math.random()-.5)*2100,(Math.random()-.5)*2200-300);
   starGeo.setAttribute("position",new T.Float32BufferAttribute(pts,3));
   const starField=new T.Points(starGeo,new T.PointsMaterial({color:0xb8efff,size:1.65,transparent:true,opacity:.78, sizeAttenuation:true}));
   scene.add(starField);
   const dustGeo=new T.BufferGeometry(),dust=[];
   for(let i=0;i<850;i++)dust.push((Math.random()-.5)*1850,(Math.random()-.5)*1250,(Math.random()-.5)*1200-180);
   dustGeo.setAttribute("position",new T.Float32BufferAttribute(dust,3));
   const dustField=new T.Points(dustGeo,new T.PointsMaterial({color:0x55cfff,size:2.8,transparent:true,opacity:.34,sizeAttenuation:true}));
   scene.add(dustField);
   const orbitGroup=new T.Group();scene.add(orbitGroup);
   for(let i=0;i<3;i++){
    const orbit=new T.Mesh(new T.TorusGeometry(700+i*42,1.3,8,220),new T.MeshBasicMaterial({color:i===1?0x9b70ff:0x20dfff,transparent:true,opacity:.22}));
    orbit.rotation.x=.45+i*.38;orbit.rotation.y=.35+i*.72;orbitGroup.add(orbit);
   }
   scene.add(new T.AmbientLight(0x789bff,1.15));
   keyLight=new T.PointLight(0x1be4ff,2100,2600);keyLight.position.set(700,400,650);scene.add(keyLight);
   violetLight=new T.PointLight(0x7655ff,1500,2800);violetLight.position.set(-700,-300,-500);scene.add(violetLight);
   rimLight=new T.PointLight(0x38aaff,1250,2200);rimLight.position.set(0,650,-700);scene.add(rimLight);
   const glowShell=new T.Mesh(new T.SphereGeometry(558,64,48),new T.MeshBasicMaterial({color:0x168dff,transparent:true,opacity:.045,side:T.BackSide,blending:T.AdditiveBlending,depthWrite:false}));
   planet.add(glowShell);
   resizeObserver=new ResizeObserver(()=>{if(!renderer)return;const w=viewport.clientWidth,h=viewport.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();});resizeObserver.observe(viewport);
  }catch(e){console.warn("3D engine unavailable; CSS globe background retained.",e);}
 };
 script.onerror=()=>console.warn("Three.js CDN unavailable; CSS fallback retained.");
 document.head.appendChild(script);
}
function frame(now){
 const dt=Math.min((now-last)/1000,.04);last=now;
 if(!drag){if(auto)targetYaw+=dt*.075;else targetYaw+=vx*dt*60;targetPitch=clamp(targetPitch+vy*dt*60,-1.48,1.48);vx*=Math.pow(.94,dt*60);vy*=Math.pow(.94,dt*60);}
 yaw+=(targetYaw-yaw)*Math.min(1,dt*6);pitch+=(targetPitch-pitch)*Math.min(1,dt*6);applyRotation();
 if(renderer&&scene&&camera){
  planet.rotation.y=yaw*.22+now*.000025;planet.rotation.x=pitch*.22;
  if(keyLight)keyLight.position.set(700+Math.sin(now*.00045)*180,400+Math.cos(now*.00032)*130,650);
  if(violetLight)violetLight.position.set(-700+Math.cos(now*.00028)*160,-300+Math.sin(now*.00038)*140,-500);
  if(rimLight)rimLight.intensity=1050+Math.sin(now*.0011)*220;
  if(scene.children.length>0){
   const dustNode=scene.children.find(o=>o.isPoints&&o.material&&o.material.size>2);
   if(dustNode)dustNode.rotation.y=now*.000012;
   const orbitNode=scene.children.find(o=>o.isGroup);
   if(orbitNode){orbitNode.rotation.y=now*.000035;orbitNode.rotation.x=.18+Math.sin(now*.00018)*.08;}
  }
  renderer.render(scene,camera);
 }
 raf=requestAnimationFrame(frame);
}
function down(e){if(e.target.closest("a,button,input,textarea,select"))return;drag=true;lastX=e.clientX;lastY=e.clientY;lastT=performance.now();viewport.classList.add("dragging");viewport.setPointerCapture?.(e.pointerId);}
function move(e){if(!drag)return;const now=performance.now(),dt=Math.max(8,now-lastT),dx=e.clientX-lastX,dy=e.clientY-lastY;targetYaw+=dx*.0065;targetPitch=clamp(targetPitch+dy*.0065,-1.48,1.48);vx=dx/dt*.009;vy=dy/dt*.009;lastX=e.clientX;lastY=e.clientY;lastT=now;}
function up(){drag=false;viewport.classList.remove("dragging");}
viewport.addEventListener("pointerdown",down);viewport.addEventListener("pointermove",move);viewport.addEventListener("pointerup",up);viewport.addEventListener("pointercancel",up);
viewport.addEventListener("keydown",e=>{if(e.key==="ArrowLeft")targetYaw-=.15;if(e.key==="ArrowRight")targetYaw+=.15;if(e.key==="ArrowUp")targetPitch=clamp(targetPitch-.12,-1.48,1.48);if(e.key==="ArrowDown")targetPitch=clamp(targetPitch+.12,-1.48,1.48);});
autoBtn.addEventListener("click",()=>{auto=!auto;vx=vy=0;autoBtn.textContent=auto?"توقف چرخش":"شروع چرخش";autoBtn.setAttribute("aria-pressed",String(auto));});
stage.querySelector(".sd-world-home").addEventListener("click",()=>{targetYaw=0;targetPitch=0;vx=vy=0;});
layout();addEventListener("resize",layout);init3D();raf=requestAnimationFrame(frame);
addEventListener("pagehide",()=>{cancelAnimationFrame(raf);resizeObserver?.disconnect();renderer?.dispose();},{once:true});

/* Interactive pointer tilt for dashboard cards */
const tiltCards=main.querySelectorAll("#dashboard .dashboard-card");
if(matchMedia("(hover: hover) and (pointer: fine)").matches && !reduced){
 tiltCards.forEach(card=>{
  card.addEventListener("pointermove",e=>{
   const r=card.getBoundingClientRect();
   const x=(e.clientX-r.left)/r.width;
   const y=(e.clientY-r.top)/r.height;
   const ry=(x-.5)*18;
   const rx=(.5-y)*14;
   card.style.setProperty("--sd-rx",rx.toFixed(2)+"deg");
   card.style.setProperty("--sd-ry",ry.toFixed(2)+"deg");
   card.style.setProperty("--sd-lx",(x*100).toFixed(1)+"%");
   card.style.setProperty("--sd-ly",(y*100).toFixed(1)+"%");
   card.classList.add("is-tilting");
  });
  const reset=()=>{
   card.style.setProperty("--sd-rx","0deg");
   card.style.setProperty("--sd-ry","0deg");
   card.style.setProperty("--sd-lx","50%");
   card.style.setProperty("--sd-ly","0%");
   card.classList.remove("is-tilting");
  };
  card.addEventListener("pointerleave",reset);
  card.addEventListener("pointercancel",reset);
 });
}

})();