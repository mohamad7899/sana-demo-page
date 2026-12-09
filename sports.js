'use strict';
const form=document.getElementById('sport-form');
const choices=document.getElementById('sport-choices');
const field=document.getElementById('sports-question');
const examples={فوتبال:field.placeholder,والیبال:'مثلاً آخرین بازی تیم ملی والیبال ایران چند چند شد؟',فوتسال:'مثلاً برنامهٔ بازی‌های تیم ملی فوتسال ایران چیه؟',کشتی:'مثلاً آخرین نتایج کشتی آزاد ایران رو پیدا کن.'};
form.addEventListener('change',()=>{
 const sport=form.elements.sport.value;
 document.getElementById('question-label').textContent='از سانا دربارهٔ '+sport+' بپرس';
 field.placeholder=examples[sport]||'اسم تیم، ورزشکار یا مسابقه را بنویس.';
});
const histories=new Map();
const panel=document.createElement('section');panel.className='entry';panel.hidden=true;
const avatar=document.createElement('div'),log=document.createElement('div'),voice=document.createElement('button');voice.type='button';voice.textContent='پخش پاسخ';panel.append(avatar,log,voice);form.append(panel);
const icons={'فوتبال':'⚽','والیبال':'🏐','فوتسال':'🥅','کشتی':'🤼'};
function render(){const sport=form.elements.sport.value;panel.hidden=false;avatar.textContent=(icons[sport]||'🏅')+' متخصص '+sport;avatar.style.cssText='font-size:2rem;padding:16px;background:#102e32;border-radius:12px';log.replaceChildren();for(const item of histories.get(sport)||[]){const p=document.createElement('p');p.textContent=(item.role==='user'?'شما: ':'متخصص: ')+item.content;log.append(p);}}
form.addEventListener('change',render);render();
function speak(t){if(!t||!window.speechSynthesis)return; speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='fa-IR';speechSynthesis.speak(u);}
voice.onclick=()=>speak((histories.get(form.elements.sport.value)||[]).filter(x=>x.role==='assistant').at(-1)?.content);
form.addEventListener('submit',async event=>{event.preventDefault();const q=field.value.trim();if(!q)return;const sport=form.elements.sport.value;const h=histories.get(sport)||[];histories.set(sport,h);const history=h.slice(-6);h.push({role:'user',content:q});field.value='';render();const status=document.getElementById('sport-status');status.textContent='در حال بررسی منابع...';const btn=form.querySelector('button[type=submit]');btn.disabled=true;try{const res=await fetch('https://sana-admin-panel.pages.dev/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'در نقش متخصص '+sport+' پاسخ بده: '+q,history})});const data=await res.json();if(!res.ok||!data.answer)throw Error();h.push({role:'assistant',content:data.answer});if(form.elements.sport.value===sport){render();for(const source of data.sources||[]){try{const url=new URL(source.url);if(url.protocol!=='https:')continue;const a=document.createElement('a');a.href=url.href;a.textContent=source.title||url.hostname;a.target='_blank';a.rel='noopener noreferrer';log.append(a,document.createElement('p'));}catch{}}speak(data.answer);}status.textContent='';}catch{status.textContent='ارتباط با متخصص برقرار نشد؛ دوباره تلاش کن.';}finally{btn.disabled=false;}});
function publicURL(value){if(typeof value!=='string'||!value.trim())return '';try{const u=new URL(value,location.href);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
async function loadExtraSports(){
 const api='https://qtuhpiybzgaepdndjlvf.supabase.co/rest/v1/page_sections';
 const key='sb_publishable_7ZXhYgrrVKNNh5VuOnF-zw_6rBYAwkj';
 const params=new URLSearchParams({select:'section_key,content',page_slug:'eq.index',section_key:'like.sportcard_*',is_published:'eq.true',is_visible:'eq.true',order:'sort_order.asc,section_key.asc'});
 const response=await fetch(api+'?'+params,{headers:{apikey:key},signal:AbortSignal.timeout(6000)});if(!response.ok)return;
 const seen=new Set(Object.keys(examples));
 for(const row of await response.json()){
  const data=row.content||{},name=typeof data.title==='string'?data.title.trim().slice(0,80):'';
  if(!name||seen.has(name)||!row.section_key?.startsWith('sportcard_'))continue;seen.add(name);
  const group=document.createElement('div'),card=document.createElement('label'),radio=document.createElement('input'),label=document.createElement('span');card.className='choice';radio.type='radio';radio.name='sport';radio.value=name;label.textContent=[data.icon,name].filter(Boolean).join(' ');card.append(radio,label);
  const imageURL=publicURL(data.image_url);if(imageURL){const image=document.createElement('img');image.alt='';image.loading='lazy';image.src=imageURL;card.append(image);}
  if(data.text){const note=document.createElement('small');note.textContent=String(data.text).slice(0,130);card.append(note);}
  const url=publicURL(data.button_url);if(url){const a=document.createElement('a');a.className='custom-link';a.href=url;a.textContent=data.button_text||'مشاهدهٔ منبع';group.append(card,a);choices.append(group);}else choices.append(card);
 }
}
void loadExtraSports().catch(()=>{});
