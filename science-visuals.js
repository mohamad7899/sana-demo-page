// The only input to a plot is a bounded array of numbers. Formula text is
// displayed as text, never executed or interpreted as vector markup.
const mint='#7fe7d2',gold='#ffd07c',ink='#d8edee',muted='#90adb7';
const fmt=n=>Number(n.toPrecision(5)).toString();
export function curveAt(c,x){
  let y=0,slope=0;
  for(let i=c.length-1;i>=0;i--){slope=slope*x+y;y=y*x+c[i];}
  return {y,slope};
}
// Circular Earth orbit, spherical mean radius (km) and GM (km³/s²).
// https://ssd.jpl.nasa.gov/planets/phys_par.html
// https://ssd.jpl.nasa.gov/sats/phys_par/
export function orbitAt(height){
  const radius=6371.0084+height;
  return {radius,speed:Math.sqrt(398600.436/radius)};
}
export function canPlot(p){
  if(p?.kind==='curve')return Array.isArray(p.coefficients)&&p.coefficients.length>0&&p.coefficients.length<=13&&p.coefficients.every(n=>Number.isSafeInteger(n)&&Math.abs(n)<10000000);
  return ['orbit','velocity','speed','disk','circle'].includes(p?.kind);
}
const html=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el;};
function svgNode(parent,tag,attrs,content=''){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [name,value] of Object.entries(attrs))node.setAttribute(name,String(value));
  if(content)node.textContent=content;
  parent.append(node);return node;
}
function drawing(root){
  const line=(x1,y1,x2,y2,stroke,w=1.6,dash='none')=>svgNode(root,'line',{x1,y1,x2,y2,stroke,'stroke-width':w,'stroke-dasharray':dash});
  const circle=(cx,cy,r,fill,stroke='none',w=1.5)=>svgNode(root,'circle',{cx,cy,r,fill,stroke,'stroke-width':w});
  const label=(x,y,text,fill=ink,size=13,anchor='middle')=>svgNode(root,'text',{x,y,fill,'font-size':size,'font-family':'system-ui,sans-serif','text-anchor':anchor,direction:'ltr'},text);
  const arrow=(x,y,u,v,col)=>{
    const a=Math.atan2(v-y,u-x);
    line(x,y,u,v,col,2.4);
    for(const angle of [a-.45,a+.45])line(u,v,u-9*Math.cos(angle),v-9*Math.sin(angle),col,2.4);
  };
  return {line,circle,label,arrow};
}
function curvePlot(root,c,x){
  const {line,label,circle}=drawing(root);
  const samples=Array.from({length:301},(_,i)=>curveAt(c,i/50-3).y);
  const low=Math.min(0,...samples),high=Math.max(0,...samples);
  const extra=Math.max(.15,(high-low)*.12),top=high+extra,bottom=low-extra;
  const X=n=>178+n*46,Y=n=>13+(top-n)*158/(top-bottom);
  for(let i=-3;i<=3;i++)line(X(i),10,X(i),174,'#22404c',1);
  for(let i=0;i<5;i++)line(40,13+39.5*i,316,13+39.5*i,'#22404c',1);
  line(34,Y(0),323,Y(0),muted);
  line(X(0),8,X(0),175,muted);
  label(330,Y(0)+4,'x',muted);label(189,13,'y',muted);
  for(const n of [-3,-2,-1,0,1,2,3])label(X(n),188,String(n),muted,11);
  for(const n of [low,high])if(n!==0)label(36,Y(n)+4,Math.abs(n)>999? n.toExponential(0):fmt(n),muted,10,'end');
  const {y,slope}=curveAt(c,x);
  line(X(x),Y(y),X(x),Y(0),gold,1.3,'4 4');
  const clip=n=>Math.min(3,Math.max(-3,n));
  const l=slope?clip(x+((slope>0?bottom:top)-y)/slope):-3;
  const r=slope?clip(x+((slope>0?top:bottom)-y)/slope):3;
  svgNode(root,'polyline',{points:samples.map((v,i)=>X(i/50-3)+','+Y(v)).join(' '),fill:'none',stroke:mint,'stroke-width':2.8,'stroke-linejoin':'round'});
  line(X(l),Y(y+(l-x)*slope),X(r),Y(y+(r-x)*slope),gold,2.1,'6 4');
  circle(X(x),Y(y),5,gold,'#08191e',2);
  return 'x = '+fmt(x)+'     y = '+fmt(y)+'     y′ = '+fmt(slope);
}
function orbitPlot(root,h){
  const {line,label,circle,arrow}=drawing(root);
  const {radius,speed}=orbitAt(h),earth=76*6371.0084/radius;
  circle(115,98,76,'none','#477583',1.8);
  circle(115,98,earth,'#16465d','#65c6ca',1.5);
  for(const f of [.4,.74])svgNode(root,'ellipse',{cx:115,cy:98,rx:earth*f,ry:earth,stroke:'#30677b',fill:'none'});
  line(115-earth,98,115+earth,98,'#40788a',1);
  line(115,98,191,98,mint,2,'4 3');circle(115,98,3,mint);
  label(115,117,'Earth',ink,12);label(150,90,'r',mint,15);
  arrow(191,98,191,98-8*speed,gold);circle(191,98,5,ink,'#0c202a');
  label(203,97-8*speed,'v',gold,16);
  label(263,78,'v = √(GM / r)',gold,16);
  label(263,104,'r = R + h',mint,14);
  label(263,130,'r ≈ '+Math.round(radius)+' km',muted,12);
  return 'h = '+h+' km     v ≈ '+speed.toFixed(3)+' km/s';
}
function travelPlot(root,t){
  const {arrow,line,circle,label}=drawing(root);
  // 3 m north, 4 m east in t seconds.
  line(86,149,86,38,mint,3);arrow(86,38,234,38,mint);
  arrow(86,149,234,38,gold);
  circle(86,149,4,ink);circle(234,38,4,ink);
  label(160,27,'4 m',mint);label(63,97,'3 m',mint);
  label(193,103,'5 m',gold);label(82,170,'A');label(249,40,'B');
  return 'L / Δt = '+fmt(7/t)+' m/s     |Δr| / Δt = '+fmt(5/t)+' m/s';
}
function circlePlot(root,r){
  const {circle,line,label}=drawing(root);
  circle(113,96,r*8,'#143840',mint,2);line(113,96,113+r*8,96,gold,2);
  circle(113,96,3,gold);label(114+4*r,88,'r',gold);
  label(250,84,'A = πr²',mint,18);label(250,114,'C = 2πr',ink,17);
  return 'r = '+r+'     A ≈ '+fmt(Math.PI*r*r)+'     C ≈ '+fmt(2*Math.PI*r);
}
export function diagram(part){
  if(!canPlot(part))return null;
  const configs={
    curve:['نقطهٔ تماس',-3,3,.1,1,'منحنی فیروزه‌ای تابع است. خط طلایی مماس است و شیبش با مشتق در نقطهٔ انتخابی برابر است.',(root,x)=>curvePlot(root,part.coefficients,x)],
    orbit:['ارتفاع از سطح زمین به کیلومتر',200,36000,100,400,'نمونهٔ مدار دایره‌ای زمین با شعاع میانگین. پیکان طلایی سرعت مماسی را نشان می‌دهد. در ارتفاع بیشتر، تندی مداری کمتر است.',orbitPlot],
    travel:['زمان به ثانیه',1,20,1,5,'مسیر فیروزه‌ای ۷ متر و اندازهٔ جابه‌جایی طلایی ۵ متر است. با تغییر زمان، تندی متوسط و اندازهٔ سرعت متوسط را مقایسه کن.',travelPlot],
    circle:['شعاع',1,10,.5,6,'خط طلایی شعاع است. با دو برابر شدن شعاع، محیط دو برابر و مساحت چهار برابر می‌شود.',circlePlot]
  };
  const key=['velocity','speed'].includes(part.kind)?'travel':part.kind==='disk'?'circle':part.kind;
  const [name,min,max,step,value,caption,plot]=configs[key];
  const el=html('figure');el.className='sana-plot';
  const equation=html('bdi',part.equation);equation.dir='ltr';el.append(equation);
  const root=svgNode(el,'svg',{viewBox:'0 0 340 194',role:'img','aria-label':part.title,direction:'ltr'});
  const data=html('output');data.dir='ltr';
  const label=html('label'),nameEl=html('span'),slider=html('input');
  Object.assign(slider,{type:'range',min,max,step,value,dir:'ltr'});slider.setAttribute('aria-label',name);
  label.append(nameEl,slider);el.append(data,label,html('figcaption',caption));
  if(key==='orbit'){
    const source=html('a','داده‌های زمین از NASA / JPL');source.href='https://ssd.jpl.nasa.gov/sats/phys_par/';
    source.target='_blank';source.rel='noopener noreferrer';el.append(source);
  }
  const draw=()=>{
    root.replaceChildren();
    nameEl.textContent=name+'  '+Number(slider.value).toLocaleString('fa-IR');
    data.value=plot(root,+slider.value);
  };
  slider.addEventListener('input',draw);draw();
  return {el,reference:()=>[part.title,part.equation,part.note,caption,nameEl.textContent,data.value].join('\n')};
}
