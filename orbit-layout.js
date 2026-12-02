/* SanaDemo orbital parallax — pointer driven, motion-safe */
document.addEventListener("DOMContentLoaded",function(){
 const stage=document.querySelector("#dashboard .sd-orbit-grid");
 if(!stage || !window.matchMedia("(pointer:fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const cards=[...stage.querySelectorAll(":scope > .dashboard-card")];
 let frame=0,lastX=0,lastY=0;
 stage.addEventListener("pointermove",function(event){
  const rect=stage.getBoundingClientRect();
  lastX=(event.clientX-rect.left)/rect.width-.5;
  lastY=(event.clientY-rect.top)/rect.height-.5;
  if(frame)return;
  frame=requestAnimationFrame(function(){
   cards.forEach((card,index)=>{
    const strength=0.65+(index%4)*0.2;
    card.style.setProperty("--pointer-rotate-y",(lastX*12*strength).toFixed(2)+"deg");
    card.style.setProperty("--pointer-rotate-x",(-lastY*10*strength).toFixed(2)+"deg");
   });
   frame=0;
  });
 },{passive:true});
 stage.addEventListener("pointerleave",function(){
  cards.forEach(card=>{
   card.style.setProperty("--pointer-rotate-x","0deg");
   card.style.setProperty("--pointer-rotate-y","0deg");
  });
 });
});
