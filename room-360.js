(() => {
"use strict";
const section=document.querySelector("#dashboard");
const grid=section?.querySelector(".dashboard-grid");
if(!section||!grid||section.querySelector(".sd-globe-stage"))return;
const stage=document.createElement("div");
stage.className="sd-globe-stage";
stage.innerHTML=`
 <p class="sd-globe-instructions">🌐 دنیای SanaDemo را تماشا کن؛ کارت‌ها همگی در دسترس هستند</p>
 <div class="sd-globe-scene" aria-hidden="true"><canvas class="sd-globe-canvas"></canvas><div class="sd-globe-shell"><div class="sd-globe-core"><span>✦</span><strong>SanaDemo</strong><small>LIVE DIGITAL WORLD</small></div></div></div>
 <div class="sd-globe-cards"></div>
 <div class="sd-globe-controls"><button type="button" class="sd-globe-auto" aria-pressed="true">توقف چرخش جهان</button><button type="button" class="sd-globe-reset">بازگشت به نمای اول</button><span class="sd-globe-live">● تمام کارت‌ها نمایش داده می‌شوند</span></div>`;
grid.parentNode.insertBefore(stage,grid);
const cardLayer=stage.querySelector(".sd-globe-cards");
[...grid.querySelectorAll(".dashboard-card")].forEach(card=>{card.classList.add("sd-globe-card");cardLayer.appendChild(card);});
grid.remove();
const canvas=stage.querySelector("canvas");
let renderer=null,scene=null,camera=null,planet=null,world=null,raf=0,auto=true,dragging=false,lastX=0,lastY=0,yaw=0,pitch=0;
const autoBtn=stage.querySelector(".sd-globe-auto");
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
if(reduced){auto=false;autoBtn.textContent="شروع چرخش جهان";autoBtn.setAttribute("aria-pressed","false");}
function init(){
 const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
 s.onload=()=>{if(!window.THREE)return;const T=window.THREE;
 try{
  renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));scene=new T.Scene();
  camera=new T.PerspectiveCamera(42,1,.1,2000);camera.position.z=780;
  world=new T.Group();scene.add(world);planet=new T.Group();world.add(planet);
  const globe=new T.Mesh(new T.SphereGeometry(195,88,64),new T.MeshPhongMaterial({color:0x0c4380,emissive:0x061a42,shininess:55,transparent:true,opacity:.72}));planet.add(globe);
  const mesh=new T.Mesh(new T.SphereGeometry(198,42,30),new T.MeshBasicMaterial({color:0x16dfff,wireframe:true,transparent:true,opacity:.23}));planet.add(mesh);
  const aura=new T.Mesh(new T.SphereGeometry(210,48,36),new T.MeshBasicMaterial({color:0x288bff,transparent:true,opacity:.09,side:T.BackSide}));planet.add(aura);
  for(let i=0;i<3;i++){const ring=new T.Mesh(new T.TorusGeometry(255+i*32,1.4,8,180),new T.MeshBasicMaterial({color:i===1?0x9c72ff:0x16dcff,transparent:true,opacity:.5}));ring.rotation.x=.6+i*.48;ring.rotation.y=i*.82;planet.add(ring);}
  const pos=[];for(let i=0;i<1100;i++)pos.push((Math.random()-.5)*1400,(Math.random()-.5)*900,(Math.random()-.5)*700-120);
  const stars=new T.BufferGeometry();stars.setAttribute("position",new T.Float32BufferAttribute(pos,3));scene.add(new T.Points(stars,new T.PointsMaterial({color:0x9ceeff,size:1.6,transparent:true,opacity:.7})));
  scene.add(new T.AmbientLight(0x91baff,1.5));const l=new T.PointLight(0x27dfff,1000);l.position.set(330,240,400);scene.add(l);
  const v=new T.PointLight(0x7655ff,700);v.position.set(-330,-180,-200);scene.add(v);
  const resize=()=>{const w=stage.clientWidth,h=stage.querySelector(".sd-globe-scene").clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};new ResizeObserver(resize).observe(stage.querySelector(".sd-globe-scene"));resize();
 }catch(e){console.warn("WebGL unavailable; CSS fallback active",e);}
 };s.onerror=()=>console.warn("Three.js CDN unavailable");document.head.appendChild(s);
}
function animate(){if(!renderer||!scene)return;planet.rotation.y+=auto?.0018:0;planet.rotation.y+=yaw*.0005;planet.rotation.x=pitch*.0005;renderer.render(scene,camera);raf=requestAnimationFrame(animate);}
function resizeCanvas(){if(!renderer||!camera)return;const el=stage.querySelector(".sd-globe-scene"),w=el.clientWidth,h=el.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
function pointerDown(e){dragging=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture?.(e.pointerId);}
function pointerMove(e){if(!dragging)return;yaw+=(e.clientX-lastX);pitch=Math.max(-65,Math.min(65,pitch+(e.clientY-lastY)));lastX=e.clientX;lastY=e.clientY;}
function pointerUp(){dragging=false;}
stage.querySelector(".sd-globe-scene").style.pointerEvents="auto";
stage.querySelector(".sd-globe-scene").addEventListener("pointerdown",pointerDown);
stage.querySelector(".sd-globe-scene").addEventListener("pointermove",pointerMove);
stage.querySelector(".sd-globe-scene").addEventListener("pointerup",pointerUp);
stage.querySelector(".sd-globe-scene").addEventListener("pointercancel",pointerUp);
autoBtn.addEventListener("click",()=>{auto=!auto;autoBtn.textContent=auto?"توقف چرخش جهان":"شروع چرخش جهان";autoBtn.setAttribute("aria-pressed",String(auto));});
stage.querySelector(".sd-globe-reset").addEventListener("click",()=>{yaw=0;pitch=0;});
const bg=document.createElement("canvas");bg.id="sd-universe-canvas";bg.setAttribute("aria-hidden","true");document.body.prepend(bg);
init();
const wait=setInterval(()=>{if(renderer){clearInterval(wait);resizeCanvas();if(!reduced)animate();else renderer.render(scene,camera);}},100);
addEventListener("resize",resizeCanvas);
addEventListener("pagehide",()=>{clearInterval(wait);cancelAnimationFrame(raf);renderer?.dispose();},{once:true});
})();