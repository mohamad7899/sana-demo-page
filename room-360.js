(() => {
"use strict";
const main=document.querySelector("main");
if(!main||main.dataset.sdSpherical==="1")return;
const hero=main.querySelector(".hero-section");
const dashboard=main.querySelector("#dashboard");
const speed=main.querySelector("#speed-test");
if(!dashboard)return;
main.dataset.sdSpherical="1";
document.body.classList.add("sd-spherical-active");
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
/* Panels stay inside the rotating 3D world so orbiting cards follow the globe. */
const autoBtn=stage.querySelector(".sd-world-auto");
let yaw=0,pitch=0,targetYaw=0,targetPitch=0,drag=false,lastX=0,lastY=0,lastT=0,vx=0,vy=0,auto=true;
let raf=0,last=performance.now(),renderer=null,scene=null,camera=null,planet=null,resizeObserver=null,keyLight=null,violetLight=null,rimLight=null;
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
if(reduced){auto=false;autoBtn.textContent="شروع چرخش";autoBtn.setAttribute("aria-pressed","false");}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function layout(){
 const grid=dashboard.querySelector(".dashboard-grid");
 const cards=grid?[...grid.querySelectorAll(".dashboard-card")]:[];
 const count=cards.length;
 const radius=445;
 const focal=Math.max(500,viewport.clientHeight/(2*Math.tan(21*Math.PI/180)));
 stage.style.setProperty("--sd-world-radius",radius+"px");
 stage.style.setProperty("--sd-camera-focal",focal+"px");
 /* Arrange the cards across the visible front hemisphere in two staggered latitude bands.
    As the globe turns, these same cards travel around the sphere and disappear behind it. */
 const longitudes=[-0.96,-0.32,0.32,0.96];
 const latitudes=[0.34,-0.34];
 cards.forEach((card,index)=>{
  const col=index%4,row=Math.floor(index/4)%2;
  card.dataset.orbitLon=String(longitudes[col]);
  card.dataset.orbitLat=String(latitudes[row]);
 });
 if(camera){camera.position.set(0,0,focal);camera.aspect=viewport.clientWidth/Math.max(1,viewport.clientHeight);camera.updateProjectionMatrix();}
}
function applyRotation(){
 world.style.transform="rotateX("+pitch+"rad) rotateY("+yaw+"rad)";
}
async function init3D(){
 const canvas=stage.querySelector("canvas");
 try{
  const T=await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
  renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.setSize(viewport.clientWidth,viewport.clientHeight,false);
  renderer.setClearColor(0x020817,0);
  scene=new T.Scene();
  camera=new T.PerspectiveCamera(42,viewport.clientWidth/Math.max(1,viewport.clientHeight),.1,5000);
  const focal=Math.max(500,viewport.clientHeight/(2*Math.tan(21*Math.PI/180)));
  camera.position.set(0,0,focal);
  const globe=new T.Group();scene.add(globe);planet=globe;
  const core=new T.Mesh(
   new T.SphereGeometry(430,128,96),
   new T.MeshPhongMaterial({color:0x1265a0,emissive:0x082b58,emissiveIntensity:.75,specular:0x8beaff,shininess:85})
  );
  globe.add(core);
  const wire=new T.Mesh(
   new T.SphereGeometry(434,48,36),
   new T.MeshBasicMaterial({color:0x36e5ff,wireframe:true,transparent:true,opacity:.22})
  );globe.add(wire);
  const atmosphere=new T.Mesh(
   new T.SphereGeometry(458,64,48),
   new T.MeshBasicMaterial({color:0x159dff,transparent:true,opacity:.13,side:T.BackSide,blending:T.AdditiveBlending,depthWrite:false})
  );globe.add(atmosphere);
  const equator=new T.Mesh(new T.TorusGeometry(470,3,12,240),new T.MeshBasicMaterial({color:0x37eaff,transparent:true,opacity:.72}));
  equator.rotation.x=Math.PI/2.35;globe.add(equator);
  const ringGroup=new T.Group();globe.add(ringGroup);
  for(let n=0;n<3;n++){
   const ring=new T.Mesh(new T.TorusGeometry(520+n*36,1.8,8,240),new T.MeshBasicMaterial({color:n===1?0xa17aff:0x23dfff,transparent:true,opacity:.55}));
   ring.rotation.x=.45+n*.43;ring.rotation.y=.3+n*.72;ringGroup.add(ring);
  }
  const starPositions=[];
  for(let n=0;n<2600;n++){
   const radius=950+Math.random()*1800,theta=Math.random()*Math.PI*2,phi=Math.acos(2*Math.random()-1);
   starPositions.push(radius*Math.sin(phi)*Math.cos(theta),radius*Math.sin(phi)*Math.sin(theta),radius*Math.cos(phi));
  }
  const starGeometry=new T.BufferGeometry();
  starGeometry.setAttribute("position",new T.Float32BufferAttribute(starPositions,3));
  const stars=new T.Points(starGeometry,new T.PointsMaterial({color:0xc9f6ff,size:2.5,transparent:true,opacity:.9,sizeAttenuation:true}));
  scene.add(stars);
  const ambient=new T.AmbientLight(0x9ccaff,1.35);scene.add(ambient);
  const cyan=new T.PointLight(0x22dcff,1900,2600);cyan.position.set(620,420,700);scene.add(cyan);
  const violet=new T.PointLight(0x875bff,1550,2600);violet.position.set(-650,-350,-600);scene.add(violet);
  const white=new T.PointLight(0xc6f8ff,900,1900);white.position.set(0,650,450);scene.add(white);
  resizeObserver=new ResizeObserver(()=>{
   if(!renderer)return;
   const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);
   renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  });
  resizeObserver.observe(viewport);
  stage.dataset.webgl="ready";
 }catch(error){
  console.error("SanaDemo WebGL initialization failed:",error);
  stage.dataset.webgl="error";
  const status=stage.querySelector(".sd-world-status");
  if(status)status.textContent="● موتور سه‌بعدی بارگذاری نشد";
 }
}
function frame(now){
 const dt=Math.min((now-last)/1000,.04);last=now;
 if(!drag){if(auto)targetYaw+=dt*.075;else targetYaw+=vx*dt*60;targetPitch=clamp(targetPitch+vy*dt*60,-1.48,1.48);vx*=Math.pow(.94,dt*60);vy*=Math.pow(.94,dt*60);}
 yaw+=(targetYaw-yaw)*Math.min(1,dt*6);pitch+=(targetPitch-pitch)*Math.min(1,dt*6);applyRotation();
 const seconds=now*.001;
 cardMotion.forEach(({card,index,phase,baseZ})=>{
  if(card.matches(":hover")||card.dataset.pointerTilt==="1")return;
  const wave=seconds*0.72+phase;
  const rx=Math.sin(wave*.83)*3.2+Math.sin(yaw*.3+phase)*1.4;
  const ry=Math.cos(wave*.71)*5.5+Math.sin(yaw*.55+phase)*2.1;
  const z=baseZ+Math.sin(wave)*13;
  const lift=Math.sin(wave*1.1)*5;
  card.style.setProperty("--sd-rx",rx.toFixed(2)+"deg");
  card.style.setProperty("--sd-ry",ry.toFixed(2)+"deg");
  card.style.setProperty("--sd-z",z.toFixed(1)+"px");
  card.style.setProperty("--sd-float-y",lift.toFixed(1)+"px");
  const lon=Number(card.dataset.orbitLon||0),lat=Number(card.dataset.orbitLat||0);
  const orbitRadius=Number(stage.style.getPropertyValue("--sd-world-radius"))||445;
  card.style.setProperty("--sd-orbit-transform","translate(-50%,-50%) rotateY("+lon+"rad) rotateX("+(-lat)+"rad) translateZ("+(orbitRadius+Math.sin(wave)*3)+"px) rotateX("+rx+"deg) rotateY("+ry+"deg)");
 });
 if(renderer&&scene&&camera){
  planet.rotation.y=yaw;planet.rotation.x=pitch;
  
  
  
  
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
const cardMotion=[...tiltCards].map((card,index)=>({card,index,phase:index*0.91,baseZ:12+(index%3)*7}));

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
   card.dataset.pointerTilt="1";card.classList.add("is-tilting");
  });
  const reset=()=>{
   card.style.setProperty("--sd-rx","0deg");
   card.style.setProperty("--sd-ry","0deg");
   card.style.setProperty("--sd-lx","50%");
   card.style.setProperty("--sd-ly","0%");
   card.dataset.pointerTilt="0";card.classList.remove("is-tilting");
  };
  card.addEventListener("pointerleave",reset);
  card.addEventListener("pointercancel",reset);
 });
}

})();