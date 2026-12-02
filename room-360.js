(() => {
  "use strict";
  const section=document.querySelector("#dashboard");
  const grid=section?.querySelector(".dashboard-grid");
  if(!section||!grid||section.querySelector(".sd-globe-stage")) return;

  const stage=document.createElement("div");
  stage.className="sd-globe-stage";
  stage.innerHTML=`
    <div class="sd-globe-instructions">برای چرخاندن کره، آن را با موس یا انگشت بکشید</div>
    <div class="sd-globe-scene" tabindex="0" role="group" aria-label="کره سه‌بعدی کارت‌های زنده SanaDemo">
      <div class="sd-globe-shell">
        <div class="sd-globe-wire sd-wire-one"></div>
        <div class="sd-globe-wire sd-wire-two"></div>
        <div class="sd-globe-wire sd-wire-three"></div>
        <div class="sd-globe-core"><span>✦</span><strong>SanaDemo</strong><small>LIVE DIGITAL WORLD</small></div>
        <div class="sd-globe-cards"></div>
      </div>
    </div>
    <div class="sd-globe-controls">
      <button type="button" class="sd-globe-auto" aria-pressed="true">توقف چرخش خودکار</button>
      <button type="button" class="sd-globe-reset">بازگشت به نمای اول</button>
      <span class="sd-globe-live">● زنده و تعاملی</span>
    </div>`;
  grid.parentNode.insertBefore(stage,grid);
  const cardLayer=stage.querySelector(".sd-globe-cards");
  const cards=[...grid.querySelectorAll(".dashboard-card")];
  grid.remove();
  cards.forEach((card,index)=>{
    card.classList.add("sd-globe-card");
    cardLayer.appendChild(card);
    const count=cards.length;
    const y=1-(index/(count-1))*2;
    const latitude=Math.asin(y);
    const longitude=index* Math.PI*(3-Math.sqrt(5));
    card.style.setProperty("--globe-lon",longitude+"rad");
    card.style.setProperty("--globe-lat",latitude+"rad");
    card.style.setProperty("--card-index",index);
  });

  const scene=stage.querySelector(".sd-globe-scene");
  const shell=stage.querySelector(".sd-globe-shell");
  const autoButton=stage.querySelector(".sd-globe-auto");
  let yaw=-.18,pitch=.04,velocityX=.0008,velocityY=0;
  let targetYaw=yaw,targetPitch=pitch;
  let dragging=false,lastX=0,lastY=0,lastTime=0,auto=true;
  let frame=0,previous=performance.now();
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduced){auto=false;autoButton.textContent="شروع چرخش خودکار";autoButton.setAttribute("aria-pressed","false");}

  function render(){
    shell.style.transform="rotateX("+pitch+"rad) rotateY("+yaw+"rad)";
    cards.forEach(card=>{
      card.style.transform="translate(-50%,-50%) rotateY("+card.style.getPropertyValue("--globe-lon")+") rotateX("+(-parseFloat(card.dataset.lat||"0"))+"rad) translateZ(var(--globe-radius))";
    });
  }
  cards.forEach(card=>card.dataset.lat=String(Math.asin(1-(cards.indexOf(card)/(cards.length-1))*2)));
  function tick(now){
    const dt=Math.min((now-previous)/1000,.04);previous=now;
    if(!dragging){
      if(auto)targetYaw+=dt*.19;
      else targetYaw+=velocityX*dt*60;
      targetPitch=clamp(targetPitch+velocityY*dt*60,-.72,.72);
      velocityX*=Math.pow(.94,dt*60);velocityY*=Math.pow(.92,dt*60);
    }
    yaw+=(targetYaw-yaw)*Math.min(1,dt*7);
    pitch+=(targetPitch-pitch)*Math.min(1,dt*7);
    render();frame=requestAnimationFrame(tick);
  }
  function down(e){
    if(e.target.closest("a,button"))return;
    dragging=true;lastX=e.clientX;lastY=e.clientY;lastTime=performance.now();
    scene.classList.add("is-dragging");scene.setPointerCapture?.(e.pointerId);
  }
  function move(e){
    if(!dragging)return;
    const now=performance.now(),dt=Math.max(8,now-lastTime);
    const dx=e.clientX-lastX,dy=e.clientY-lastY;
    targetYaw+=dx*.008;targetPitch=clamp(targetPitch+dy*.006,-.72,.72);
    velocityX=dx/dt*.012;velocityY=dy/dt*.009;
    lastX=e.clientX;lastY=e.clientY;lastTime=now;
  }
  function up(){dragging=false;scene.classList.remove("is-dragging");}
  scene.addEventListener("pointerdown",down);
  scene.addEventListener("pointermove",move);
  scene.addEventListener("pointerup",up);
  scene.addEventListener("pointercancel",up);
  scene.addEventListener("keydown",e=>{
    if(e.key==="ArrowLeft")targetYaw-=.18;
    if(e.key==="ArrowRight")targetYaw+=.18;
    if(e.key==="ArrowUp")targetPitch=clamp(targetPitch-.12,-.72,.72);
    if(e.key==="ArrowDown")targetPitch=clamp(targetPitch+.12,-.72,.72);
  });
  autoButton.addEventListener("click",()=>{
    auto=!auto;velocityX=0;velocityY=0;
    autoButton.textContent=auto?"توقف چرخش خودکار":"شروع چرخش خودکار";
    autoButton.setAttribute("aria-pressed",String(auto));
  });
  stage.querySelector(".sd-globe-reset").addEventListener("click",()=>{
    targetYaw=-.18;targetPitch=.04;velocityX=0;velocityY=0;
  });
  const resize=()=>{
    const mobile=innerWidth<650;
    stage.style.setProperty("--globe-radius",mobile?"205px":"315px");
  };
  resize();addEventListener("resize",resize);
  if(!reduced)frame=requestAnimationFrame(tick);else{render();}
  addEventListener("pagehide",()=>cancelAnimationFrame(frame),{once:true});
})();