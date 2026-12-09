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
form.addEventListener('submit',event=>{
 event.preventDefault();const text=field.value.trim();if(!text){field.focus();return;}
 const question=form.elements.sport.value+'؛ '+text;
 try{sessionStorage.setItem('sana-sports-question',JSON.stringify({question,time:Date.now()}));}
 catch{document.getElementById('sport-status').textContent='مرورگر اجازهٔ انتقال سؤال را نداد. می‌توانی از صفحهٔ خانه به سانا پیام بدهی.';return;}
 location.assign('index.html#sports-ask');
});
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
