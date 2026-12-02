import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

(() => {
  "use strict";
  const canvas=document.getElementById("sd-room-canvas");
  if(!canvas || !window.WebGLRenderingContext) return;
  const status=document.getElementById("sd-room-status");
  const modeButton=document.getElementById("sd-room-toggle");
  const resetButton=document.getElementById("sd-room-reset");
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let renderer,scene,camera,roomGroup,raf=0,disposed=false;
  let yaw=0.25,pitch=-0.05,targetYaw=yaw,targetPitch=pitch;
  let dragging=false,lastX=0,lastY=0,pointerId=null;
  const clock=new THREE.Clock();
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function showStatus(message){status.textContent=message;status.classList.add("is-visible");clearTimeout(showStatus.timer);showStatus.timer=setTimeout(()=>status.classList.remove("is-visible"),2100);}
  function labelTexture(title,subtitle,color="#55eaff"){
    const c=document.createElement("canvas");c.width=1024;c.height=512;
    const x=c.getContext("2d");
    const g=x.createLinearGradient(0,0,1024,512);g.addColorStop(0,"rgba(5,18,45,.96)");g.addColorStop(1,"rgba(28,13,67,.94)");
    x.fillStyle=g;x.fillRect(0,0,1024,512);
    x.strokeStyle="rgba(110,225,255,.65)";x.lineWidth=5;x.strokeRect(18,18,988,476);
    x.fillStyle=color;x.font="bold 64px Tahoma";x.textAlign="center";x.fillText(title,512,220);
    x.fillStyle="#d6e8ff";x.font="32px Tahoma";x.fillText(subtitle,512,292);
    x.fillStyle="rgba(75,225,255,.75)";x.fillRect(360,340,304,4);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
  }
  function panel(parent,title,subtitle,pos,rot,color){
    const group=new THREE.Group();group.position.set(...pos);group.rotation.set(...rot);parent.add(group);
    const frame=new THREE.Mesh(new THREE.BoxGeometry(5.4,2.9,.22),new THREE.MeshStandardMaterial({color:0x0a1733,metalness:.65,roughness:.28,emissive:0x06283c,emissiveIntensity:.5}));
    group.add(frame);
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(5.08,2.58),new THREE.MeshBasicMaterial({map:labelTexture(title,subtitle,color)}));
    screen.position.z=.125;group.add(screen);
    const edge=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(5.5,3,.24)),new THREE.LineBasicMaterial({color:0x55eaff,transparent:true,opacity:.8}));
    group.add(edge);
    return group;
  }
  function buildRoom(){
    scene=new THREE.Scene();scene.background=new THREE.Color(0x050817);scene.fog=new THREE.FogExp2(0x050817,.012);
    camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.1,180);camera.position.set(0,2.15,0);
    scene.add(new THREE.HemisphereLight(0x9acfff,0x100b32,1.35));
    const cyan=new THREE.PointLight(0x00dfff,75,32);cyan.position.set(-5,5,-4);scene.add(cyan);
    const violet=new THREE.PointLight(0x8655ff,85,34);violet.position.set(5,4,4);scene.add(violet);
    const pink=new THREE.PointLight(0xff4fc8,35,28);pink.position.set(0,6,-10);scene.add(pink);
    roomGroup=new THREE.Group();scene.add(roomGroup);
    const wallMat=new THREE.MeshStandardMaterial({color:0x0a1530,metalness:.35,roughness:.72,side:THREE.BackSide});
    const room=new THREE.Mesh(new THREE.BoxGeometry(24,8,24),wallMat);room.position.y=4;roomGroup.add(room);
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.MeshStandardMaterial({color:0x0b1530,metalness:.55,roughness:.38,side:THREE.DoubleSide}));floor.rotation.x=-Math.PI/2;floor.position.y=.015;roomGroup.add(floor);
    const ceiling=new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.MeshStandardMaterial({color:0x090e25,metalness:.25,roughness:.6,side:THREE.DoubleSide}));ceiling.rotation.x=Math.PI/2;ceiling.position.y=7.98;roomGroup.add(ceiling);
    const grid=new THREE.GridHelper(24,32,0x087eaa,0x17315b);grid.position.y=.035;roomGroup.add(grid);
    const edges=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(24,8,24)),new THREE.LineBasicMaterial({color:0x23cfee,transparent:true,opacity:.55}));edges.position.y=4;roomGroup.add(edges);
    panel(roomGroup,"SanaDemo","SMART DIGITAL EXPERIENCE",[0,4.5,-11.78],[0,0,0],"#61efff");
    panel(roomGroup,"امکانات","FEATURES • EXPLORE",[0,4.5,11.78],[0,Math.PI,0],"#c1a3ff");
    panel(roomGroup,"درباره ما","ABOUT • OUR VISION",[-11.78,4.5,0],[0,Math.PI/2,0],"#7ef6dc");
    panel(roomGroup,"ارتباط","CONTACT • CONNECT",[11.78,4.5,0],[0,-Math.PI/2,0],"#ff9bd9");
    const ringMat=new THREE.MeshStandardMaterial({color:0x31ddff,emissive:0x087baf,emissiveIntensity:1.7,metalness:.65,roughness:.22});
    const core=new THREE.Mesh(new THREE.IcosahedronGeometry(1.18,2),new THREE.MeshStandardMaterial({color:0x183e78,metalness:.72,roughness:.2,emissive:0x073c70,emissiveIntensity:.8}));
    core.position.set(0,3.15,-5.5);roomGroup.add(core);
    for(let i=0;i<3;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(1.8+i*.35,.025,12,120),ringMat.clone());ring.position.copy(core.position);ring.rotation.set(.6+i*.48,.35+i*.6,.2);roomGroup.add(ring);ring.userData.spin=.18+i*.09;}
    const orbGeo=new THREE.SphereGeometry(.12,16,16);
    for(let i=0;i<34;i++){const m=new THREE.Mesh(orbGeo,new THREE.MeshBasicMaterial({color:i%3===0?0xb78cff:0x43eaff}));m.position.set((Math.random()-.5)*19,1+Math.random()*5,(Math.random()-.5)*19);m.userData.phase=Math.random()*Math.PI*2;roomGroup.add(m);}
    const glow=new THREE.PointLight(0x18dfff,25,12);glow.position.copy(core.position);roomGroup.add(glow);
    return roomGroup;
  }
  function setCamera(){const cp=Math.cos(pitch);const dir=new THREE.Vector3(Math.sin(yaw)*cp,Math.sin(pitch),-Math.cos(yaw)*cp);camera.lookAt(camera.position.clone().add(dir));}
  function animate(){
    if(disposed)return;
    raf=requestAnimationFrame(animate);
    const dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;
    if(!dragging&&!reduced)targetYaw+=dt*.045;
    yaw+=(targetYaw-yaw)*Math.min(1,dt*5);pitch+=(targetPitch-pitch)*Math.min(1,dt*5);setCamera();
    roomGroup.children.forEach(o=>{if(o.userData.spin)o.rotation.z+=dt*o.userData.spin;if(o.userData.phase!==undefined)o.position.y+=Math.sin(t*.7+o.userData.phase)*dt*.08;});
    renderer.render(scene,camera);
  }
  function resize(){if(!renderer)return;renderer.setSize(innerWidth,innerHeight,false);renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<700?1.35:1.8));camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
  function startDrag(e){
    if(!document.body.classList.contains("sd-room-rotate-mode"))return;
    if(e.target.closest("a,button,input,textarea,select,[contenteditable=true]"))return;
    dragging=true;pointerId=e.pointerId;lastX=e.clientX;lastY=e.clientY;document.body.classList.add("sd-room-dragging");
  }
  function moveDrag(e){
    if(!dragging||e.pointerId!==pointerId)return;
    const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;
    targetYaw-=dx*.006;targetPitch=clamp(targetPitch+dy*.004,-1.12,1.12);
  }
  function endDrag(){dragging=false;pointerId=null;document.body.classList.remove("sd-room-dragging");}
  try{
    renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance"});
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<700?1.35:1.8));renderer.setSize(innerWidth,innerHeight,false);
    buildRoom();resize();animate();document.body.classList.add("sd-room-enabled");
  }catch(err){console.error("SanaDemo 360 room:",err);showStatus("مرورگر یا دستگاه از اجرای گرافیک سه‌بعدی پشتیبانی نمی‌کند.");return;}
  modeButton.addEventListener("click",()=>{
    const active=document.body.classList.toggle("sd-room-rotate-mode");
    modeButton.setAttribute("aria-pressed",String(active));
    modeButton.textContent=active?"پایان چرخش":"چرخش اتاق";
    showStatus(active?"حالت چرخش فعال شد؛ صفحه را بکش تا اطراف اتاق را ببینی.":"حالت مرور عادی فعال شد.");
  });
  resetButton.addEventListener("click",()=>{targetYaw=.25;targetPitch=-.05;showStatus("نمای اتاق به حالت اولیه برگشت.");});
  document.addEventListener("pointerdown",startDrag);
  document.addEventListener("pointermove",moveDrag);
  document.addEventListener("pointerup",endDrag);
  document.addEventListener("pointercancel",endDrag);
  window.addEventListener("resize",resize);
  window.addEventListener("pagehide",()=>{disposed=true;cancelAnimationFrame(raf);renderer.dispose();});
})();
