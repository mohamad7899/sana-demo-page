/* SanaDemo orbital card pointer depth — no external libraries */
document.addEventListener("DOMContentLoaded",function(){
  const stage=document.querySelector("#dashboard .sd-orbit-grid");
  if(!stage || !window.matchMedia("(pointer:fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const cards=[...stage.querySelectorAll(":scope > .dashboard-card")];
  stage.addEventListener("pointermove",function(event){
    const rect=stage.getBoundingClientRect();
    const x=(event.clientX-rect.left)/rect.width-.5;
    const y=(event.clientY-rect.top)/rect.height-.5;
    cards.forEach((card,index)=>{
      const depth=(index%3+1)*1.5;
      card.style.setProperty("--pointer-rotate-y",(x*9*depth/3).toFixed(2)+"deg");
      card.style.setProperty("--pointer-rotate-x",(-y*7*depth/3).toFixed(2)+"deg");
    });
  },{passive:true});
  stage.addEventListener("pointerleave",function(){
    cards.forEach(card=>{
      card.style.setProperty("--pointer-rotate-x","0deg");
      card.style.setProperty("--pointer-rotate-y","0deg");
    });
  });
});
