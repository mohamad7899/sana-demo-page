(() => {
"use strict";
const main=document.querySelector("main");
const hero=main?.querySelector(".hero-section");
const dashboard=main?.querySelector("#dashboard");
const grid=dashboard?.querySelector(".dashboard-grid");
if(!main||!dashboard||!grid||main.querySelector(".sd-globe-stage"))return;
const welcome=hero?.querySelector(".hero-content");
const dashboardTitle=dashboard.querySelector(".section-title");
const stage=document.createElement("section");
stage.className="sd-globe-stage";
stage.id="dashboard";
stage.innerHTML=`
 <div class="sd-world-welcome"></div>
 <div class="sd-world-title"></div>
 <p class="sd-globe-instructions">🌐 برای چرخاندن دنیای SanaDemo با موس یا انگشت بکشید</p>
 <div class="sd-globe-scene" tabindex="0" role="group" aria-label="دنیای سه‌بعدی قابل چرخش SanaDemo">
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
main.insertBefore(stage,hero||dashboard);
if(welcome){stage.querySelector(".sd-world-welcome").appendChild(welcome);hero.remove();}
if(dashboardTitle)stage.querySelector(".sd-world-title").appendChild(dashboardTitle);
const cardLayer=stage.querySelector(".sd-globe-cards");
const cards=[...grid.querySelectorAll(".dashboard-card")];
cards.forEach((card,index)=>{card.classList.add("sd-globe-card");cardLayer.appendChild(card);});
grid.remove();
dashboard.remove();
const count=cards.length;
const positions=[
 [-.78,-.48],[-.28,-.78],[.38,-.72],[.82,-.27],
 [.78,.48],[.20,.78],[-.62,.58],[-.02,-.05]
];
cards.forEach((card,i)=>{
 const p=positions[i]||[Math.cos(i*2.4)*.72,Math.sin(i*2.4)*.72];
 const x=p[0]*250,y=p[1]*205;
 const z=285-Math.abs(p[0])*22-Math.abs(p[1])*12;
 card.style.setProperty("--card-x",x+"px");
 card.style.setProperty("--card-y",y+"px");
 card.style.setProperty("--card-z",z+"px");
 card.style.setProperty("--card-delay",(i*.08)+"s");
});
const scene=stage.querySelector(".sd-globe-scene"),shell=stage.querySelector(".sd-globe-shell");
const autoButton=stage.querySelector(".sd-globe-auto");
let yaw=-.18,pitch=.04,targetYaw=yaw,targetPitch=pitch,velocityX=.0005,velocityY=0;
let dragging=false,lastX=0,lastY=0,lastTime=0,auto=true,raf=0,prev=performance.now();
let renderer=null,world=null,camera=null,planet=null,resizeObserver=null;
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
if(reduced){auto=false;autoButton.textContent="شروع چرخش خودکار";autoButton.setAttribute("aria-pressed","false");}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function renderCards(){
 shell.style.transform="rotateX("+pitch+"rad) rotateY("+yaw+"rad)";
 cards.forEach(card=>{card.style.transform="translate(-50%,-50%) translate3d(var(--card-x),var(--card-y),var(--card-z))";});
}
function initThree(){
 const canvas=stage.querySelector(".sd-globe-canvas"),script=document.createElement("script");
 script.src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
 script.onload=()=>{
  const T=window.THREE;if(!T)return;
  try{
   renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
   renderer.setSize(scene.clientWidth,scene.clientHeight,false);
   world=new T.Scene();
   camera=new T.PerspectiveCamera(43,scene.clientWidth/scene.clientHeight,.1,2400);camera.position.z=900;
   planet=new T.Group();world.add(planet);
   planet.add(new T.Mesh(new T.SphereGeometry(205,96,72),new T.MeshPhongMaterial({color:0x123b78,emissive:0x061b45,shininess:55,transparent:true,opacity:.88})));
   planet.add(new T.Mesh(new T.SphereGeometry(208,52,40),new T.MeshBasicMaterial({color:0x16dfff,wireframe:true,transparent:true,opacity:.23})));
   planet.add(new T.Mesh(new T.SphereGeometry(218,64,48),new T.MeshBasicMaterial({color:0x238cff,transparent:true,opacity:.08,side:T.BackSide})));
   for(let i=0;i<3;i++){const ring=new T.Mesh(new T.TorusGeometry(258+i*30,1.4,8,180),new T.MeshBasicMaterial({color:i===1?0x9b72ff:0x24dfff,transparent:true,opacity:.5}));ring.rotation.x=.48+i*.48;ring.rotation.y=i*.72;planet.add(ring);}
   const starGeo=new T.BufferGeometry(),positions=[];
   for(let i=0;i<1100;i++)positions.push((Math.random()-.5)*1600,(Math.random()-.5)*1200,(Math.random()-.5)*1000-180);
   starGeo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
   world.add(new T.Points(starGeo,new T.PointsMaterial({color:0x9beeff,size:1.6,transparent:true,opacity:.72})));
   world.add(new T.AmbientLight(0x88aaff,1.6));
   const light=new T.PointLight(0x20dfff,1050);light.position.set(350,250,420);world.add(light);
   const violet=new T.PointLight(0x7655ff,650);violet.position.set(-360,-180,-180);world.add(violet);
   resizeObserver=new ResizeObserver(()=>{if(!renderer)return;const w=scene.clientWidth,h=scene.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();});
   resizeObserver.observe(scene);
  }catch(e){console.warn("WebGL unavailable; CSS world remains active.",e);}
 };
 script.onerror=()=>console.warn("Three.js CDN unavailable; CSS world remains active.");
 document.head.appendChild(script);
}
function tick(now){
 const dt=Math.min((now-prev)/1000,.04);prev=now;
 if(!dragging){if(auto)targetYaw+=dt*.105;else targetYaw+=velocityX*dt*60;targetPitch=clamp(targetPitch+velocityY*dt*60,-.72,.72);velocityX*=Math.pow(.94,dt*60);velocityY*=Math.pow(.92,dt*60);}
 yaw+=(targetYaw-yaw)*Math.min(1,dt*7);pitch+=(targetPitch-pitch)*Math.min(1,dt*7);
 renderCards();
 if(renderer&&world&&camera){planet.rotation.y=yaw*.18;planet.rotation.x=pitch*.18;renderer.render(world,camera);}
 raf=requestAnimationFrame(tick);
}
function down(e){if(e.target.closest("a,button"))return;dragging=true;lastX=e.clientX;lastY=e.clientY;lastTime=performance.now();scene.classList.add("is-dragging");scene.setPointerCapture?.(e.pointerId);}
function move(e){if(!dragging)return;const now=performance.now(),dt=Math.max(8,now-lastTime),dx=e.clientX-lastX,dy=e.clientY-lastY;targetYaw+=dx*.007;targetPitch=clamp(targetPitch+dy*.005,-.72,.72);velocityX=dx/dt*.01;velocityY=dy/dt*.008;lastX=e.clientX;lastY=e.clientY;lastTime=now;}
function up(){dragging=false;scene.classList.remove("is-dragging");}
scene.addEventListener("pointerdown",down);scene.addEventListener("pointermove",move);scene.addEventListener("pointerup",up);scene.addEventListener("pointercancel",up);
scene.addEventListener("keydown",e=>{if(e.key==="ArrowLeft")targetYaw-=.18;if(e.key==="ArrowRight")targetYaw+=.18;if(e.key==="ArrowUp")targetPitch=clamp(targetPitch-.12,-.72,.72);if(e.key==="ArrowDown")targetPitch=clamp(targetPitch+.12,-.72,.72);});
autoButton.addEventListener("click",()=>{auto=!auto;velocityX=velocityY=0;autoButton.textContent=auto?"توقف چرخش خودکار":"شروع چرخش خودکار";autoButton.setAttribute("aria-pressed",String(auto));});
stage.querySelector(".sd-globe-reset").addEventListener("click",()=>{targetYaw=-.18;targetPitch=.04;velocityX=velocityY=0;});
initThree();
if(!reduced)raf=requestAnimationFrame(tick);else{renderCards();raf=requestAnimationFrame(tick);}
addEventListener("pagehide",()=>{cancelAnimationFrame(raf);resizeObserver?.disconnect();renderer?.dispose();},{once:true});
})();