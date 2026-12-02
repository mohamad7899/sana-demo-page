(() => {
"use strict";
const main=document.querySelector("main");
const dashboard=main?.querySelector("#dashboard");
if(!main||!dashboard||main.dataset.sdCyberUniverse==="1")return;
main.dataset.sdCyberUniverse="1";
const sourceCards=[...dashboard.querySelectorAll(".dashboard-card")];
const stage=document.createElement("section");
stage.className="sd-universe";
stage.setAttribute("aria-label","جهان دیجیتال سه‌بعدی SanaDemo");
stage.innerHTML=`
 <div class="sd-universe-hud">
  <span class="sd-universe-kicker">SANADEMO • CYBER UNIVERSE</span>
  <strong>جهان دیجیتال خود را کشف کنید</strong>
  <small>هستهٔ مرکزی را بچرخانید و کارت‌های شناور را انتخاب کنید</small>
  <div class="sd-universe-stats"><span>۸ ماژول هوشمند</span><span>محیط سه‌بعدی تعاملی</span><span>رابط نئونی زنده</span></div>
 </div>
 <div class="sd-universe-viewport" tabindex="0" aria-label="صحنه سه‌بعدی تعاملی">
  <canvas class="sd-universe-canvas"></canvas>
 </div>
 <div class="sd-universe-controls">
  <button type="button" class="sd-world-auto" aria-pressed="true">توقف حرکت</button>
  <button type="button" class="sd-world-home">نمای آغازین</button>
  <span class="sd-world-status" aria-live="polite">در حال راه‌اندازی جهان دیجیتال…</span>
 </div>`;
main.insertBefore(stage,dashboard);
dashboard.hidden=true;dashboard.setAttribute("aria-hidden","true");
const viewport=stage.querySelector(".sd-universe-viewport");
const canvas=stage.querySelector("canvas");
const status=stage.querySelector(".sd-world-status");
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
let THREE,renderer,scene,camera,coreGroup,cardGroup,raf=0,observer,raycaster,mouse;
let yaw=0,pitch=0,targetYaw=0,targetPitch=0,dragging=false,moved=false,lastX=0,lastY=0,auto=!reduced;
const meshes=[];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function rounded(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function cardTexture(card){
 const c=document.createElement("canvas");c.width=720;c.height=450;
 const x=c.getContext("2d");
 rounded(x,8,8,704,434,42);
 const bg=x.createLinearGradient(0,0,720,450);bg.addColorStop(0,"rgba(9,35,72,.98)");bg.addColorStop(.55,"rgba(17,27,67,.98)");bg.addColorStop(1,"rgba(43,22,82,.98)");
 x.fillStyle=bg;x.fill();
 x.strokeStyle="rgba(92,225,255,.9)";x.lineWidth=5;x.stroke();
 x.save();x.shadowColor="#00dfff";x.shadowBlur=25;x.strokeStyle="rgba(72,220,255,.45)";x.lineWidth=3;rounded(x,250,48,220,190,42);x.stroke();x.restore();
 const icon=card.querySelector(".card-icon")?.textContent?.trim()||"✦";
 const title=card.querySelector("h3")?.textContent?.trim()||"SanaDemo";
 const note=card.querySelector(".sd-threat-card-note")?.textContent?.trim()||"";
 x.textAlign="center";x.direction="rtl";
 x.font="112px sans-serif";x.fillStyle="#f5fbff";x.fillText(icon,360,188,170);
 x.font="bold 48px Tahoma,Arial,sans-serif";x.fillStyle="#78efff";x.fillText(title,360,320,640);
 if(note){x.font="25px Tahoma,Arial,sans-serif";x.fillStyle="#c7d7f0";x.fillText(note,360,370,640);}
 const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 return texture;
}
function createCore(){
 coreGroup=new THREE.Group();scene.add(coreGroup);
 // مرکزی سایبرنتیک: هسته انرژی منشوری، نه سیاره یا کره
 const core=new THREE.Group();coreGroup.add(core);
 const body=new THREE.Mesh(new THREE.CylinderGeometry(.72,1.05,3.15,6,1,true),new THREE.MeshPhongMaterial({color:0x123c70,emissive:0x07528a,emissiveIntensity:1.05,transparent:true,opacity:.72,side:THREE.DoubleSide,shininess:90}));
 core.add(body);
 const inner=new THREE.Mesh(new THREE.OctahedronGeometry(1.05,1),new THREE.MeshPhongMaterial({color:0x24dfff,emissive:0x087bba,emissiveIntensity:1.8,transparent:true,opacity:.86,wireframe:true}));
 core.add(inner);
 const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.58,0),new THREE.MeshPhongMaterial({color:0x9af8ff,emissive:0x16bfff,emissiveIntensity:1.6,transparent:true,opacity:.9}));
 core.add(crystal);
 for(let i=0;i<4;i++){
  const y=-1.35+i*.9;
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.35+i*.12,.018,8,100),new THREE.MeshBasicMaterial({color:i%2?0xa36bff:0x36eaff,transparent:true,opacity:.78}));
  ring.rotation.x=Math.PI/2;ring.position.y=y;core.add(ring);
 }
 // ستون‌ها و خطوط معماری پیرامون هسته
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  const pillar=new THREE.Mesh(new THREE.BoxGeometry(.075,4.2,.075),new THREE.MeshBasicMaterial({color:i%2?0x9a69ff:0x37eaff,transparent:true,opacity:.8}));
  pillar.position.set(Math.cos(a)*1.72,0,Math.sin(a)*1.72);pillar.rotation.y=-a;core.add(pillar);
  const node=new THREE.Mesh(new THREE.SphereGeometry(.075,12,10),new THREE.MeshBasicMaterial({color:i%2?0xff63d7:0x9afaff}));
  node.position.set(Math.cos(a)*1.78,2.18,Math.sin(a)*1.78);core.add(node);
 }
 // سکوهای مداری و شبکه کف
 for(let i=0;i<3;i++){
  const ring=new THREE.Mesh(new THREE.TorusGeometry(3.05+i*.48,.012,6,160),new THREE.MeshBasicMaterial({color:i===1?0x986bff:0x24dfff,transparent:true,opacity:.36}));
  ring.rotation.x=Math.PI/2.25+i*.16;ring.position.y=-.65+i*.65;coreGroup.add(ring);
 }
 const grid=new THREE.GridHelper(18,36,0x168bb8,0x12365c);grid.position.y=-3.1;
 grid.material.transparent=true;grid.material.opacity=.32;coreGroup.add(grid);
 const floor=new THREE.Mesh(new THREE.CircleGeometry(5.8,64),new THREE.MeshBasicMaterial({color:0x06152d,transparent:true,opacity:.22,side:THREE.DoubleSide}));
 floor.rotation.x=-Math.PI/2;floor.position.y=-3.12;coreGroup.add(floor);
}
function createCards(){
 // پنل‌ها در مدارهای فضایی پیرامون هسته شناورند؛ دیگر به سطح کره متصل نیستند.
 cardGroup=new THREE.Group();coreGroup.add(cardGroup);
 const n=sourceCards.length;
 sourceCards.forEach((card,i)=>{
  const a=-Math.PI/2+i*Math.PI*2/n;
  const ring= i%2===0 ? 5.05 : 5.75;
  const y=((i%3)-1)*1.35;
  const pos=new THREE.Vector3(Math.cos(a)*ring,y,Math.sin(a)*ring);
  const mat=new THREE.MeshBasicMaterial({map:cardTexture(card),transparent:true,side:THREE.DoubleSide,depthTest:true});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2.35,1.48),mat);
  mesh.position.copy(pos);
  mesh.lookAt(0,y*.22,0);
  mesh.userData={card,href:card.tagName==="A"?card.getAttribute("href"):null,phase:i*1.37,base:pos.clone(),baseRotation:mesh.quaternion.clone()};
  cardGroup.add(mesh);meshes.push(mesh);
 });
}
function resize(){
 if(!renderer||!camera)return;
 const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);
 const aspect=w/h;
 const mobile=w<700;
 const portrait=aspect<0.92;
 renderer.setSize(w,h,false);
 camera.aspect=aspect;
 camera.fov=portrait?58:(mobile?54:48);
 camera.position.set(0,0,portrait?18.5:(mobile?20:17));
 camera.updateProjectionMatrix();

 // در گوشی کارت‌ها در دو ستون و چهار ردیف قرار می‌گیرند تا از عرض صفحه بیرون نروند.
 meshes.forEach((mesh,i)=>{
  const base=mesh.userData.base;
  if(portrait){
   const col=(i%2===0)?-1:1;
   const row=Math.floor(i/2);
   mesh.position.set(col*3.45,4.45-row*2.95,0.15);
   mesh.scale.setScalar(.78);
   mesh.lookAt(0,mesh.position.y*.12,8);
  }else{
   const spread=clamp(aspect/1.58,1,1.85);
   mesh.position.set(base.x*spread,base.y,base.z);
   mesh.scale.setScalar(aspect>2.25?1.08:1);
   mesh.lookAt(0,base.y*.22,0);
  }
 });
 if(portrait){
  coreGroup.scale.set(.72,.72,.72);
  cardGroup.scale.set(1,1,1);
 }else if(mobile){
  coreGroup.scale.setScalar(.82);
  cardGroup.scale.setScalar(1);
 }else{
  coreGroup.scale.setScalar(1);
  cardGroup.scale.setScalar(1);
 }
}
function hitTest(e){
 const r=canvas.getBoundingClientRect();mouse.x=(e.clientX-r.left)/r.width*2-1;mouse.y=-((e.clientY-r.top)/r.height)*2+1;
 raycaster.setFromCamera(mouse,camera);
 const hits=raycaster.intersectObjects(meshes,false);
 return hits.length?hits[0].object:null;
}
function activate(mesh){
 if(!mesh)return;
 const data=mesh.userData;
 if(data.href){location.href=new URL(data.href,location.href).href;return;}
 const card=data.card;
 if(card.tagName==="BUTTON"){card.click();return;}
 if(card.id==="live-clock"||card.querySelector("#live-clock"))return;
}
function onDown(e){if(e.button!==undefined&&e.button!==0)return;dragging=true;moved=false;lastX=e.clientX;lastY=e.clientY;auto=false;stage.querySelector(".sd-world-auto").textContent="شروع حرکت";canvas.setPointerCapture?.(e.pointerId);}
function onMove(e){
 if(!dragging){canvas.style.cursor=hitTest(e)?"pointer":"grab";return;}
 const dx=e.clientX-lastX,dy=e.clientY-lastY;if(Math.abs(dx)+Math.abs(dy)>3)moved=true;
 targetYaw+=dx*.005;targetPitch=clamp(targetPitch+dy*.005,-1.05,1.05);lastX=e.clientX;lastY=e.clientY;
}
function onUp(e){if(!dragging)return;dragging=false;if(!moved){const hit=hitTest(e);if(hit)activate(hit);}canvas.style.cursor="grab";}
function animate(t){
 raf=requestAnimationFrame(animate);
 const time=(t||0)*.001;
 if(auto)targetYaw+=.0008;
 yaw+=(targetYaw-yaw)*.055;pitch+=(targetPitch-pitch)*.055;
 coreGroup.rotation.set(pitch,yaw,time*.025);\n coreGroup.children.forEach((obj,i)=>{if(obj.geometry?.type==="OctahedronGeometry")obj.rotation.y+=.006;});
 coreGroup.children.forEach((obj,i)=>{if(obj.isMesh&&obj.geometry?.type==="TorusGeometry")obj.rotation.z+=.00045*(i%2?1:-1);});
 meshes.forEach((m,i)=>{
  const p=m.userData.base;
  m.position.y=p.y+Math.sin(time*1.05+m.userData.phase)*.12;
  m.position.x=p.x+Math.cos(time*.7+m.userData.phase)*.055;
  m.rotation.z=Math.sin(time*.8+m.userData.phase)*.018;
 });
 renderer.render(scene,camera);
}
async function start(){
 try{
  THREE=await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
  scene=new THREE.Scene();
  camera=new THREE.PerspectiveCamera(42,1,.1,200);
  renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0x020817,0);
  raycaster=new THREE.Raycaster();mouse=new THREE.Vector2();
  createCore();createCards();
  const starPos=[];
  for(let i=0;i<1300;i++){const r=17+Math.random()*35,a=Math.random()*Math.PI*2,b=Math.acos(2*Math.random()-1);starPos.push(r*Math.sin(b)*Math.cos(a),r*Math.sin(b)*Math.sin(a),r*Math.cos(b));}
  const sg=new THREE.BufferGeometry();sg.setAttribute("position",new THREE.Float32BufferAttribute(starPos,3));
  scene.add(new THREE.Points(sg,new THREE.PointsMaterial({color:0xc5edff,size:.055,transparent:true,opacity:.8})));
  scene.add(new THREE.AmbientLight(0x9fcaff,1.35));
  const l1=new THREE.PointLight(0x25dfff,75,45);l1.position.set(6,6,7);scene.add(l1);
  const l2=new THREE.PointLight(0x9864ff,65,45);l2.position.set(-7,-5,-5);scene.add(l2);
  resize();observer=new ResizeObserver(resize);observer.observe(viewport);addEventListener("resize",resize);
  canvas.addEventListener("pointerdown",onDown);canvas.addEventListener("pointermove",onMove);canvas.addEventListener("pointerup",onUp);canvas.addEventListener("pointercancel",()=>dragging=false);
  viewport.addEventListener("keydown",e=>{if(e.key==="ArrowLeft")targetYaw-=.14;if(e.key==="ArrowRight")targetYaw+=.14;if(e.key==="ArrowUp")targetPitch=clamp(targetPitch-.12,-1.05,1.05);if(e.key==="ArrowDown")targetPitch=clamp(targetPitch+.12,-1.05,1.05);});
  stage.querySelector(".sd-world-auto").addEventListener("click",()=>{auto=!auto;stage.querySelector(".sd-world-auto").textContent=auto?"توقف حرکت":"شروع حرکت";stage.querySelector(".sd-world-auto").setAttribute("aria-pressed",String(auto));});
  stage.querySelector(".sd-world-home").addEventListener("click",()=>{targetYaw=0;targetPitch=0;});
  if(reduced){stage.querySelector(".sd-world-auto").textContent="شروع حرکت";stage.querySelector(".sd-world-auto").setAttribute("aria-pressed","false");}
  status.textContent=meshes.length+" ماژول شناور • هسته سه‌بعدی فعال";
  animate(0);
 }catch(err){console.error("SanaDemo Cyber Universe:",err);status.textContent="بارگذاری سه‌بعدی ناموفق بود؛ اتصال اینترنت را بررسی کنید.";}
}
addEventListener("pagehide",()=>{cancelAnimationFrame(raf);observer?.disconnect();renderer?.dispose();},{once:true});
start();
})();