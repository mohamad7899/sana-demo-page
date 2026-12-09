'use strict';const choices=document.getElementById('sport-choices');
function publicURL(value){if(typeof value!=='string'||!value.trim())return '';try{const u=new URL(value,location.href);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
async function loadExtraSports(){
 const api='https://qtuhpiybzgaepdndjlvf.supabase.co/rest/v1/page_sections';
 const key='sb_publishable_7ZXhYgrrVKNNh5VuOnF-zw_6rBYAwkj';
 const params=new URLSearchParams({select:'section_key,content',page_slug:'eq.index',section_key:'like.sportcard_*',is_published:'eq.true',is_visible:'eq.true',order:'sort_order.asc,section_key.asc'});
 const response=await fetch(api+'?'+params,{headers:{apikey:key},signal:AbortSignal.timeout(6000)});if(!response.ok)return;
 const seen=new Set(['فوتبال','والیبال','فوتسال','کشتی']);
 for(const row of await response.json()){
  const data=row.content||{},name=typeof data.title==='string'?data.title.trim().slice(0,80):'';
  if(!name||seen.has(name)||!row.section_key?.startsWith('sportcard_'))continue;seen.add(name);
  const group=document.createElement('div'),card=document.createElement('a'),label=document.createElement('span');card.className='choice';card.href='sport-specialist.html?sport='+encodeURIComponent(name);card.style.textDecoration='none';label.textContent=[data.icon,name].filter(Boolean).join(' ');card.append(label);
  const imageURL=publicURL(data.image_url);if(imageURL){const image=document.createElement('img');image.alt='';image.loading='lazy';image.src=imageURL;card.append(image);}
  if(data.text){const note=document.createElement('small');note.textContent=String(data.text).slice(0,130);card.append(note);}
  const url=publicURL(data.button_url);if(url){const a=document.createElement('a');a.className='custom-link';a.href=url;a.textContent=data.button_text||'مشاهدهٔ منبع';group.append(card,a);choices.append(group);}else choices.append(card);
 }
}
void loadExtraSports().catch(()=>{});
