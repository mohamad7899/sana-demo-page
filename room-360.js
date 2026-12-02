(() => {
"use strict";
const section=document.querySelector("#dashboard");
const grid=section?.querySelector(".dashboard-grid");
if(!section||!grid||section.querySelector(".sd-globe-stage"))return;
const stage=document.createElement("div");
stage.className="sd-globe-stage";
stage.innerHTML=`
 <p class="sd-globe-instructions">🌐 دنیای SanaDemo را با موس یا انگشت بکش و از زاویه‌های مختلف تماشا کن</p>
 <div class="sd-globe-scene" tabindex="0" role="group" aria-label="محیط کروی سه‌بعدی قابل چرخش SanaDemo">
  <canvas class="sd-globe-canvas" aria-hidden="true"></canvas>
  <div class="sd-globe-shell">
   <div class="sd-globe-core"><span>✦</span><strong>SanaDemo</strong><small>LIVE DIGITAL WORLD</small></div>
   <div class="sd-globe-cards"></div>
  </div>
 </div>
 <div class="sd-globe-controls">
  <button type="button" class="sd-globe-auto" aria-pressed="true">توقف چرخش خودکار</button>
  <button type="button" class="sd-globe-reset">بازگشت به نمای اول</button>
  <span class="sd-globe-live">● جهان سه‌بعدی فعال</span>
 </div>`;
grid.parentNode.insertBefore(stage,grid);
const cardLayer=stage.querySelector(".sd-globe-cards");
const cards=[...grid.querySelectorAll(".dashboard-card")];
grid.remove();
const count=cards.length;
cards.forEach((card,index)=>{
 card.classList.add("sd-globe-card");
 cardLayer.appendChild(card);
 const y=1-2*(index+.5)/count;
 const lat=Math.asin(y);
 const lon=index*Math.PI*(3-Math.sqrt(5));
 card.dataset.lon=String(lon);
 card.dataset.lat=String(lat);
});
const scene=stage.querySelector(".sd-globe-scene");
const shell=stage.querySelector(".sd-globe-shell");
const autoButton=stage.querySelector(".sd-globe-auto");
let yaw=-.3,pitch=.12,targetYaw=yaw,targetPitch=pitch;
let velocityX=.0005,velocityY=0,dragging=false,lastX=0,lastY=0,lastTime=0,auto=true;
let raf=0,prev=performance.now(),renderer=null,world=null,camera=null,globe=null,resizeObserver=null;
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
if(reduced){auto=false;autoButton.textContent="شروع چرخش خودکار";autoButton.setAttribute("aria-pressed","false");}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function renderCards(){
 shell.style.transform="rotateX("+pitch+"rad) rotateY("+yaw+"rad)";
 cards.forEach(card=>{
  const lon=Number(card.dataset.lon),lat=Number(card.dataset.lat);
  card.style.transform="translate(-50%,-50%) rotateY("+lon+"rad) rotateX("+(-lat)+"rad) translateZ(var(--globe-radius))";
 });
}
function initThree(){
 const canvas=stage.querySelector(".sd-globe-canvas");
 const script=document.createElement("script");
 script.src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
 script.onload=()=>{
  if(!window.THREE)return;
  const T=window.THREE;
  try{
   renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));
   renderer.setSize(scene.clientWidth,scene.clientHeight,false);
   renderer.outputColorSpace=T.SRGBColorSpace;
   world=new T.Scene();
   camera=new T.PerspectiveCamera(42,scene.clientWidth/scene.clientHeight,.1,3000);
   camera.position.z=900;
   const group=new T.Group();world.add(group);globe=group;
   const sphere=new T.Mesh(new T.SphereGeometry(205,96,72),new T.MeshPhongMaterial({color:0x123b78,emissive:0x061b45,shininess:48,transparent:true,opacity:.82,wireframe:false}));
   group.add(sphere);
   const wire=new T.Mesh(new T.SphereGeometry(208,48,32),new T.MeshBasicMaterial({color:0x19dfff,wireframe:true,transparent:true,opacity:.16}));
   group.add(wire);
   const atmosphere=new T.Mesh(new T.SphereGeometry(218,64,48),new T.MeshBasicMaterial({color:0x238cff,transparent:true,opacity:.075,side:T.BackSide}));
   group.add(atmosphere);
   const ringMat=new T.MeshBasicMaterial({color:0x24dfff,transparent:true,opacity:.46});
   for(let i=0;i<3;i++){const ring=new T.Mesh(new T.TorusGeometry(265+i*28,1.25,8,180),ringMat.clone());ring.rotation.x=.55+i*.47;ring.rotation.y=i*.8;group.add(ring);}
   const starGeo=new T.BufferGeometry(),positions=[];
   for(let i=0;i<900;i++){positions.push((Math.random()-.5)*1500,(Math.random()-.5)*1050,(Math.random()-.5)*950-160);}
   starGeo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
   world.add(new T.Points(starGeo,new T.PointsMaterial({color:0x8deeff,size:1.7,transparent:true,opacity:.7})));
   world.add(new T.AmbientLight(0x7aaaff,1.5));
   const key=new T.PointLight(0x24dfff,950);key.position.set(350,250,420);world.add(key);
   const violet=new T.PointLight(0x7655ff,650);violet.position.set(-360,-180,-180);world.add(violet);
   resizeObserver=new ResizeObserver(()=>{
    if(!renderer)return;
    const w=scene.clientWidth,h=scene.clientHeight;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
   });resizeObserver.observe(scene);
  }catch(err){console.warn("3D renderer unavailable; keeping CSS globe fallback.",err);}
 };
 script.onerror=()=>console.warn("Three.js CDN could not be loaded; CSS globe fallback remains active.");
 document.head.appendChild(script);
}
function tick(now){
 const dt=Math.min((now-prev)/1000,.04);prev=now;
 if(!dragging){
  if(auto)targetYaw+=dt*.13;
  else targetYaw+=velocityX*dt*60;
  targetPitch=clamp(targetPitch+velocityY*dt*60,-.8,.8);
  velocityX*=Math.pow(.94,dt*60);velocityY*=Math.pow(.92,dt*60);
 }
 yaw+=(targetYaw-yaw)*Math.min(1,dt*7);pitch+=(targetPitch-pitch)*Math.min(1,dt*7);
 renderCards();
 if(renderer&&world&&camera){globe.rotation.y=yaw*.2;globe.rotation.x=pitch*.2;renderer.render(world,camera);}
 raf=requestAnimationFrame(tick);
}
function down(e){if(e.target.closest("a,button"))return;dragging=true;lastX=e.clientX;lastY=e.clientY;lastTime=performance.now();scene.classList.add("is-dragging");scene.setPointerCapture?.(e.pointerId);}
function move(e){if(!dragging)return;const now=performance.now(),dt=Math.max(8,now-lastTime),dx=e.clientX-lastX,dy=e.clientY-lastY;targetYaw+=dx*.007;targetPitch=clamp(targetPitch+dy*.005,-.8,.8);velocityX=dx/dt*.01;velocityY=dy/dt*.008;lastX=e.clientX;lastY=e.clientY;lastTime=now;}
function up(){dragging=false;scene.classList.remove("is-dragging");}
scene.addEventListener("pointerdown",down);scene.addEventListener("pointermove",move);scene.addEventListener("pointerup",up);scene.addEventListener("pointercancel",up);
scene.addEventListener("keydown",e=>{if(e.key==="ArrowLeft")targetYaw-=.18;if(e.key==="ArrowRight")targetYaw+=.18;if(e.key==="ArrowUp")targetPitch=clamp(targetPitch-.12,-.8,.8);if(e.key==="ArrowDown")targetPitch=clamp(targetPitch+.12,-.8,.8);});
autoButton.addEventListener("click",()=>{auto=!auto;velocityX=velocityY=0;autoButton.textContent=auto?"توقف چرخش خودکار":"شروع چرخش خودکار";autoButton.setAttribute("aria-pressed",String(auto));});
stage.querySelector(".sd-globe-reset").addEventListener("click",()=>{targetYaw=-.3;targetPitch=.12;velocityX=velocityY=0;});
const resize=()=>stage.style.setProperty("--globe-radius",innerWidth<650?"205px":"315px");
resize();addEventListener("resize",resize);
initThree();
if(!reduced)raf=requestAnimationFrame(tick);else{renderCards();raf=requestAnimationFrame(tick);}
addEventListener("pagehide",()=>{cancelAnimationFrame(raf);resizeObserver?.disconnect();renderer?.dispose();},{once:true});
})();