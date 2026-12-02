(() => {
"use strict";
const main=document.querySelector("main");
const dashboard=main?.querySelector("#dashboard");
if(!main||!dashboard||main.dataset.sdGlobeScene==="1")return;
main.dataset.sdGlobeScene="1";
const originalCards=[...dashboard.querySelectorAll(".dashboard-card")];
const stage=document.createElement("section");
stage.className="sd-universe";
stage.setAttribute("aria-label","جهان سه‌بعدی SanaDemo");
stage.innerHTML=`
 <div class="sd-universe-hud"><strong>SANADEMO • 360° DIGITAL UNIVERSE</strong><span>کره را بکشید و بچرخانید؛ روی هر کارت کلیک کنید</span></div>
 <div class="sd-universe-viewport" tabindex="0" role="application" aria-label="کره سه‌بعدی تعاملی">
  <canvas class="sd-universe-canvas"></canvas>
 </div>
 <div class="sd-universe-controls"><button type="button" class="sd-world-auto" aria-pressed="true">توقف چرخش</button><button type="button" class="sd-world-home">نمای آغازین</button><span class="sd-world-status" aria-live="polite">● جهان سه‌بعدی فعال است</span></div>
 <div class="sd-globe-live" aria-live="polite"></div>`;
main.insertBefore(stage,dashboard);
dashboard.hidden=true;
dashboard.setAttribute("aria-hidden","true");
const viewport=stage.querySelector(".sd-universe-viewport");
const canvas=stage.querySelector("canvas");
const status=stage.querySelector(".sd-world-status");
const live=stage.querySelector(".sd-globe-live");
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
let renderer,scene,camera,globe,raf=0,resizeObserver,raycaster,mouse;
let yaw=0,pitch=0,targetYaw=0,targetPitch=0,dragging=false,lastX=0,lastY=0,auto=!reduced;
const cardMeshes=[];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function rounded(ctx,x,y,w,h,r){
 ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
}
function makeCardTexture(card,index){
 const w=640,h=420,c=document.createElement("canvas");c.width=w;c.height=h;
 const ctx=c.getContext("2d");
 ctx.clearRect(0,0,w,h);
 rounded(ctx,10,10,w-20,h-20,38);
 const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,"rgba(10,43,86,.98)");g.addColorStop(1,"rgba(25,22,76,.97)");
 ctx.fillStyle=g;ctx.fill();ctx.strokeStyle="rgba(100,232,255,.9)";ctx.lineWidth=5;ctx.stroke();
 ctx.save();ctx.shadowColor="rgba(0,220,255,.55)";ctx.shadowBlur=24;ctx.strokeStyle="rgba(83,220,255,.35)";ctx.lineWidth=3;rounded(ctx,185,55,270,180,42);ctx.stroke();ctx.restore();
 const icon=card.querySelector(".card-icon")?.textContent?.trim()||"✦";
 const title=card.querySelector("h3")?.textContent?.trim()||"SanaDemo";
 const note=card.querySelector(".sd-threat-card-note,.date-display,.clock-display")?.textContent?.trim()||"";
 ctx.textAlign="center";ctx.direction="rtl";
 ctx.font="100px sans-serif";ctx.fillStyle="#f4fbff";ctx.fillText(icon,w/2,180,240);
 ctx.font="bold 48px Tahoma, sans-serif";ctx.fillStyle="#72f1ff";ctx.fillText(title,w/2,300,550);
 if(note){ctx.font="26px Tahoma, sans-serif";ctx.fillStyle="#c5d8f4";ctx.fillText(note,w/2,350,550);}
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
 return {texture:tex,canvas:c,ctx,title,icon,card};
}
function spherePoint(i,n,r){
 const golden=Math.PI*(3-Math.sqrt(5));
 const y=1-2*(i+.5)/n;
 const ring=Math.sqrt(1-y*y),theta=i*golden;
 return new THREE.Vector3(Math.cos(theta)*ring*r,y*r,Math.sin(theta)*ring*r);
}
function createScene(){
 scene=new THREE.Scene();
 camera=new THREE.PerspectiveCamera(42,1,.1,1000);camera.position.set(0,0,13.6);
 renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"high-performance"});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.setClearColor(0x020817,1);
 raycaster=new THREE.Raycaster();mouse=new THREE.Vector2();
 globe=new THREE.Group();scene.add(globe);
 const radius=4.15;
 const core=new THREE.Mesh(new THREE.SphereGeometry(radius,96,72),new THREE.MeshPhongMaterial({color:0x125b9a,emissive:0x08264d,emissiveIntensity:.55,specular:0x8beaff,shininess:65}));
 globe.add(core);
 const wire=new THREE.Mesh(new THREE.SphereGeometry(radius+0.025,36,28),new THREE.MeshBasicMaterial({color:0x35dfff,wireframe:true,transparent:true,opacity:.24}));
 globe.add(wire);
 const halo=new THREE.Mesh(new THREE.SphereGeometry(radius+0.13,48,40),new THREE.MeshBasicMaterial({color:0x159dff,transparent:true,opacity:.12,side:THREE.BackSide,blending:THREE.AdditiveBlending,depthWrite:false}));
 globe.add(halo);
 const equator=new THREE.Mesh(new THREE.TorusGeometry(radius+.22,.018,8,180),new THREE.MeshBasicMaterial({color:0x36eaff,transparent:true,opacity:.75}));
 equator.rotation.x=Math.PI/2.4;globe.add(equator);
 const ring=new THREE.Group();globe.add(ring);
 for(let k=0;k<2;k++){const m=new THREE.Mesh(new THREE.TorusGeometry(radius+.58+k*.25,.012,8,180),new THREE.MeshBasicMaterial({color:k?"#9b73ff":"#28dfff",transparent:true,opacity:.55}));m.rotation.set(.45+k*.8,.35+k*.6,0);ring.add(m);}
 const count=originalCards.length;
 originalCards.forEach((card,i)=>{
  const data=makeCardTexture(card,i);
  const material=new THREE.MeshBasicMaterial({map:data.texture,transparent:true,side:THREE.DoubleSide,depthTest:true,depthWrite:true});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.72,1.13),material);
  const pos=spherePoint(i,count,radius+.055);
  mesh.position.copy(pos);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),pos.clone().normalize());
  mesh.userData={...data,index:i,href:card.tagName==="A"?card.getAttribute("href"):null,action:card.tagName==="BUTTON"?"button":card.classList.contains("clock-display")?"clock":"none"};
  globe.add(mesh);cardMeshes.push(mesh);
 });
 const starsPos=[];
 for(let i=0;i<1800;i++){const rr=18+Math.random()*42,t=Math.random()*Math.PI*2,p=Math.acos(2*Math.random()-1);starsPos.push(rr*Math.sin(p)*Math.cos(t),rr*Math.sin(p)*Math.sin(t),rr*Math.cos(p));}
 const sg=new THREE.BufferGeometry();sg.setAttribute("position",new THREE.Float32BufferAttribute(starsPos,3));
 scene.add(new THREE.Points(sg,new THREE.PointsMaterial({color:0xc8f5ff,size:.075,transparent:true,opacity:.9})));
 scene.add(new THREE.AmbientLight(0x9bcaff,1.35));
 const l1=new THREE.PointLight(0x22dcff,95,50);l1.position.set(7,5,8);scene.add(l1);
 const l2=new THREE.PointLight(0x875bff,85,50);l2.position.set(-7,-4,-6);scene.add(l2);
 const l3=new THREE.PointLight(0xc6f8ff,55,35);l3.position.set(0,8,5);scene.add(l3);
 resize();
}
function resize(){
 if(!renderer||!camera)return;
 const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}
function pick(e){
 const r=canvas.getBoundingClientRect();mouse.x=((e.clientX-r.left)/r.width)*2-1;mouse.y=-((e.clientY-r.top)/r.height)*2+1;
 raycaster.setFromCamera(mouse,camera);
 const hits=raycaster.intersectObjects(cardMeshes,false);
 return hits.length?hits[0].object:null;
}
function activate(mesh){
 if(!mesh)return;
 const card=mesh.userData.card;
 if(mesh.userData.href){location.href=new URL(mesh.userData.href,location.href).href;return;}
 if(mesh.userData.action==="button"){card.click();return;}
 if(card.classList.contains("clock-display"))return;
}
function down(e){if(e.button!==undefined&&e.button!==0)return;dragging=true;lastX=e.clientX;lastY=e.clientY;viewport.setPointerCapture?.(e.pointerId);auto=false;stage.querySelector(".sd-world-auto").textContent="شروع چرخش";}
function move(e){if(!dragging)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;targetYaw+=dx*.006;targetPitch=clamp(targetPitch+dy*.006,-1.35,1.35);lastX=e.clientX;lastY=e.clientY;}
function up(e){if(!dragging)return;dragging=false;const dx=Math.abs(e.clientX-lastX),dy=Math.abs(e.clientY-lastY);if(dx+dy<5){const hit=pick(e);if(hit)activate(hit);}}
function hover(e){const hit=pick(e);canvas.style.cursor=hit?"pointer":dragging?"grabbing":"grab";}
function animate(){
 raf=requestAnimationFrame(animate);
 if(auto)targetYaw+=.0016;
 yaw+=(targetYaw-yaw)*.075;pitch+=(targetPitch-pitch)*.075;
 if(globe){globe.rotation.set(pitch,yaw,0);}
 renderer.render(scene,camera);
}
async function start(){
 try{
  const THREE=await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
  window.THREE=THREE;
  createScene();
  resizeObserver=new ResizeObserver(resize);resizeObserver.observe(viewport);
  window.addEventListener("resize",resize);
  canvas.addEventListener("pointerdown",down);canvas.addEventListener("pointermove",e=>{if(dragging)move(e);else hover(e);});
  canvas.addEventListener("pointerup",up);canvas.addEventListener("pointercancel",()=>dragging=false);
  canvas.addEventListener("pointerleave",()=>canvas.style.cursor="grab");
  viewport.addEventListener("keydown",e=>{if(e.key==="ArrowLeft")targetYaw-=.15;if(e.key==="ArrowRight")targetYaw+=.15;if(e.key==="ArrowUp")targetPitch=clamp(targetPitch-.12,-1.35,1.35);if(e.key==="ArrowDown")targetPitch=clamp(targetPitch+.12,-1.35,1.35);});
  stage.querySelector(".sd-world-auto").addEventListener("click",()=>{auto=!auto;stage.querySelector(".sd-world-auto").textContent=auto?"توقف چرخش":"شروع چرخش";stage.querySelector(".sd-world-auto").setAttribute("aria-pressed",String(auto));});
  stage.querySelector(".sd-world-home").addEventListener("click",()=>{targetYaw=0;targetPitch=0;});
  if(reduced){stage.querySelector(".sd-world-auto").textContent="شروع چرخش";stage.querySelector(".sd-world-auto").setAttribute("aria-pressed","false");}
  status.textContent="● "+cardMeshes.length+" کارت سه‌بعدی روی کره";
  animate();
 }catch(err){console.error(err);status.textContent="موتور سه‌بعدی بارگذاری نشد؛ اتصال اینترنت را بررسی کنید";}
}
addEventListener("pagehide",()=>{cancelAnimationFrame(raf);resizeObserver?.disconnect();renderer?.dispose();},{once:true});
start();
})();