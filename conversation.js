import { splitSpeech, openingAudio } from './speech-parts.js?v=20261221-9';
import { readRequest, mediaTerms, normalize } from './reply-mode.js?v=10cef03dcbb5999b';
import { Dialogue, recall, listItems, mayShareTurn } from './dialogue.js?v=7efaab87868ce394';
import { canPlot, diagram } from './science-visuals.js?v=20261221-1';

(() => {
'use strict';
const $=id=>document.getElementById(id);
const form=$('sana-conversation-form'), input=$('sana-chat-question'), log=$('sana-chat-log'),
  mic=$('sana-voice-message'), status=$('sana-voice-status'), send=$('sana-chat-send'),
  stop=$('sana-chat-stop'), replay=$('sana-chat-replay'), gallery=$('sana-chat-media'),
  mediaItems=$('sana-media-items'), mediaStatus=$('sana-media-status'), mediaTitle=$('sana-media-title');
if(!form||!input||!log||!mic||!status||!gallery)return;
const API='https://sana-admin-panel.pages.dev/api/';
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let lastTopic='',lastAnswer='',activeTurn=0,request=null,audio=null,busy=false,voiceActive=false,rec=null,relistenTimer=null,mediaRequest=null,mediaSeq=0,disposed=false,nativeVoice=null;
const sport=$('preview-card')?.hasAttribute('data-specialist') ? (new URLSearchParams(location.search).get('sport')||'فوتبال').slice(0,80) : '';
let thread=new Dialogue(sport);
const rememberControl=$('sana-remember-device');
const audioCache=new WeakMap();
let currentVideo=null,sceneCount=0,photos=[],currentPhoto=null,focus='',failedQuestion='',failedForce=null;
let lastReply=null,lastFormula='',lastWritten='',playing=null,awaiting='';
let subjectParts=[],chosenPart=null,activePlot=null;
let writtenOrigin=null;
let readingReply=false,listenErrors=0;
let typedQuestion='';
const setStatus=s=>{status.textContent=s;};
function storageNotice(){
  let notice=$('sana-memory-notice');
  if(!thread.unsaved){notice?.remove();return;}
  if(notice)return;
  notice=document.createElement('p');notice.id='sana-memory-notice';
  notice.className='sana-conversation-sub';notice.setAttribute('role','status');
  notice.textContent='بخشی از گفت‌وگو ذخیره نشد. فضای مرورگر و باز بودن این گفتگو در تب دیگه رو بررسی کن.';
  status.after(notice);
}
// The replay slot is free while a spoken answer is pending. Showing the
// already available text must not issue another request or stop narration.
function canRevealReply(){
  return busy&&readingReply&&lastReply&&playing?.id===activeTurn&&playing.reply===lastReply&&
    !lastReply.text&&!lastReply.entry?.written&&!lastReply.card?.isConnected;
}
function ui(){
  storageNotice();
  if(rememberControl){
    rememberControl.checked=thread.persistent;
    rememberControl.disabled=busy;
    $('sana-memory-label').textContent=thread.persistent?'حافظه روشن':'حافظه';
  }
  send.disabled=busy&&!readingReply;stop.disabled=!busy&&!voiceActive;
  const reveal=canRevealReply();
  replay.textContent=reveal?'نمایش متن':'پخش دوباره';
  replay.disabled=!reveal&&(busy||!lastAnswer);
  form.setAttribute('aria-busy',String(busy));
  mic.setAttribute('aria-pressed',String(voiceActive));
  mic.textContent=voiceActive?'■ پایان مکالمه صوتی':'🎙️ مکالمه صوتی';
}
function makeMessage(role,text){
  const item=document.createElement('article');item.className='sana-chat-message '+role;
  const label=document.createElement('strong');label.textContent=role==='user'?'شما':sport?'متخصص '+sport:'سانا';
  const body=document.createElement('p');body.textContent=text;item.append(label,body);
  return item;
}
function message(role,text){
  const item=makeMessage(role,text);
  log.append(item);
  log.scrollTop=log.scrollHeight;return item;
}
function cleanTopic(text){
  return String(text||'').normalize('NFKC').replace(/https?:\/\/\S+/gi,' ')
    .replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/[^\p{L}\p{N}\s-]/gu,' ')
    .replace(/\s+/g,' ').trim().slice(0,100);
}
const privateOrUnsafe=/\b(?:password|address|phone number|email|passport|credit card|porn|nude|gore)\b|شماره تلفن|شماره ملی|کد ملی|شماره کارت|آدرس منزل|رمز عبور|ایمیل|برهنه|جنسی|پورن|سکس|خودکشی/iu;
const topics=[
 [/رونالدو|cristiano ronaldo|cr7/i,'Cristiano Ronaldo goal','video'],
 [/(?:^|\s)مسی(?:\s|$)|lionel messi/i,'Lionel Messi goal','video'],
 [/برج ایفل|eiffel tower/i,'Eiffel Tower','image'],
 [/منظومه.?شمسی|solar system/i,'solar system planets','image'],
 [/چرخه.?آب|water cycle/i,'water cycle diagram','image'],
 [/ساختار.?سلول|سلول گیاهی|plant cell|animal cell/i,'cell anatomy diagram','image'],
 [/فتوسنتز|photosynthesis/i,'photosynthesis diagram','image'],
 [/آتشفشان|volcano/i,'volcano eruption','video'],
 [/رنگین.?کمان|rainbow/i,'rainbow','image'],
 [/گردش زمین|چرخش زمین|earth rotation/i,'Earth rotation animation','video'],
 [/حرکت ماه|خسوف|کسوف|lunar eclipse|solar eclipse/i,'lunar eclipse animation','video'],
 [/شفق قطبی|aurora borealis/i,'aurora borealis timelapse','video'],
 [/موتور چهارزمانه|four stroke engine/i,'four stroke engine animation','video']
];
function renderAnswer(card,reply) {
  const body=card.querySelector('p');
  if(!reply.formula){body.textContent=reply.content;return;}
  const rows=reply.content.split(/\n+/);
  const fragments=[];
  for(const row of rows){
    const value=row.trim();
    if(!value)continue;
    const equation=/^[^آ-ی]*[=≈≃↔→⇒∝≠≤≥<>]|^[A-Za-z0-9ΔΣπμλθρΩαβγ√∫][^آ-ی]*$/.test(value);
    const el=document.createElement(equation?'code':'span');
    const heading=reply.parts?.some(part=>part.title===value);
    el.className=equation?'sana-equation':heading?'sana-section-title':'sana-symbols';
    el.dir=equation?'ltr':'auto';
    el.textContent=value;
    fragments.push(el);
  }
  body.replaceChildren(...fragments);
  if(reply.parts?.some(canPlot)&&!card.querySelector('.sana-formula-actions')){
    const actions=document.createElement('div');actions.className='sana-formula-actions';
    for(const part of reply.parts.filter(canPlot)){
      const button=document.createElement('button');button.type='button';button.className='sana-scene-button';
      button.textContent=part.kind==='curve'?'رسم نمودار تابع':part.kind==='orbit'?'نمایش مدار':'نمایش شکل '+part.title;
      button.addEventListener('click',()=>{
        if(busy&&!readingReply)return;
        if(busy)cancelTurn(true);
        subjectParts=reply.parts;lastFormula=reply.content;
        showDiagram(part,button.textContent);ui();laterListen();
      });
      actions.append(button);
    }
    card.append(actions);
  }
}
function display(reply,{reveal=false}={}) {
  const existing=reply.card?.isConnected;
  if(!existing)reply.card=message('assistant','');
  renderAnswer(reply.card,reply);
  lastWritten=reply.content;writtenOrigin=reply.entry||null;
  if(reply.entry&&!reply.entry.written){reply.entry.written=true;thread.save(reply.entry);storageNotice();}
  // A long reply should start at its beginning. Do not steal the scroll
  // position from somebody reading earlier lines during a continuation.
  if(!existing||reveal){
    log.scrollTop+=reply.card.getBoundingClientRect().top-log.getBoundingClientRect().top-6;
  }
}
function remember(q,content,meta={}){
  const entry=thread.add(q,content,{topic:lastTopic,...(busy&&typedQuestion!==q?{asked:typedQuestion}:{}),...meta});
  storageNotice();
  return entry;
}
// Only render a page at a time on reload. Reading older pages must not
// change the active subject, replay target, or presentation of a spoken reply.
const pageSize=40;
let firstVisible=0;
function insertEarlier(){
  const end=firstVisible;
  if(!end)return;
  firstVisible=Math.max(0,end-pageSize);
  const fragment=document.createDocumentFragment();
  if(firstVisible){
    const more=document.createElement('button');
    more.type='button';more.className='sana-scene-button';more.id='sana-chat-earlier';
    more.textContent='نمایش پیام‌های قبلی';
    more.addEventListener('click',()=>{
      const anchor=more.nextElementSibling;
      const before=anchor?.getBoundingClientRect().top;
      more.remove();insertEarlier();
      // Reveal the preceding messages while keeping a little visual overlap.
      if(anchor)log.scrollTop+=anchor.getBoundingClientRect().top-before-log.clientHeight*.75;
      log.focus({preventScroll:true});
    });
    fragment.append(more);
  }
  for(let i=firstVisible;i<end;i++){
    const entry=thread.turns[i];
    fragment.append(makeMessage('user',entry.asked||entry.q));
    if(!entry.written)continue;
    const card=makeMessage('assistant','');
    renderAnswer(card,entry);fragment.append(card);
    if(lastReply?.entry===entry)lastReply.card=card;
  }
  log.prepend(fragment);
}
function restoreThread(){
  // Rebuild focus independently of the DOM page. Never replay media on reload.
  for(const entry of thread.turns){
    lastTopic=entry.topic;
    if(['image','video','diagram'].includes(entry.kind)){
      if(entry.kind==='diagram'&&entry.parts?.length){
        subjectParts=entry.parts;chosenPart=subjectParts[entry.selected]||subjectParts[0];
        lastFormula=subjectParts.map(partText).join('\n\n');
      }else{subjectParts=[];chosenPart=null;}
      continue;
    }
    const parts=entry.parts||[],formula=entry.formula===true;
    if(formula)lastFormula=entry.content;
    if(!['chat','clarify'].includes(entry.kind)){
      subjectParts=parts;chosenPart=parts[entry.selected]||null;focus=formula?'formula':'answer';
    }
    lastAnswer=entry.content;
    lastReply={content:entry.content,formula,parts,card:null,conversational:entry.kind==='chat',entry};
    if(entry.written){lastWritten=entry.content;writtenOrigin=entry;}
  }
  firstVisible=thread.turns.length;
  insertEarlier();
  awaiting=thread.last?.awaiting||'';
  log.scrollTop=log.scrollHeight;
}
function resetThread(remote=false){
  endVoice(true);cancelTurn(true);clearMedia();
  if(remote)thread=new Dialogue(sport);
  else if(!thread.reset()&&thread.turns.length){
    setStatus('حافظه در تب دیگری تغییر کرده. برای دیدن وضعیت جدید صفحه رو باز کن.');ui();return;
  }
  firstVisible=0;log.replaceChildren();
  writtenOrigin=null;
  lastReply=null;lastAnswer=lastWritten=lastFormula=lastTopic=focus=failedQuestion=awaiting='';
  subjectParts=[];chosenPart=failedForce=playing=null;
  if(remote){
    restoreThread();ui();setStatus('تنظیمات حافظه در تب دیگه تغییر کرد.');return;
  }
  input.value='';setStatus(thread.unsaved?'پاک شدن حافظهٔ مرورگر تأیید نشد.':'گفت‌وگوی تازه شروع شد.');ui();input.focus({preventScroll:true});
}
function mediaTopic(q,type){
  const words=mediaTerms(q);
  const raw=words.length>=2?words:lastTopic;
  if(!raw||privateOrUnsafe.test(raw)||sensitiveSearch.test(raw)||!mayShareTurn({content:raw}))return '';
  const known=topics.find(([test])=>test.test(raw));
  let query=known?known[1]:cleanTopic(raw);
  if(type==='image'||!/گل|goal|هایلایت|highlights/i.test(raw))query=query.replace(/ goal$/i,'');
  return query;
}

// Normalize only public media links; strip tracking and share tokens.
function publicMediaURL(text){
 const hit=String(text).match(/https:\/\/[^\s<>"'،؟]+/i);if(!hit)return '';
 try{
  const u=new URL(hit[0].replace(/[),.;]+$/,''));if(u.username||u.password||u.port)return '';
  const h=u.hostname,p=u.pathname.split('/').filter(Boolean);let id='';
  if(['www.youtube.com','youtube.com','m.youtube.com','youtu.be'].includes(h)){
   id=h==='youtu.be'?p[0]:p[0]==='watch'?u.searchParams.get('v'):['shorts','embed','live'].includes(p[0])?p[1]:'';
   if(/^[A-Za-z0-9_-]{11}$/.test(id||''))return 'https://www.youtube.com/watch?v='+id;
  }
  if(['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(h)){
   id=p[0]==='video'?p[1]:p[0];if(/^\d{6,12}$/.test(id||''))return 'https://vimeo.com/'+id;
  }
  if(['instagram.com','www.instagram.com'].includes(h)&&['p','reel','reels','tv'].includes(p[0])&&/^[A-Za-z0-9_-]{5,30}$/.test(p[1]||''))return 'https://www.instagram.com/'+(p[0]==='reels'?'reel':p[0])+'/'+p[1]+'/';
  if(['t.me','telegram.me'].includes(h)){
   if(p[0]==='s')p.shift();
   if(p.length===2&&/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(p[0])&&/^\d{1,12}$/.test(p[1]))return 'https://t.me/'+p.join('/');
  }
  if(h==='archive.org'&&p[0]==='details'&&/^[A-Za-z0-9_.-]{1,100}$/.test(p[1]||''))return 'https://archive.org/details/'+p[1];
 }catch{}
 return '';
}
function trustedURL(raw,host){
 try{const u=new URL(raw);return u.protocol==='https:'&&u.hostname===host&&!u.username&&!u.password&&!u.port?u.href:'';}catch{return '';}
}
function externalLink(href,caption){
 const a=document.createElement('a');a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=caption;return a;
}
function mediaFallback(query,type,url){
 const row=document.createElement('div');row.className='sana-media-links';
  if(url&&publicMediaURL(url)===url){row.append(externalLink(url,'باز کردن پست یا فیلم عمومی در منبع ↗'));mediaItems.append(row);return;}
 const u=new URL('https://commons.wikimedia.org/wiki/Special:MediaSearch');
 u.searchParams.set('type',type);u.searchParams.set('search',query);
 row.append(externalLink(u.href,'جست‌وجو در Wikimedia Commons ↗'));
 if(type==='video'){
   const y=new URL('https://www.youtube.com/results');y.searchParams.set('search_query',query);row.append(externalLink(y.href,'YouTube ↗'));
   const a=new URL('https://archive.org/search');a.searchParams.set('query',query+' mediatype:movies');row.append(externalLink(a.href,'Internet Archive ↗'));
   const dm=new URL('https://www.dailymotion.com/search/'+encodeURIComponent(query)+'/videos');row.append(externalLink(dm.href,'Dailymotion ↗'));
   const hint=document.createElement('small');hint.textContent='لینک عمومی یک پست اینستاگرام، تلگرام یا Vimeo را هم می‌توانی در سؤال وارد کنی.';row.append(hint);
 }
 mediaItems.append(row);
}
async function requestJSON(path,payload,signal,timeout=16000,attempts=2){
 let lastError;
 for(let n=0;n<attempts;n++){
  if(signal?.aborted)throw Error('cancelled');
  const controller=new AbortController(),abort=()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,timeout);
  let retryable=true;
  try{
   const response=await fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal});
   if(!response.ok){
    retryable=[500,502,503,504].includes(response.status);
    const error=Error('service '+response.status);error.status=response.status;
    if(path==='assistant'&&response.status===429){
      const detail=await response.json().catch(()=>null);
      error.dailyQuota=detail?.code==='daily_ai_quota';
    }
    throw error;
   }
   const data=await response.json();
   if(path==='assistant'&&!(typeof data?.answer==='string'&&data.answer.trim()))throw Error('empty answer');
   return data;
  }catch(e){lastError=e;if(signal?.aborted||controller.signal.aborted||!retryable||n===attempts-1)throw e;}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
  if(path==='assistant')setStatus('در حال تلاش دوباره برای دریافت پاسخ…');
 }
 throw lastError||Error('service unavailable');
}

let youtubeAPI=null,dmAPI=null,vimeoAPI=null;
function getYouTubeAPI(){
 if(window.YT?.Player)return Promise.resolve(window.YT);
 if(youtubeAPI)return youtubeAPI;
 youtubeAPI=new Promise((resolve,reject)=>{
  let timer,poll,script=document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
  const finish=(err)=>{clearTimeout(timer);clearInterval(poll);if(err)reject(err);else resolve(window.YT);};
  if(!script){script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;document.head.append(script);}
  poll=setInterval(()=>{if(window.YT?.Player)finish();},150);timer=setTimeout(()=>finish(Error('YouTube API not available')),8000);
 }).catch(e=>{youtubeAPI=null;throw e;});
 return youtubeAPI;
}
function getDailymotionAPI(playerID){
 if(playerID&&!/^[a-zA-Z0-9_-]{3,30}$/.test(playerID))return Promise.reject(Error('Invalid player'));
 if(window.dailymotion?.createPlayer)return Promise.resolve(window.dailymotion);
 if(dmAPI)return dmAPI;
 dmAPI=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://geo.dailymotion.com/libs/player'+(playerID?'/'+playerID:'')+'.js';script.async=true;
  let settled=false;const timer=setTimeout(()=>finish(Error('Dailymotion SDK timeout')),6500);
  const finish=err=>{if(settled)return;settled=true;clearTimeout(timer);err?reject(err):resolve(window.dailymotion);};
  script.onload=()=>{if(window.dailymotion?.createPlayer)finish();else finish(Error('Dailymotion SDK unavailable'));};script.onerror=()=>finish(Error('Dailymotion SDK unavailable'));
  document.body.append(script);
 }).catch(e=>{dmAPI=null;throw e;});
 return dmAPI;
}
function getVimeoAPI(){
 if(window.Vimeo?.Player)return Promise.resolve(window.Vimeo);
 if(vimeoAPI)return vimeoAPI;
 vimeoAPI=new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='https://player.vimeo.com/api/player.js';script.async=true;
   const timer=setTimeout(()=>reject(Error('Vimeo SDK unavailable')),6500);
   script.onload=()=>{clearTimeout(timer);window.Vimeo?.Player?resolve(window.Vimeo):reject(Error('Vimeo SDK unavailable'));};
   script.onerror=()=>{clearTimeout(timer);reject(Error('Vimeo SDK unavailable'));};document.head.append(script);
 }).catch(e=>{vimeoAPI=null;throw e;});
 return vimeoAPI;
}
function disposeVideo(){
 const old=currentVideo;currentVideo=null;
 if(old)old.cleanup?.();
 sceneCount=0;
}
function goalList(goals){
 if(!Array.isArray(goals)||!goals.length)return null;
 const details=document.createElement('details'),label=document.createElement('summary'),list=document.createElement('ul');
 details.className='sana-goals';label.textContent='گل‌های بازی';details.append(label,list);
 for(const goal of goals){
  const row=document.createElement('li'),minute=document.createElement('bdi'),player=document.createElement('bdi'),team=document.createElement('span');
  minute.dir='ltr';minute.textContent=goal.minute+'′';player.textContent=goal.player;team.textContent=[goal.team,goal.own?'گل‌به‌خودی':''].filter(Boolean).join(' · ');
  row.append(minute,player,team);list.append(row);
 }
 return details;
}
function selectPhoto(index) {
  if(!photos[index])return null;
  currentPhoto=photos[index];focus='image';
  photos.forEach(photo=>photo.card.classList.toggle('selected',photo===currentPhoto));
  mediaStatus.textContent='عکس '+(index+1).toLocaleString('fa-IR')+' از '+photos.length.toLocaleString('fa-IR')+(currentPhoto.analysis?' · '+currentPhoto.analysis:'');
  return currentPhoto;
}
function clearMedia(){
  ++mediaSeq;
  mediaRequest?.abort();mediaRequest=null;
  disposeVideo();
  photos=[];currentPhoto=null;
  activePlot=null;
  if(focus==='image'||focus==='video'||focus==='diagram')focus='';
  gallery.hidden=true;mediaItems.replaceChildren();
}
function showDiagram(part,q){
  const plot=diagram(part);
  if(!plot)return false;
  clearMedia();
  chosenPart=part;activePlot=plot;focus='diagram';
  gallery.hidden=false;mediaTitle.textContent=part.kind==='orbit'?'مدار دایره‌ای دور زمین':part.title;
  mediaStatus.textContent='';mediaStatus.hidden=true;
  mediaItems.append(plot.el);
  const explain=document.createElement('button');
  explain.type='button';explain.className='sana-scene-button';
  explain.textContent='این شکل رو توضیح بده';
  explain.addEventListener('click',()=>void ask(explain.textContent));
  plot.el.append(explain);
  gallery.scrollTop=0;setStatus('');
  lastTopic=part.title;
  remember(q,'شکل تعاملی '+part.title+'\n'+part.equation,{kind:'diagram',parts:subjectParts,selected:subjectParts.indexOf(part)});
  gallery.scrollIntoView({block:'nearest'});
  return true;
}
async function explainPhoto(photo,q,signal){
  if(!photo)return 'عکسی برای توضیح انتخاب نشده.';
  const {item,img}=photo;
  const label=text=>{
    if(signal.aborted||currentPhoto!==photo)return;
    photo.analysis=text;
    selectPhoto(photos.indexOf(photo));
  };
  setStatus('سانا در حال بررسی همین عکس…');
  let timer,frame='';
  try{
    await Promise.race([img.decode(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('image timeout')),7000);})]);
    if(signal.aborted||currentPhoto!==photo)return '';
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,600/Math.max(img.naturalWidth,img.naturalHeight));
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    frame=canvas.toDataURL('image/jpeg',.74);
    if(frame.length>148000)frame=canvas.toDataURL('image/jpeg',.42);
  }catch{frame='';}finally{clearTimeout(timer);}
  if(signal.aborted||currentPhoto!==photo)return '';
  const still=frame&&frame.length<=148000?{frames:[{frame,seconds:0}]}:item.provider==='NASA'?{publicStill:true}:null;
  let reason='فقط توضیح ناشر، فایل عکس در دسترس نبود';
  if(still){
    try{
      const response=await requestJSON('avatar-scene',{type:'image',...still,source:item.source,title:item.title,question:q.slice(0,250)},signal,29000,1);
      if(!signal.aborted&&currentPhoto===photo&&typeof response.answer==='string'&&response.answer.trim()){
        label('تحلیل خود عکس');
        return response.answer.trim();
      }
    }catch(error){
      if(error.status===502||error.status===503)reason='فقط توضیح ناشر، تحلیل تصویر در دسترس نبود';
      else if(error.status===400||error.status===413)reason='فقط توضیح ناشر، قالب عکس پشتیبانی نشد';
      else if(error.status!==422)reason='فقط توضیح ناشر، ارتباط با سرویس تصویر قطع شد';
    }
  }
  if(signal.aborted||currentPhoto!==photo)return '';
  label(reason);
  return describeFromSource(item,q,signal,'عکس');
}
async function describeFromSource(item,q,signal,kind){
  const title=String(item.title||kind).slice(0,160);
  const description=String(item.description||'').replace(/https?:\/\/\S+|<[^>]*>/gi,' ').slice(0,300);
  const notice=kind==='عکس'?'به خود عکس برای بررسی مستقیم دسترسی نداشتم. ':'به فریم‌های فیلم دسترسی نداشتم. ';
  if(description){
    try{
      const data=await answerDetails('فقط متن ناشر را در یک جمله به فارسی روان خلاصه کن. هیچ جزئیاتی از خودت اضافه نکن.',signal,{noHistory:true,reference:'عنوان و توضیح ناشر '+kind+'، بدون دسترسی به خود تصویر. فقط محتوای توضیح ناشر در دسترس است. '+title+'\n'+description});
      if(data.answer.length<420&&!/می[‌ ]?(?:بین|توان دید)|دیده می|پس[‌ ]?زمینه|سمت (?:راست|چپ)|قابل مشاهده/.test(data.answer)){
        return notice+'طبق توضیحات ناشر، '+data.answer.replace(/^(?:(?:طبق|بر ?اساس) توضیح(?:ات)? ناشر[،,: ]*)+/,'');
      }
    }catch{}
  }
  return notice+'عنوانی که ناشر ثبت کرده «'+title+'» است.';
}

// When the service could not resolve a public photo, use the same short
// public term in the Wikimedia API. Never forward the conversation or cookies.
async function wikiPhoto(query,signal){
 if(typeof query!=='string'||query.length<2||query.length>100||privateOrUnsafe.test(query)||sensitiveSearch.test(query)||cleanTopic(query)!==query)return [];
 const title=query[0].toUpperCase()+query.slice(1);
 const base=/[\u0600-\u06ff]/.test(title)?'https://fa.wikipedia.org':'https://en.wikipedia.org';
 const api=new URL(base+'/w/api.php');
 api.search=new URLSearchParams({action:'query',prop:'pageimages',titles:title,redirects:'1',pilicense:'free',piprop:'thumbnail',pithumbsize:'500',format:'json',formatversion:'2',origin:'*'});
 const summary=base+'/api/rest_v1/page/summary/'+encodeURIComponent(title.replace(/ /g,'_'));
 const controller=new AbortController(),cancel=()=>controller.abort();
 const timer=setTimeout(cancel,5200);
 signal.addEventListener('abort',cancel,{once:true});
 try{
  const image=await Promise.any([api,summary].map(async url=>{
   const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/json'}});
   if(!response.ok)throw Error('article unavailable');
   const data=await response.json();
   const page=data.query?.pages?.[0]||(data.type==='standard'?data:null);
   const src=trustedURL(page?.thumbnail?.source,'upload.wikimedia.org');
   const path=src&&new URL(src).pathname;
   if(!path||!path.startsWith('/wikipedia/commons/'))throw Error('not a Commons photo');
   const file=path.split('/').at(path.startsWith('/wikipedia/commons/thumb/')?-2:-1);
   if(!file||!/\.(?:jpg|jpeg|png|webp|gif)$/i.test(file)||privateOrUnsafe.test(decodeURIComponent(file)))throw Error('unsupported image');
   return {type:'image',title:String(page.title||title).slice(0,140),url:src,source:'https://commons.wikimedia.org/wiki/File:'+file,provider:'Wikimedia Commons'};
  }));
  return [image];
 }catch{return [];}
 finally{cancel();clearTimeout(timer);signal.removeEventListener('abort',cancel);}
}

async function loadMedia(intent,matchReport=null){
 if(!intent)return null;
 clearMedia();const id=mediaSeq;
 gallery.hidden=false;gallery.scrollTop=0;mediaStatus.hidden=false;
 const timeline=goalList(matchReport?.goals);
 if(timeline)mediaItems.append(timeline);
 mediaTitle.textContent=intent.type==='video'?'فیلم‌های مرتبط':'تصاویر مرتبط';
 if(!intent.query&&!intent.url){mediaStatus.textContent='موضوع عمومی عکس یا فیلم را مشخص کن.';return null;}
 mediaStatus.textContent='در حال جست‌وجوی آنلاین…';
 const c=new AbortController();mediaRequest=c;const deadline=setTimeout(()=>c.abort(),45000);
 try{
  const data=await requestJSON('avatar-media',intent,c.signal,20000,2);if(id!==mediaSeq||disposed)return;
  if(intent.type==='image'&&data.ok&&data.publicQuery&&!data.items?.length&&!c.signal.aborted){
    data.items=await wikiPhoto(data.publicQuery,c.signal);
    if(id!==mediaSeq||disposed||c.signal.aborted)return;
  }
  let count=0;
  const candidates=[];
  for(const item of (Array.isArray(data.items)?data.items:[]).slice(0,12)){
    if(item.type!==intent.type||intent.type==='image'&&(item.embed||item.mode==='post'||item.mode==='embed'))continue;
    let source='',url='',embed='';
    if(item.mode==='embed'||item.mode==='post'){
      if(item.provider==='YouTube'&&/^[A-Za-z0-9_-]{11}$/.test(item.id||'')){
        source=trustedURL(item.source,'www.youtube.com');embed=trustedURL(item.embed,'www.youtube.com');
        if(embed&&new URL(embed).pathname!=='/embed/'+item.id)embed='';
      }else if(item.provider==='Dailymotion'&&/^x[a-z0-9]{5,20}$/.test(item.id||'')){
        source=trustedURL(item.source,'www.dailymotion.com');embed=trustedURL(item.embed,'geo.dailymotion.com');
        if(embed&&(!/^\/player(?:\/[a-zA-Z0-9_-]+)?\.html$/.test(new URL(embed).pathname)||new URL(embed).searchParams.get('video')!==item.id))embed='';
      }else if(item.provider==='Aparat'&&/^[A-Za-z0-9]{4,16}$/.test(item.id||'')){
        source=trustedURL(item.source,'www.aparat.com');embed=trustedURL(item.embed,'www.aparat.com');
        if(source!=='https://www.aparat.com/v/'+item.id||embed!=='https://www.aparat.com/video/video/embed/videohash/'+item.id+'/vt/frame')embed='';
      }else if(item.provider==='Vimeo'&&/^\d{6,12}$/.test(item.id||'')){
        source=trustedURL(item.source,'vimeo.com');embed=trustedURL(item.embed,'player.vimeo.com');
        if(!source||new URL(source).pathname!=='/'+item.id||!embed||new URL(embed).pathname!=='/video/'+item.id)embed='';
      }else if(item.provider==='Instagram'&&item.mode==='post'&&/^[A-Za-z0-9_-]{5,30}$/.test(item.id||'')){
        source=trustedURL(item.source,'www.instagram.com');embed=trustedURL(item.embed,'www.instagram.com');
        if(!source||!embed||!new RegExp('^/(?:p|reel|tv)/'+item.id+'/$').test(new URL(source).pathname)||embed!==source+'embed/')embed='';
      }else if(item.provider==='Telegram'&&item.mode==='post'&&/^[A-Za-z][A-Za-z0-9_]{4,31}\/\d{1,12}$/.test(item.id||'')){
        source=trustedURL(item.source,'t.me');embed=trustedURL(item.embed,'t.me');
        if(!source||!embed||new URL(source).pathname!=='/'+item.id||new URL(embed).pathname!=='/'+item.id||new URL(embed).searchParams.get('embed')!=='1')embed='';
      }
      if(!source||!embed)continue;
    }else{
      if(item.provider==='Internet Archive'&&intent.type==='video'&&/^[A-Za-z0-9_.-]{1,100}$/.test(item.id||'')){
        url=trustedURL(item.url,'archive.org');source=trustedURL(item.source,'archive.org');
        if(!source||!url||new URL(source).pathname!=='/details/'+item.id||!new URL(url).pathname.startsWith('/download/'+item.id+'/')||!/\.mp4$/i.test(new URL(url).pathname))continue;
      }else if(item.provider==='فوتبالی'&&intent.type==='video'&&/^\d{1,12}$/.test(item.id||'')){
        source=trustedURL(item.source,'footballi.net');url=trustedURL(item.url,'vod.cdnboks.com');
        if(!source||!url||!new URL(source).pathname.startsWith('/video/'+item.id+'/')||!/^\/foot\/upload\/videos\/\d{4}\/\d{2}\/\d{2}\/[A-Za-z0-9_-]+\.mp4$/.test(new URL(url).pathname))continue;
      }else if(item.provider==='NASA'&&intent.type==='image'){
        url=trustedURL(item.url,'images-assets.nasa.gov');source=trustedURL(item.source,'images.nasa.gov');
        if(!source||!url||!new URL(source).pathname.startsWith('/details/')||!new URL(url).pathname.startsWith('/image/')||!/\.(?:jpg|jpeg|png|webp)$/i.test(new URL(url).pathname))continue;
      }else if(item.provider==='NASA'&&intent.type==='video'){
        url=trustedURL(item.url,'images-assets.nasa.gov');source=trustedURL(item.source,'images.nasa.gov');
        if(!source||!url||!new URL(source).pathname.startsWith('/details/')||!new URL(url).pathname.startsWith('/video/')||!/\.mp4$/i.test(new URL(url).pathname))continue;
      }else{
        url=trustedURL(item.url,'upload.wikimedia.org');source=trustedURL(item.source,'commons.wikimedia.org');if(!url||!source)continue;
      }
    }
    candidates.push({...item,source,url,embed});
  }
  if(intent.type==='video'){
    let automaticCandidates=candidates;
    if(/ronaldo|messi/i.test(intent.query)){
      const rank=item=>{
        const title=String(item.title||'');
        if(/كواليس|کوالیس|behind.the.scenes|all goals|all.*goals|كل أهداف|compilation|training|تدريب/i.test(title))return -2;
        if(/^(?:هدف|goal\b)|(?:ronaldo|messi).{0,35}(?:goal|scores)|(?:كريستيانو|رونالدو|ميسي).{0,35}(?:هدف|يسجل)/i.test(title))return 2;
        return 0;
      };
      candidates.sort((a,b)=>rank(b)-rank(a)||Number(!!a.embed)-Number(!!b.embed)||((Date.parse(b.publishedAt)||0)-(Date.parse(a.publishedAt)||0)));
      // Do not auto-substitute a behind-the-scenes or training clip for a requested goal.
      if(candidates.length&&rank(candidates[0])>0)automaticCandidates=candidates.filter(item=>rank(item)>=0);
    }
    // Try different delivery routes before additional results from a failed platform.
    const providers=new Set(),primary=[],duplicates=[];
    for(const c of automaticCandidates){
      if(providers.has(c.provider))duplicates.push(c);else{primary.push(c);providers.add(c.provider);}
    }
    // Keep alternative embeds selectable, but don't cycle through several
    // players from the same unavailable service. Prefer native playback.
    const priority=item=>item.mode==='direct'?0:item.mode==='post'?3:item.provider==='Dailymotion'?2:1;
    automaticCandidates=[...primary,...duplicates.filter(item=>item.mode==='direct')].sort((a,b)=>priority(a)-priority(b));
    if(!candidates.length){
      if(timeline)timeline.open=true;
      mediaStatus.textContent=intent.recent?'ویدیوی جدید و قابل پخش تأیید نشد؛ فیلم قدیمی به جای جدید نمایش نمی‌دهم.':'ویدیوی قابل پخش پیدا نشد.';
      mediaFallback(intent.query,intent.type,intent.url);return null;
    }
    const controls=document.createElement('div');controls.className='sana-video-options';
    const playerArea=document.createElement('div');playerArea.className='sana-video-area';
    let renderSeq=0,manualSelection=null;
    const buttons=[];
    const renderVideo=(item,index)=>{
      disposeVideo();playerArea.replaceChildren();const token=++renderSeq;
      const card=document.createElement('figure');card.className='sana-media-card sana-video-primary';
      const slot=document.createElement('div');slot.className='sana-video-slot';card.append(slot);
      const title=String(item.title||'فیلم').slice(0,160);
      const note=document.createElement('p');note.className='sana-video-note';note.setAttribute('role','status');card.append(note);
      const actions=document.createElement('div');actions.className='sana-video-actions';
      const play=document.createElement('button');play.type='button';play.className='sana-scene-button';play.textContent=item.mode==='post'?'↗ باز کردن پست اصلی':'▶ شروع پخش';actions.append(play);card.append(actions);
      const sceneLabel=document.createElement('small');sceneLabel.className='sana-scene-label';
      const cap=document.createElement('figcaption');const titleEl=document.createElement('strong');titleEl.textContent=title;cap.append(titleEl);
      const credit=document.createElement('small');const date=item.publishedAt?new Date(item.publishedAt):null;
      credit.textContent=[...new Set([item.artist,item.license,item.provider,date&&!isNaN(+date)?'تاریخ انتشار: '+date.toLocaleDateString('fa-IR')+(intent.recent?' (نه الزاماً زمان رخداد)':''):null].filter(Boolean))].join(' · ').slice(0,350);
      cap.append(credit,sceneLabel,externalLink(item.source,'باز کردن فیلم در منبع ↗'));
      const explain=document.createElement('button');explain.type='button';explain.className='sana-scene-button';explain.textContent='🎙️ درباره همین فیلم نظر بده و تحلیل کن';
      explain.addEventListener('click',()=>void ask('درباره همین فیلم و صحنه نظر بده و تحلیل کن.'));
      cap.append(explain);card.append(cap);playerArea.append(card);
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
      let v=null,iframe=null,yt=null,dm=null,vm=null,timer=null,ytPoll=null,ytRetry=null,settled=false,cleaned=false,corsRetried=false,relayRetried=false,readyResolve;
      const ready=new Promise(resolve=>{readyResolve=resolve;});
      const selection={item,matchReport,video:null,sceneLabel,ready,status:'loading',cleanup:null};
      currentVideo=selection;focus='video';
      const active=()=>!cleaned&&!disposed&&currentVideo===selection&&token===renderSeq&&id===mediaSeq;
      const settle=(status)=>{if(settled)return;settled=true;clearTimeout(timer);readyResolve(status);};
      const showPoster=()=>{
        slot.replaceChildren();
        const poster=trustedURL(item.poster,item.provider==='YouTube'?'i.ytimg.com':'upload.wikimedia.org');
        if(poster){const img=document.createElement('img');img.src=poster;img.alt='تصویر معرفی فیلم: '+title;img.addEventListener('error',()=>{img.remove();},{once:true});slot.append(img);}
        const placeholder=document.createElement('div');placeholder.className='sana-video-placeholder';placeholder.textContent='این منبع اجازه پخش داخل سایت را نداد یا فیلم قابل بارگذاری نیست.';slot.append(placeholder);
      };
      const update=(state,label)=>{
        if(!active())return;
        selection.status=state;card.dataset.playback=state;note.textContent=label;
        if(state==='playing'){
          play.textContent='⏸ مکث فیلم';mediaStatus.textContent='فیلم در حال پخش است؛ هم‌زمان با سانا گفت‌وگو کن.';settle(state);
        }else if(state==='blocked'){
          play.textContent='▶ شروع پخش';mediaStatus.textContent='مرورگر پخش خودکار را محدود کرده است.';settle(state);
        }else if(state==='failed'){
          play.textContent='↻ تلاش دوباره برای پخش';settle(state);
        }else if(state==='unverified'){play.textContent='▶ شروع پخش';settle(state);}
        else if(state==='post'){play.textContent='↗ باز کردن پست اصلی';settle(state);}
        else if(state==='paused'||state==='ended'){play.textContent='▶ شروع پخش';if(state==='ended')mediaStatus.textContent='پخش فیلم تمام شد؛ مکالمه ادامه دارد.';}
      };
      const failed=reason=>{
        if(!active())return;update('failed',reason);clearInterval(ytPoll);clearTimeout(ytRetry);
        // Only replace the player if failure was actually reported, never cover working controls.
        if(yt){try{yt.destroy();}catch(_){}yt=null;}if(dm){try{dm.destroy();}catch(_){}dm=null;}if(vm){try{Promise.resolve(vm.destroy()).catch(()=>{});}catch(_){}vm=null;}if(v){v.pause();selection.video=null;v=null;}iframe=null;showPoster();
      };
      selection.cleanup=()=>{
        if(cleaned)return;cleaned=true;settle('cancelled');clearInterval(ytPoll);clearTimeout(ytRetry);
        if(yt)try{yt.destroy();}catch(_){}if(dm)try{dm.destroy();}catch(_){}if(vm)try{Promise.resolve(vm.destroy()).catch(()=>{});}catch(_){}if(v){try{v.pause();v.removeAttribute('src');v.load();}catch(_){}}
        slot.replaceChildren();
      };
      play.addEventListener('click',()=>{
        if(!active())return;
        manualSelection=selection;
        if(item.mode==='post'){window.open(item.source,'_blank','noopener,noreferrer');return;}
        if(selection.status==='failed'){
          manualSelection=renderVideo(item,index);return;
        }
        if(v){if(selection.status==='playing'&&!v.paused&&!v.ended){v.pause();return;}v.play().catch(()=>update('blocked','برای آغاز فیلم از دکمه پخش خود فیلم استفاده کن.'));return;}
        if(yt){try{if(selection.status==='playing'){yt.pauseVideo();}else{yt.mute();yt.playVideo();}}catch(_){update('unverified','برای شروع از کنترل‌های خود پخش‌کننده استفاده کن.');}return;}
        if(dm){try{const r=selection.status==='playing'?dm.pause():dm.play();Promise.resolve(r).catch(()=>update('blocked','برای شروع از کنترل‌های خود فیلم استفاده کن.'));}catch(_){}return;}
        if(vm){try{Promise.resolve(selection.status==='playing'?vm.pause():vm.play()).catch(()=>update('blocked','پخش محدود شده؛ از کنترل داخلی فیلم استفاده کن.'));}catch(_){}return;}
        if(iframe){const p=new URL(iframe.src);if(item.provider==='YouTube'){p.searchParams.set('autoplay','1');p.searchParams.set('mute','1');}iframe.src=p.href;update('unverified','اگر پخش خودکار ممکن نبود، دکمه پخش روی فیلم را بزن.');}
      });
      timer=setTimeout(()=>{if(active()&&!settled)update('unverified','شروع پخش تأیید نشد؛ دکمه پخش یا فیلم جایگزین را امتحان کن.');},10000);
      if(item.embed){
        const player=new URL(item.embed);
        if(item.provider==='YouTube'){
          player.searchParams.set('autoplay','1');player.searchParams.set('mute','1');player.searchParams.set('playsinline','1');
          player.searchParams.set('enablejsapi','1');player.searchParams.set('origin',window.location.origin);
        }else if(item.provider==='Vimeo'){player.searchParams.set('autoplay','1');player.searchParams.set('muted','1');player.searchParams.set('playsinline','1');}
        else if(item.provider==='Dailymotion'){player.searchParams.set('mute','true');}
        iframe=document.createElement('iframe');iframe.src=player.href;iframe.title=title;
        iframe.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';iframe.allowFullscreen=true;iframe.referrerPolicy='strict-origin-when-cross-origin';slot.append(iframe);
        if(item.mode==='post'){iframe.style.height='min(560px, 120vw)';iframe.style.minHeight='300px';iframe.style.aspectRatio='auto';}
        iframe.addEventListener('error',()=>failed('بارگذاری پخش‌کننده ناموفق بود؛ منبع جایگزین بررسی می‌شود.'));
        note.textContent='در حال راه‌اندازی پخش‌کننده رسمی '+item.provider+'…';
        sceneLabel.textContent='تصویر داخل پخش‌کننده خارجی برای تحلیل مستقیم در دسترس نیست؛ سانا می‌تواند بر اساس منبع نظر بدهد.';
        if(item.mode==='post'){
          sceneLabel.textContent='پست عمومی از پخش‌کننده رسمی؛ تشخیص پخش و دسترسی به فریم‌های شبکه اجتماعی ممکن نیست.';
          update('post','در حال نمایش ویجت رسمی پست؛ اگر تصویر یا فیلم بارگذاری نشد، لینک پست اصلی در دسترس است.');
        }else if(item.provider==='Aparat'){
          update('unverified','برای پخش، کنترل داخل ویدیوی آپارات را بزن.');
        }else if(item.provider==='Vimeo'){
          getVimeoAPI().then(Vimeo=>{
            if(!active()||!iframe)return;
            vm=new Vimeo.Player(iframe);
            vm.on('playing',()=>update('playing','در حال پخش Vimeo؛ مکالمه ادامه دارد.'));
            vm.on('pause',()=>{if(selection.status==='playing')update('paused','فیلم متوقف شده است.');});
            vm.on('ended',()=>update('ended','پخش فیلم تمام شد.'));
            vm.on('timeupdate',e=>{if(e.seconds>0&&selection.status!=='playing'&&selection.status!=='paused')update('playing','در حال پخش Vimeo؛ مکالمه ادامه دارد.');});
            vm.on('error',()=>failed('پخش‌کننده Vimeo خطا گزارش کرد.'));
            return vm.ready().then(()=>vm.setMuted(true)).then(()=>vm.play()).catch(()=>{if(active()&&selection.status==='loading')update('blocked','پخش خودکار Vimeo تأیید نشد؛ کنترل داخل فیلم را امتحان کن.');});
          }).catch(()=>{if(active())update('unverified','پخش‌کننده Vimeo آماده است؛ پخش را از خود فیلم شروع کن.');});
        }else if(item.provider==='YouTube'){
          getYouTubeAPI().then(YT=>{
            if(!active()||!iframe)return;
            yt=new YT.Player(iframe,{events:{
              onReady:e=>{
                if(!active())return;
                const start=()=>{if(!active()||selection.status==='blocked'||selection.status==='playing')return;try{e.target.mute();e.target.playVideo();}catch(_){}};
                start();ytRetry=setTimeout(()=>{try{if([-1,5].includes(e.target.getPlayerState()))start();}catch(_){}},1400);
                // Also observe player state when a webview drops an onStateChange notification.
                ytPoll=setInterval(()=>{if(!active())return;try{
                  const state=e.target.getPlayerState();
                  if(state===1&&e.target.getCurrentTime()>0.25&&selection.status!=='playing')update('playing','فیلم در حال پخش است.');
                  else if(state===0&&selection.status==='playing')update('ended','پخش فیلم تمام شد.');
                  else if(state===2&&selection.status==='playing')update('paused','فیلم متوقف شده است.');
                }catch(_){}},500);
              },
              onStateChange:e=>{if(!active())return;if(e.data===1){/* Confirm actual progress through the polling loop. */}else if(e.data===2&&selection.status==='playing')update('paused','فیلم متوقف شده است.');else if(e.data===0)update('ended','پخش فیلم تمام شد.');},
              onAutoplayBlocked:()=>update('blocked','پخش خودکار توسط مرورگر محدود شد؛ دکمه شروع پخش را بزن.'),
              onError:e=>failed([101,150].includes(e.data)?'صاحب فیلم، پخش در سایت‌های دیگر را مجاز نکرده است.':e.data===153?'پخش‌کننده نتوانست هویت سایت را تأیید کند.':'این فیلم در پخش‌کننده رسمی باز نشد.')
            }});
          }).catch(()=>{if(active()&&selection.status==='loading')update('unverified','امکان بررسی خودکار این پخش‌کننده نیست؛ از دکمه شروع پخش یا گزینه بعدی استفاده کن.');});
        }else if(item.provider==='Dailymotion'){
          const playerID=player.pathname.match(/^\/player\/([a-zA-Z0-9_-]+)\.html$/)?.[1];
          getDailymotionAPI(playerID).then(api=>{
            if(!active())return;
            const container=document.createElement('div');container.id='sana-dm-'+id+'-'+token;slot.replaceChildren(container);iframe=null;
            return api.createPlayer(container.id,{video:item.id,...(playerID?{player:playerID}:{}),params:{mute:true}}).then(p=>{
              if(!active()){try{p.destroy();}catch(_){}return;}
              dm=p;const ev=api.events||{};
              if(ev.VIDEO_PLAYING)p.on(ev.VIDEO_PLAYING,()=>update('playing','فیلم در حال پخش است.'));
              if(ev.VIDEO_PAUSE)p.on(ev.VIDEO_PAUSE,()=>{if(selection.status==='playing')update('paused','فیلم متوقف شده است.');});
              if(ev.VIDEO_END)p.on(ev.VIDEO_END,()=>update('ended','پخش فیلم تمام شد.'));
              if(ev.PLAYER_ERROR)p.on(ev.PLAYER_ERROR,()=>failed('این پخش‌کننده فیلم را باز نکرد؛ منبع جایگزین بررسی می‌شود.'));
              Promise.resolve(p.play()).catch(()=>update('blocked','مرورگر شروع خودکار را محدود کرده؛ دکمه پخش را بزن.'));
            });
          }).catch(()=>{
            if(!active())return;
            if(!iframe){iframe=document.createElement('iframe');iframe.src=player.href;iframe.title=title;iframe.allow='autoplay; fullscreen; picture-in-picture';iframe.allowFullscreen=true;iframe.referrerPolicy='strict-origin-when-cross-origin';slot.replaceChildren(iframe);}
            update('unverified','شروع پخش در این منبع تأیید نشد. می‌توانی فیلم را در سایت اصلی باز کنی.');
          });
        }
      }else{
        v=document.createElement('video');selection.video=v;
        v.controls=true;v.playsInline=true;v.preload='auto';v.muted=true;v.defaultMuted=true;v.autoplay=true;
        v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');
        v.crossOrigin='anonymous';const poster=trustedURL(item.poster,'upload.wikimedia.org');if(poster)v.poster=poster;
        v.setAttribute('aria-label',title);slot.append(v);
        note.textContent='در حال آماده کردن فیلم مستقیم برای پخش…';
        sceneLabel.textContent='';
        const attempt=()=>{if(!active()||!v)return;v.play().catch(e=>{if(!active())return;if(e?.name==='NotAllowedError')update('blocked','مرورگر پخش خودکار را محدود کرد؛ دکمه شروع پخش را بزن.');});};
        v.addEventListener('playing',()=>update('playing',corsRetried?'در حال پخش مستقیم؛ دسترسی به فریم‌ها محدود است.':'فیلم در حال پخش است.'));
        v.addEventListener('pause',()=>{if(active()&&selection.status==='playing'&&!v?.ended)update('paused','فیلم متوقف شده است.');});
        v.addEventListener('ended',()=>update('ended','پخش فیلم تمام شد.'));
        v.addEventListener('error',()=>{
          if(!active()||!v)return;
          if(item.provider==='Internet Archive'&&!relayRetried&&!corsRetried){
            relayRetried=true;const safeRelay=new URL(API+'avatar-video');
            safeRelay.searchParams.set('identifier',item.id);safeRelay.searchParams.set('file',decodeURIComponent(new URL(item.url).pathname.split('/').pop()));
            v.src=safeRelay.href;v.load();sceneLabel.textContent='در حال امتحان مسیر مجازِ پخش و تحلیل فریم…';attempt();
          }else if(!corsRetried){corsRetried=true;v.removeAttribute('crossorigin');v.src=item.url;v.load();sceneLabel.textContent='پخش مستقیم در حالت سازگاری؛ دسترسی به تصویر ممکن است محدود باشد.';attempt();}
          else failed('این فایل مستقیم در مرورگر قابل پخش نیست؛ منبع جایگزین بررسی می‌شود.');
        });
        v.src=item.url;attempt();
      }
      return selection;
    };
    mediaItems.append(playerArea);
    candidates.forEach((item,i)=>{
      const b=document.createElement('button');b.type='button';b.textContent=(item.embed?'▶ ':'▣ ')+String(item.title).slice(0,65)+' · '+(item.provider||'منبع عمومی');b.setAttribute('aria-pressed','false');
      b.addEventListener('click',()=>{if(disposed||id!==mediaSeq)return;manualSelection=renderVideo(item,i);});buttons.push(b);controls.append(b);
    });
    if(candidates.length>1)mediaItems.append(controls);
    // Try a small number of independent candidates rather than leave a black iframe.
    let chosen=null;
    for(let index=0;index<Math.min(4,automaticCandidates.length);index++){
      if(id!==mediaSeq||disposed)return null;
      mediaStatus.textContent=index?'پخش منبع قبلی تأیید نشد؛ در حال امتحان فیلم بعدی…':'فیلم مرتبط پیدا شد؛ در حال شروع پخش…';
      chosen=renderVideo(automaticCandidates[index],candidates.indexOf(automaticCandidates[index]));
      const state=await chosen.ready;
      if(id!==mediaSeq||disposed)return null;
      if(manualSelection)return manualSelection;
      if(state==='cancelled')return null;
      if(state==='playing'||state==='post'||state==='blocked'||(state==='unverified'&&chosen.item.provider==='Aparat'))break;
      // Aparat uses its own manual controls. Leave it visible for the viewer.
    }
    if(chosen&&chosen.status!=='playing'){
      if(timeline)timeline.open=true;
      mediaStatus.textContent=chosen.status==='post'?'نمایش ویجت پست عمومی درخواست شد؛ پخش هنوز تأیید نشده است.':chosen.status==='failed'?'پخش منابع امتحان‌شده ناموفق بود؛ گزینه‌های دیگر و لینک اصلی در دسترس‌اند.':'پخش خودکار تأیید نشد؛ روی کنترل پخش داخل فیلم بزن یا منبع دیگری انتخاب کن.';
    }
    return chosen;
  }
  for(const item of candidates){
    const card=document.createElement('figure');card.className='sana-media-card';
    const title=String(item.title||'رسانه').slice(0,160);
    const img=document.createElement('img');
    img.alt=title;img.loading=count?'lazy':'eager';img.decoding='async';img.referrerPolicy='no-referrer';
    img.crossOrigin='anonymous';card.append(img);
    // Keep the photo viewable even if a public server declines canvas access.
    img.addEventListener('error',()=>{
      if(img.hasAttribute('crossorigin')){img.removeAttribute('crossorigin');img.src=item.url;}
      else {img.hidden=true;const note=document.createElement('p');note.textContent='بارگذاری عکس ناموفق بود. لینک منبع در دسترس است.';img.after(note);}
    });
    img.src=item.url;
    const caption=document.createElement('figcaption');const t=document.createElement('strong');t.textContent=title;caption.append(t);
    const credit=document.createElement('small');credit.textContent=[item.artist,item.license,item.provider==='NASA'?'NASA':'Wikimedia Commons'].filter(Boolean).join(' · ').slice(0,300);caption.append(credit);
    const index=photos.length;
    const explain=document.createElement('button');explain.type='button';explain.className='sana-scene-button';
    explain.textContent='توضیح این عکس';
    explain.setAttribute('aria-label','توضیح عکس '+(index+1)+'، '+title);
    photos.push({item,img,card});
    img.addEventListener('click',()=>selectPhoto(index));
    explain.addEventListener('click',()=>{if(id===mediaSeq){selectPhoto(index);void ask('این عکس رو توضیح بده');}});
    caption.append(externalLink(item.source,'مشاهده عکس و منبع ↗'),explain);card.append(caption);mediaItems.append(card);count++;
  }
  mediaStatus.textContent=count?'نتایج آنلاین؛ مکالمه ادامه دارد.':'رسانه قابل نمایش پیدا نشد. از جست‌وجوی منبع استفاده کن.';
  if(!count)mediaFallback(intent.query,intent.type,intent.url);
  return selectPhoto(0);
 }catch(e){
  if(id===mediaSeq&&!disposed){if(timeline)timeline.open=true;mediaStatus.textContent='جست‌وجوی مستقیم فعلاً در دسترس نیست.';mediaFallback(intent.query,intent.type,intent.url);}
  return null;
 }finally{clearTimeout(deadline);if(id===mediaSeq)mediaRequest=null;}
}
function waitForNextFrame(v,signal,first){
 return new Promise(resolve=>{
  if(!v||signal.aborted||v.paused||v.ended){resolve(false);return;}
  let timer;const finish=ok=>{clearTimeout(timer);v.removeEventListener('timeupdate',check);signal.removeEventListener('abort',stop);resolve(ok);};
  const check=()=>{if(v.readyState>=2&&v.currentTime>=first+.7)finish(true);};
  const stop=()=>finish(false);v.addEventListener('timeupdate',check);
  signal.addEventListener('abort',stop,{once:true});timer=setTimeout(()=>finish(v.readyState>=2&&v.currentTime>first+.3),2000);check();
 });
}
function waitForFrame(v,signal){
 return new Promise(resolve=>{
  if(!v||signal.aborted){resolve(false);return;}
  if(v.readyState>=2&&v.videoWidth>0&&(v.paused||v.currentTime>1.25)){resolve(true);return;}
  let timer;const events=['playing','timeupdate','loadeddata'];
  const finish=ok=>{clearTimeout(timer);events.forEach(e=>v.removeEventListener(e,check));signal.removeEventListener('abort',stop);resolve(ok);};
  const check=()=>{if(v.readyState>=2&&v.videoWidth>0&&(v.paused||v.currentTime>1.25))finish(true);};
  const stop=()=>finish(false);
  events.forEach(e=>v.addEventListener(e,check));signal.addEventListener('abort',stop,{once:true});timer=setTimeout(()=>finish(v.readyState>=2&&v.videoWidth>0),8500);
 });
}
function showSources(parent,sources){
 if(!parent?.isConnected||!Array.isArray(sources))return;
 const list=document.createElement('nav');list.className='sana-source-links';list.setAttribute('aria-label','منابع بررسی‌شده');
 for(const source of sources.slice(0,5)){
  let u;try{u=new URL(source.url);}catch{continue;}
  if(u.protocol!=='https:'||u.username||u.password||!source.title)continue;
  list.append(externalLink(u.href,source.title));
 }
 if(list.childElementCount)parent.append(list);
}
async function answerDetails(question,signal,{lookup,continueAnswer=false,presentation='voice',reference,noHistory=false}={}){
 const context=noHistory?{history:[]}:thread.context(question);
 const data=await requestJSON('assistant',{question,...context,deviceMemory:thread.persistent,lookup,continueAnswer,presentation,sport,reference:reference?.slice(0,4800)},signal,40000,2);
 const answer=typeof data.answer==='string'?data.answer.trim():'';if(!answer)throw Error('empty answer');
 form.dataset.answerModel=typeof data.model==='string'?data.model:'';return {...data,answer};
}
async function explainVideo(selection,q,signal){
 if(!selection)return 'برای این درخواست ویدیوی قابل پخش پیدا نکردم.';
 const {item,video,sceneLabel,matchReport}=selection;
 if(video&&sceneCount<3&&!signal.aborted){
  setStatus('سانا در حال بررسی تصویر فیلم…');
  try{
   if(await waitForFrame(video,signal)&&!signal.aborted&&selection===currentVideo){
    const capture=()=>{
     const canvas=document.createElement('canvas');const scale=Math.min(1,360/Math.max(video.videoWidth,video.videoHeight));
     canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
     const ctx=canvas.getContext('2d');if(!ctx)throw Error('canvas');
     ctx.drawImage(video,0,0,canvas.width,canvas.height);
     let frame=canvas.toDataURL('image/jpeg',0.55);if(frame.length>85000)frame=canvas.toDataURL('image/jpeg',0.36);
     return frame.length<=85000?{frame,seconds:video.currentTime}:null;
    };
    const first=capture(),frames=first?[first]:[];
    if(first&&await waitForNextFrame(video,signal,first.seconds)&&selection===currentVideo&&!signal.aborted){
     const second=capture();if(second&&second.seconds>first.seconds&&second.seconds-first.seconds<=5)frames.push(second);
    }
    if(frames.length&&selection===currentVideo&&!signal.aborted){
     sceneCount++;
     const info=await requestJSON('avatar-scene',{frames,source:item.source,title:item.title,question:q.slice(0,250)},signal,20000,1);
     if(selection===currentVideo&&!signal.aborted&&typeof info.answer==='string'&&info.answer.trim()){
      const n=info.frameCount===2?2:1;
      const times=(info.timestamps||[frames[0].seconds]).slice(0,n).map(x=>Number(x).toFixed(1)).join(' و ');
      sceneLabel.textContent='تحلیل واقعی '+n+' فریم در ثانیه '+times+' (نه کل فیلم)';
      return info.answer.trim();
     }
    }
   }
  }catch(e){}
 }
 if(signal.aborted)return '';
 if(selection!==currentVideo&&(!matchReport||currentVideo?.matchReport!==matchReport))return 'فیلم انتخابی عوض شد. حالا می‌توانی دربارهٔ فیلمی که باز است بپرسی.';
 if(matchReport){
  sceneLabel.textContent='توضیح بر اساس گزارش همین مسابقه';
  return matchReport.answer+(matchReport.insight?' '+matchReport.insight:'');
 }
 sceneLabel.textContent='توضیح بر اساس اطلاعات منتشرشده با فیلم';
 return describeFromSource(item,q,signal,'فیلم');
}

function abortRecognition(){
 clearTimeout(relistenTimer);relistenTimer=null;if(rec){const current=rec;rec=null;try{current.abort()}catch(_){}}
}
function cancelTurn(quiet=false){
 awaiting='';++activeTurn;request?.abort();request=null;if(mediaRequest)clearMedia();const current=audio;audio=null;if(current)current.pause();
 window.sanaReactToReply?.('');
 if(nativeVoice){nativeVoice=null;window.speechSynthesis?.cancel();}
 readingReply=false;busy=false;ui();if(!quiet)setStatus('پاسخ متوقف شد.');
}
function endVoice(quiet=false){
 voiceActive=false;abortRecognition();ui();if(!quiet)setStatus('مکالمه صوتی پایان یافت.');
}
function laterListen(delay=400){
 clearTimeout(relistenTimer);
 if(voiceActive&&!busy&&!rec&&!disposed)relistenTimer=setTimeout(listen,delay);
}
function listen(){
 if(!voiceActive||busy||rec||disposed||!Recognition||document.hidden)return;
 const r=new Recognition();rec=r;r.lang='fa-IR';r.interimResults=false;r.continuous=false;
 r.onstart=()=>{if(rec===r)setStatus('در حال گوش دادن…');};
 r.onresult=e=>{if(rec!==r||!voiceActive||busy)return;const q=e.results?.[0]?.[0]?.transcript?.trim();if(!q)return;listenErrors=0;input.value=q;void ask(q);};
 const reconnect=()=>{
   if(rec!==r||!voiceActive)return;
   abortRecognition();
   const delay=Math.min(12000,800*2**Math.min(listenErrors++,4));
   setStatus('ارتباط میکروفون قطع شد. دوباره وصل می‌شوم…');
   laterListen(delay);
 };
 r.onerror=e=>{
   if(rec!==r)return;
   if(e.error==='no-speech'){listenErrors=0;abortRecognition();laterListen(650);return;}
   if(e.error==='network'||e.error==='aborted'){reconnect();return;}
   endVoice(true);
   setStatus(['not-allowed','service-not-allowed'].includes(e.error)?'اجازهٔ میکروفون داده نشد. می‌توانی سؤال را تایپ کنی.':'تشخیص گفتار در دسترس نیست. می‌توانی سؤال را تایپ کنی.');
 };
 r.onend=()=>{if(rec===r){rec=null;laterListen();}};
 try{r.start();}catch(e){
   if(e.name==='InvalidStateError'){reconnect();return;}
   endVoice(true);setStatus('شروع میکروفون ناموفق بود. سؤال را تایپ کن.');
 }
}
document.addEventListener('visibilitychange',()=>{
 if(!voiceActive)return;
 if(document.hidden)abortRecognition();else laterListen();
});
const deliveryStyles={
  warm:{rate:.97,pitch:1.04},playful:{rate:1.035,pitch:1.08},
  shy:{rate:.955,pitch:1.055},gentle:{rate:.93,pitch:.98},neutral:{rate:1,pitch:1}
};
function persianVoice(){
 const voices=window.speechSynthesis?.getVoices?.().filter(v=>/^fa([-_]|$)/i.test(v.lang))||[];
 return voices.find(v=>v.localService)||voices[0];
}
async function nativeSpeak(text,id,signal,tone){
 const synth=window.speechSynthesis;if(!synth||typeof SpeechSynthesisUtterance!=='function'||signal.aborted)return false;
 const voice=persianVoice();if(!voice)return false;
 const u=new SpeechSynthesisUtterance(text);u.voice=voice;u.lang='fa-IR';nativeVoice=u;
 u.onstart=()=>{if(id===activeTurn&&!signal.aborted)setStatus('سانا در حال صحبت است…');};
 if(tone){u.rate=deliveryStyles[tone].rate;u.pitch=deliveryStyles[tone].pitch;}
 window.sanaAnimateUtterance?.(u,tone);
 try{
  await new Promise((resolve,reject)=>{
    let timer,settled=false;
    const done=error=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',halt);u.onend=null;u.onerror=null;error?reject(error):resolve();};
    const halt=()=>{done(Error('cancelled'));synth.cancel();};
    u.onend=()=>done();u.onerror=()=>done(Error('speech failed'));
    timer=setTimeout(()=>{done(Error('speech timeout'));synth.cancel();},Math.max(45000,Math.min(100000,text.length*220)));
    signal.addEventListener('abort',halt,{once:true});
    if(signal.aborted){halt();return;}
    try{synth.speak(u);}catch(e){done(e);}
  });
  return id===activeTurn&&!signal.aborted;
 }finally{if(nativeVoice===u)nativeVoice=null;}
}
async function speechBlob(chunk,signal,first){
 const controller=new AbortController(),abort=()=>controller.abort();
 signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
 // Do not leave a phone stuck in "preparing audio" if the provider stalls.
 const fallback=first&&typeof SpeechSynthesisUtterance==='function'&&persianVoice();
 let timer=setTimeout(abort,first?(fallback?.localService?4000:fallback?9000:18000):26000);
 const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);};
 let streaming=false;
 try{
  const res=await fetch(API+'speech',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:chunk,voice:'female'}),signal:controller.signal});
  if(!res.ok)throw Error('speech unavailable');
  const opening=first?await openingAudio(res,signal):null;
  if(opening?.source){
    // The startup deadline must not cut off a clip that has begun streaming.
    clearTimeout(timer);
    timer=setTimeout(abort,26000);
    streaming=true;
    opening.finished.finally(cleanup);
    return opening;
  }
  const blob=opening||await res.blob();
  if(!blob.size||!blob.type.startsWith('audio/'))throw Error('invalid audio');
  return blob;
 }finally{if(!streaming)cleanup();}
}
async function playSpeechBlob(blob,chunk,signal,tone){
 const objectURL=URL.createObjectURL(blob.source||blob),current=new Audio();
 current.preload='auto';current.hidden=true;current.setAttribute('playsinline','');current.setAttribute('aria-hidden','true');
 document.body.append(current);audio=current;
 try{
  if(tone){current.preservesPitch=true;current.playbackRate=deliveryStyles[tone].rate;}
  current.addEventListener('playing',()=>{
    if(blob.source)blob.started=true;
    if(!signal.aborted&&audio===current)setStatus('سانا در حال صحبت است…');
  },{once:true});
  window.sanaAnimateAudio?.(current,chunk,tone,blob.finished);
  await new Promise((resolve,reject)=>{
   let watchdog,settled=false,lastPosition=0,lastProgress=Date.now();
   const done=err=>{if(settled)return;settled=true;clearInterval(watchdog);current.removeEventListener('ended',ended);current.removeEventListener('pause',paused);current.removeEventListener('error',failed);current.removeEventListener('timeupdate',advanced);signal.removeEventListener('abort',halt);err?reject(err):resolve();};
   const ended=()=>done(),failed=()=>done(Error('playback failed')),halt=()=>done(Error('cancelled'));
   const paused=()=>current.ended?ended():failed();
   const advanced=()=>{const position=current.currentTime;if(position>lastPosition+.05){lastPosition=position;lastProgress=Date.now();}};
   current.addEventListener('ended',ended);current.addEventListener('pause',paused);current.addEventListener('error',failed);current.addEventListener('timeupdate',advanced);signal.addEventListener('abort',halt,{once:true});
   watchdog=setInterval(()=>{advanced();if(current.ended){ended();return;}if(Date.now()-lastProgress>18000)done(Error('audio playback stalled'));},1000);
   if(signal.aborted){halt();return;}
   try{blob.attach?.(failed);current.src=objectURL;current.play().catch(failed);}catch(e){done(e);}
  });
 }finally{
  if(audio===current)audio=null;
  blob.stop?.();current.pause();current.remove();URL.revokeObjectURL(objectURL);
 }
}
async function speakAnswer(text,id,signal,tone,reply){
 const chunks=splitSpeech(text);if(!chunks.length)return false;
 readingReply=true;ui();
 const live=()=>id===activeTurn&&!signal.aborted;
 // Keep at most one audio segment ahead. Stop cancels both playback and prefetch.
 const buffer=new AbortController(),cancel=()=>buffer.abort();
 signal.addEventListener('abort',cancel,{once:true});
 // Cache only this reply in RAM. Never store audio in the transcript.
 let cache=audioCache.get(reply);
 if(!cache){cache=new Map();audioCache.set(reply,cache);}
 const prepare=async (chunk,first=false)=>{
   if(cache.has(chunk))return cache.get(chunk);
   try{
     const blob=await speechBlob(chunk,buffer.signal,first);
     const keep=audio=>{if(audio&&live()&&cache.size<6&&audio.size<=900000)cache.set(chunk,audio);};
     if(blob.finished)blob.finished.then(keep);else keep(blob);
     return blob;
   }catch{return null;}
 };
 try{
  if(!live())return false;
  let next=prepare(chunks[0],true);
  for(let i=0;i<chunks.length;i++){
   if(!live())return false;
   setStatus('سانا در حال آماده کردن صدا…');
   const blob=await next;
   if(!live())return false;
   if(blob&&i+1<chunks.length)next=prepare(chunks[i+1]);
   try{
    if(!blob)throw Error('speech unavailable');
    try{await playSpeechBlob(blob,chunks[i],signal,tone);}
    catch(error){
      if(!blob.finished||blob.started||!live())throw error;
      const saved=await blob.finished;
      if(!saved||!live())throw error;
      await playSpeechBlob(saved,chunks[i],signal,tone);
    }
   }catch{
    cache.delete(chunks[i]);
    if(!live()||blob?.started)return false;
    // Finish the segment in one voice. Do not wait for another slow request.
    cancel();
    try{
     for(let j=i;j<chunks.length;j++){
      if(!live()||!await nativeSpeak(chunks[j],id,signal,tone))throw Error('no Persian voice');
     }
     return live();
    }
    catch{if(live())setStatus('صدای فارسی در دسترس نیست. برای تلاش مجدد «پخش دوباره» را بزن.');return false;}
   }
  }
  return live();
 }finally{cancel();signal.removeEventListener('abort',cancel);}
}
const sensitiveSearch=/https?:\/\/|(?:\+?\d[\d\s().-]{8,}\d)|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/iu;
function partText(part){return [part.title,part.equation,part.note].filter(Boolean).join('\n');}
function scienceTurn(q,mode,plan,visualFocus){
  const s=normalize(q);
  const ordinal=mode.ordinal>=0&&/(?:^| )(?:(?:فرمول|رابطه|مورد|شماره|نمودار) (?:اول|دوم|سوم|چهارم|پنجم|[1-5۱-۵])ی?|اولی|دومی|سومی|چهارمی|پنجمی)(?:شو|ش|و)?(?: |$)/.test(s);
  const named=subjectParts.find(p=>s.includes(p.title)||
    p.kind==='orbit'&&/مدار/.test(s)||p.kind==='curve'&&/(?:نمودار تابع|مشتق|دیفرانسیل)/.test(s));
  const newDrawing=/[=^]|[xy][²³0-9]|تابع [0-9۰-۹xy]|ایکس|به توان/.test(s);
  const subject=ordinal?subjectParts[mode.ordinal]:named||chosenPart||(subjectParts.length===1?subjectParts[0]:null);
  if(activePlot&&!newDrawing&&focus==='diagram'&&(mode.aboutDrawing||mode.follow)){
    return plan('answer',{reference:activePlot.reference(),plot:true});
  }
  if(mode.drawing){
    if(newDrawing||!subjectParts.length||!named&&!ordinal&&/(?:شکل|دیاگرام|نمودار) (?:مدار|دایره|مساحت|محیط|سرعت|تندی|تابع)/.test(s))return plan('draw-new');
    const available=subjectParts.filter(canPlot);
    const part=subject||(!ordinal&&available.length===1?available[0]:null);
    if(part&&canPlot(part))return plan('draw',{part});
    return plan('choose',{choices:available});
  }
  if(!subjectParts.length||visualFocus&&mode.kind)return null;
  if(ordinal&&(!visualFocus||/فرمول|رابطه/.test(s))&&!mode.kind){
    if(!subject)return plan('choose',{choices:subjectParts,select:true});
    if(mode.explanation||mode.follow||/چرا|مثال|یعنی/.test(s)){
      mode.formula=false;
      if(!mode.writing&&!/بدون صدا|حرف نزن|فقط متن/.test(s)){mode.text=false;mode.voice=true;}
      return plan('answer',{reference:partText(subject),part:subject});
    }
    return plan('show-part',{part:subject});
  }
  const photoOnly=/^(?:واقعی|حقیقی)$/.test(mediaTerms(q));
  if(!visualFocus&&mode.requestMedia&&mode.kind==='image'&&(!mediaTerms(q)||photoOnly)){
    const target=subject||subjectParts.find(p=>p.kind==='orbit');
    if(target?.kind==='orbit')return plan('image',{query:'satellite',part:target});
    if(photoOnly)return plan('clarify',{wanted:'image'});
    if(!target)return plan('choose',{choices:subjectParts});
    if(canPlot(target))return plan('draw',{part:target});
    return plan('clarify',{wanted:'image'});
  }
  if(!visualFocus&&(mode.follow||mode.formulaRef)&&chosenPart)return plan('answer',{reference:partText(chosenPart),part:chosenPart});
  return null;
}
function memoryTurn(q,mode,plan,visualFocus){
  const s=normalize(q);
  // Keep the complete set for comparisons, even if the message names
  // a specific item first. Resolve "the next one" only inside a known list.
  if(!mode.kind&&!visualFocus&&/مقایسه|فرق|تفاوت|کدوم|کدام/.test(s)&&
    (mode.ordinal>=0||/این دو|هردو|هر دو|بینشون/.test(s))){
    const prev=thread.subject;
    const reference=subjectParts.length>1?subjectParts.map(partText).join('\n\n'):prev?.content;
    if(reference)return plan('answer',{reference});
  }
  const relative=/^(?:(?:حالا|خب|لطفا|بریم|برو|سراغ|مورد|گزینه|فرمول) )*(بعدی|قبلی)(?:ش|شو|و)?(?: |$)/.exec(s);
  if(relative&&!mode.kind&&!visualFocus&&!mode.previous){
    const direction=relative[1]==='بعدی'?1:-1;
    if(subjectParts.length>1){
      const index=chosenPart?subjectParts.indexOf(chosenPart)+direction:direction>0?0:subjectParts.length-1;
      const part=subjectParts[index];
      if(!part)return plan('prompt',{prompt:'به انتهای این فهرست رسیدیم. کدوم مورد رو می‌خوای؟'});
      if(mode.drawing&&canPlot(part))return plan('draw',{part});
      if(mode.explanation)return plan('answer',{reference:partText(part),part});
      return plan('show-part',{part});
    }
  }
  const ref=recall(thread.turns,q,mode);
  if(ref?.capacity)return plan('capacity');
  if(ref?.ask)return plan('prompt',{prompt:ref.ask});
  if(ref?.quote)return plan('recall',{target:{content:'گفتی «'+ref.quote+'»',private:ref.private===true}});
  if(ref?.target){
    const t=ref.target;
    if(!mayShareTurn(t)){
      if(mode.explanation||mode.requestMedia)return plan('prompt',{prompt:'برای حفظ حریم خصوصی، متن موردنیاز را بدون اطلاعات شخصی دوباره بفرست.'});
      return plan('recall',{target:{...t,private:true,topic:''}});
    }
    const target=t.part||t.parts?.[t.selected];
    if(mode.drawing&&canPlot(target))return plan('draw',{part:target,group:t.parts});
    if(mode.requestMedia&&t.topic){
      const query=mediaTopic(t.topic,mode.kind);
      if(query)return plan(mode.kind,{query});
    }
    if(mode.explanation||/مثال|ساده تر|دلیل|چرا|خلاصه کن|ادامه بده|مقایسه|دوباره (?:حل|حساب)|جواب بده|پاسخ بده|بررسی کن/.test(s)){
      mode.formula=false;
      if(!mode.writing&&!/فقط متن|بدون صدا|حرف نزن|فقط بنویس/.test(s)){
        mode.text=thread.preference()==='text'||thread.preference()==='both';mode.voice=mode.spoken||thread.preference()!=='text';
      }
      return plan('answer',{reference:t.formula?t.content:t.q+'\n'+t.content,part:target,group:t.parts,topic:t.topic});
    }
    return plan('recall',{target:t});
  }
  const listed=mode.ordinal>=0&&/(?:^| )(?:اولی|دومی|سومی|چهارمی|پنجمی|مورد |گزینه |شماره )/.test(s);
  if((listed||relative)&&!mode.kind&&!visualFocus&&!subjectParts.length){
    const prev=thread.subject;
    const source=prev?.listId?thread.turns.find(t=>t.seq===prev.listId):prev;
    const items=listItems(source?.content||'');
    if(items.length){
      let index=mode.ordinal;
      if(relative)index=relative[1]==='بعدی'?(prev.index??-1)+1:(prev.index??items.length)-1;
      const item=items[index];
      if(!item)return plan('prompt',{prompt:'تو این فهرست '+items.length.toLocaleString('fa-IR')+' مورد داریم. کدوم رو می‌خوای؟'});
      const list={listId:source.seq,index};
      if((!mode.explanation&&!/چرا|چطور|مثال|مقایسه|خلاصه|تحلیل|ساده تر/.test(s))&&
        /فقط|تکرار کن|نشون بده|بگو|بنویس|^(?:اولی|دومی|سومی|چهارمی|پنجمی|بعدی|قبلی)$/.test(s))
        return plan('recall',{target:{content:item,private:!mayShareTurn(source)},list});
      if(!mayShareTurn(source))return plan('prompt',{prompt:'لطفاً مورد دلخواه را بدون اطلاعات شخصی دوباره بنویس.'});
      return plan('answer',{reference:source.q+'\n'+item,list});
    }
    if(!prev)return plan('prompt',{prompt:'منظورت کدوم فهرسته؟ موضوعش رو بگو.'});
  }
  return null;
}
// Only remember the public fixture identity, never a media URL or clip.
function fixtureInfo(match){
  if(!Array.isArray(match?.teams)||match.teams.length!==2||
    !match.teams.every(t=>typeof t==='string'&&/^[\p{L}\p{M} .'-]{2,55}$/u.test(t))||
    !Number.isFinite(Date.parse(match.date)))return null;
  return {teams:match.teams,date:match.date};
}
const sameMatchClip=/^(?:(?:خب|حالا|پس|لطفا|داداش|سانا|و|فیلمش?|فیلمشو|فیلمشم|وید[یئ]و(?:ی|ش|شو)?|کلیپش?|خلاصه(?:ش|اش)?|هایلایت|همین|همون|این|اون|بازی|دیدار|مسابقه|رو|را|هم|برام|بفرست|پخش|کن|بده|نشون|بیار|ببینم|بذار)(?: |$))+$/;
async function interpretQuestion(q,force,signal,allowRetry=true){
  const mode=readRequest(q,force);
  const plan=(action,fields={})=>{
    // A follow-up's reference is separate from the filtered history.
    if(fields.reference){
      const owner=fields.reference===lastWritten?writtenOrigin:
        fields.reference===thread.subject?.content?thread.subject:null;
      if((owner&&!mayShareTurn(owner))||!mayShareTurn({content:fields.reference}))
        return {action:'prompt',mode,source:'conversation',prompt:'برای حفظ حریم خصوصی، متن موردنیاز را بدون اطلاعات شخصی دوباره بفرست.'};
    }
    return {action,mode,source:'conversation',...fields};
  };
  if(!force&&mode.inline)return plan('answer',{source:'inline'});
  const link=publicMediaURL(q);
  if(link&&force!=='image'&&!privateOrUnsafe.test(q.replace(/https:\/\/\S+/gi,'')))return plan('video',{url:link,query:'',source:'public-link'});
  if(privateOrUnsafe.test(q)||sensitiveSearch.test(q))return plan('answer',{source:'privacy'});
  const visual=currentPhoto||currentVideo;
  const visualFocus=focus==='image'||focus==='video';
  const s=normalize(q);
  if(!force){
    const preference=thread.preference();
    if(preference&&!mode.spoken&&!mode.text&&!mode.requestMedia&&!mode.drawing&&!/ننویس|بدون متن|متن نده|فقط صدا/.test(s)){
      mode.text=preference!=='voice';mode.voice=preference!=='text';
    }
    const recallPlan=memoryTurn(q,mode,plan,visualFocus);
    if(recallPlan)return recallPlan;
  }
  if(mode.requestMedia&&mode.kind==='video'&&sameMatchClip.test(s)){
    const fixture=fixtureInfo(thread.last?.match);
    if(fixture)return plan('video',{query:fixture.teams.join(' ')+' highlights',fixture,
      recent:Date.now()-Date.parse(fixture.date)<30*86400000});
  }
  const related=scienceTurn(q,mode,plan,visualFocus);
  if(related)return related;
  if(!force){
    if(mode.formula&&!mediaTerms(q)&&!lastTopic&&!thread.last)return plan('clarify',{wanted:'formula'});
    if(mode.previous&&lastReply&&(!visualFocus||lastReply.conversational))return plan('repeat');
    if(mode.current&&(mode.kind||visualFocus) || (mode.follow&&visualFocus) || (visualFocus&&mode.previous&&mode.writing)){
      if(mode.ordinal>=0&&currentPhoto&&mode.ordinal>=photos.length)return plan('missing');
      return visual&&(!mode.kind||mode.kind===visual.item.type)?plan('scene'):plan('missing');
    }
    if(mode.aboutText||mode.formulaRef||mode.follow&&!visualFocus){
      const reference=mode.formulaRef?lastFormula:mode.aboutText?lastWritten:thread.subject?.content||lastReply?.content;
      if(!reference)return plan('prompt',{prompt:mode.formulaRef?'کدوم فرمول رو توضیح بدم؟':'کدوم موضوع یا نوشته رو می‌خوای توضیح بدم؟'});
      return plan('answer',{reference});
    }
    if(!mode.requestMedia&&!mode.ambiguous&&(!failedQuestion||mode.factual||failedQuestion===q))return plan('answer');
  }
  const recent=/آخرین|جدیدترین|تازه|امروز|دیشب|دیروز|latest|recent|today|yesterday/i.test(q);
  const type=force||mode.kind;
  const local=mode.requestMedia?plan(type,{query:mediaTopic(q,type),recent,source:'local'}):plan('answer');
  // No subject is available. Don't let a planner invent one.
  if(mode.requestMedia&&!local.query&&!lastTopic)return plan('clarify',{wanted:type});
  // Reuse a resolved public media topic across "عکسش" → "فیلمش".
  if(mode.requestMedia&&!mediaTerms(q)&&lastTopic&&/^[a-z0-9 -]+$/i.test(lastTopic))return local;
  try{
    const data=await requestJSON('avatar-intent',{question:q,force:mode.requestMedia?type:'',lastTopic,currentTitle:visualFocus?visual?.item?.title||'':'',failedQuestion:allowRetry?failedQuestion:'',history:thread.mediaHistory()},signal,8000,1);
    const extra={source:'ai',lookup:data.lookup||undefined,independentFacts:data.independentFacts===true};
    if(data.action==='retry'&&allowRetry&&failedQuestion&&!mode.requestMedia)return plan('retry');
    if(!mode.requestMedia){
      if(data.action==='scene'&&visual)return plan('scene',extra);
      if(data.reply==='both'||data.reply==='text'||data.reply==='formula'){
        mode.text=true;mode.voice=data.reply==='both';mode.formula=data.reply==='formula';mode.mediaOnly=false;
      }
      if(!['image','video'].includes(data.action)||(!data.reply&&!mode.kind))return plan('answer',extra);
    }
    if(data.action==='image'||data.action==='video'){
      if(typeof data.query!=='string'||privateOrUnsafe.test(data.query)||sensitiveSearch.test(data.query))return plan('answer',{source:'privacy'});
      const action=mode.requestMedia?type:data.action;
      const query=cleanTopic(data.query);
      if(query.length<2)return local;
      return plan(action,{...extra,query:action==='image'?query.replace(/ goal$/i,''):query,recent:recent||data.recent===true});
    }
    return local;
  }catch(error){if(signal.aborted)throw error;return local;}
}

async function playPart(reply,part,id,signal){
  const voice=new AbortController();
  const cancel=()=>voice.abort();
  signal.addEventListener('abort',cancel,{once:true});
  playing={reply,cancel,id};
  try{
    // Do not feed symbolic notation to TTS when an explanation was requested.
    const prose=reply.formula?part.split('\n').filter(line=>/[آ-ی]/.test(line)).join(' '):'';
    return await speakAnswer(prose||part,id,voice.signal,reply.tone,reply);
  }finally{
    signal.removeEventListener('abort',cancel);
    if(playing?.cancel===cancel){playing=null;if(id===activeTurn)ui();}
  }
}
async function deliver(q,first,mode,options,id,signal){
  const conversational=first.conversational===true;
  const shy=!sport&&conversational&&first.expression==='shy'&&['warm','playful'].includes(first.tone);
  const tone=shy?'shy':typeof first.tone==='string'&&Object.hasOwn(deliveryStyles,first.tone)?first.tone:'';
  const parts=Array.isArray(first.parts)?first.parts.slice(0,5).filter(p=>p&&typeof p.title==='string'&&typeof p.equation==='string'):[];
  if(activePlot&&!conversational&&!options.plot&&!options.reference&&!mode.follow)clearMedia();
  if(parts.length&&!options.selected){
    subjectParts=parts;
    chosenPart=parts.length===1?parts[0]:null;
  }else if(!conversational&&!parts.length&&!options.reference&&!mode.follow&&!options.keepTopic){
    subjectParts=[];chosenPart=null;
  }
  const kind=first.needsClarification?'clarify':options.recall||options.selected?'recall':conversational?'chat':mode.formula?'formula':'answer';
  const entry=remember(q,first.answer,{kind,match:fixtureInfo(first.match)||undefined,formula:mode.formula,written:mode.text,awaiting,
    parts:subjectParts,selected:subjectParts.indexOf(chosenPart),private:options.private||false,...options.list});
  const reply=lastReply={content:first.answer,formula:mode.formula,text:mode.text,voice:mode.voice,card:null,parts,tone,conversational,entry};
  // A single downward glance, timed to speech onset even if TTS takes a while.
  // Written replies have no audio event, so react when the text appears.
  if(!shy||!reply.voice)window.sanaReactToReply?.(tone);
  lastAnswer=reply.content;
  if(!conversational)focus=options.plot?'diagram':reply.formula?'formula':'answer';
  let data=first,soundFailed=false;
  while(id===activeTurn&&!signal.aborted){
    if(reply.formula&&!options.selected)lastFormula=reply.content;
    if(reply.text)display(reply);
    if(data.sources?.length&&!reply.hasSources){
      showSources(reply.card||options.parent,data.sources);
      // Sources are UI-only and never part of subsequent chat prompts.
      reply.hasSources=true;
    }
    const next=data.hasMore===true?answerDetails(q,signal,{...options,continueAnswer:true}).catch(()=>null):null;
    if(reply.voice){
      const spoken=await playPart(reply,data.answer,id,signal);
      if(id!==activeTurn||signal.aborted)return;
      if(!spoken&&reply.voice){
        soundFailed=true;reply.voice=false;reply.text=true;display(reply);
        if(shy)window.sanaReactToReply?.(tone);
      }
    }
    if(!next){setStatus(soundFailed?'صدا در دسترس نبود. پاسخ را نوشتم.':'');return;}
    readingReply=true;ui();setStatus('سانا در حال تکمیل پاسخ…');
    data=await next;
    if(id!==activeTurn||signal.aborted)return;
    if(!data?.answer||reply.content.includes(data.answer)||['source-list','public-search'].includes(data.model)){
      setStatus('ادامهٔ پاسخ آماده نشد. برای تلاش دوباره بگو «ادامه بده».');return;
    }
    reply.content+=(reply.text?'\n':' ')+data.answer;
    lastAnswer=entry.content=reply.content;thread.save(entry);
  }
}
async function respond(decision,q,parent,id,controller,timer){
  const {mode,action}=decision,signal=controller.signal;
  const live=()=>id===activeTurn&&!signal.aborted;
  const done=()=>{clearTimeout(timer);failedQuestion='';failedForce=null;};
  if(action==='clarify'){
    done();setStatus('');awaiting=decision.wanted;
    const prompt={formula:'فرمولِ چی رو بنویسم؟',image:'عکسِ چی رو بفرستم؟',video:'فیلمِ چی رو بفرستم؟'};
    remember(q,prompt[awaiting],{kind:'clarify',written:true,awaiting});
    message('assistant',prompt[awaiting]);return;
  }
  if(action==='capacity'){
    done();
    const storage=thread.unsaved?'بعضی پیام‌ها ذخیره نشدن و با رفرش ممکنه از دست برن.':
      thread.persistent?'حافظهٔ این چت روی همین مرورگر روشنه. بعد از بستن تب هم تا وقتی فضای کافی باشه و داده‌های مرورگر پاک نشن، پیام‌های ذخیره‌شده می‌مونن.':
      'فعلاً پیام‌ها فقط توی همین تب می‌مونن و به فضای مرورگر بستگی دارن. برای ادامه بعد از بستن تب، گزینهٔ حفظ گفت‌وگو رو از بخش حافظه روشن کن.';
    const answer='تعداد نوبت‌ها سقف ثابت نداره و با بیشتر شدن پیام‌ها، پیام اول خودکار پاک نمی‌شه. '+storage+' برای هر جواب، پیام‌های اخیر و بخش‌های مرتبط قبلی رو در نظر می‌گیرم.';
    return deliver(q,{answer,conversational:true},mode,{parent},id,signal);
  }
  if(action==='prompt'){
    done();setStatus('');
    remember(q,decision.prompt,{kind:'clarify',written:true});
    message('assistant',decision.prompt);return;
  }
  if(action==='recall'){
    done();
    const t=decision.target;
    if(t.topic)lastTopic=t.topic;
    if(t.formula){
      mode.formula=true;mode.text=true;mode.voice=mode.spoken;
      subjectParts=t.parts||[];chosenPart=t.part||subjectParts[t.selected]||subjectParts[0]||null;
      lastFormula=t.content;
    }
    return deliver(q,{answer:t.content,parts:t.part?[t.part]:t.parts},mode,
      {parent,recall:true,selected:t.formula,private:t.private,list:decision.list},id,signal);
  }
  if(action==='repeat'){
    done();
    if(mode.text)display(lastReply,{reveal:true});
    setStatus('');
    if(mode.voice&&!await playPart(lastReply,lastReply.content,id,signal)&&live())display(lastReply);
    if(live())setStatus('');
    return;
  }
  if(action==='missing'){
    done();setStatus('');
    message('assistant','این مورد باز نیست. اول عکس یا فیلم موردنظرت را انتخاب کن.');return;
  }
  if(action==='choose'){
    done();setStatus('');
    const choices=decision.choices;
    const card=message('assistant',choices.length?'کدوم مورد رو می‌خوای؟':'برای این رابطه شکل دقیق ندارم. می‌تونی تابع چندجمله‌ای یا موضوع عکس رو مشخص کنی.');
    const row=document.createElement('div');row.className='sana-formula-actions';
    for(const part of choices){
      const b=document.createElement('button');b.type='button';b.className='sana-scene-button';b.textContent=part.title;
      b.addEventListener('click',()=>{
        if(busy)return;
        if(decision.select&&subjectParts.includes(part))void ask('مورد '+(subjectParts.indexOf(part)+1)+(mode.explanation?' رو توضیح بده':' رو بنویس'));
        else if(canPlot(part))showDiagram(part,b.textContent);
        else void ask('فرمول '+part.title+' رو بنویس');
      });row.append(b);
    }
    card.append(row);log.scrollTop=log.scrollHeight;return;
  }
  if(action==='draw'){done();if(decision.group)subjectParts=decision.group;showDiagram(decision.part,q);return;}
  if(action==='draw-new'){
    setStatus('در حال محاسبه و رسم…');
    const result=await answerDetails(q,signal,{presentation:'diagram'});
    if(!live())return;
    done();setStatus('');
    const part=result.parts?.find(canPlot);
    if(!part){message('assistant',result.answer);return;}
    subjectParts=result.parts;lastFormula=result.answer;lastTopic=cleanTopic(mediaTerms(q));
    showDiagram(part,q);return;
  }
  if(action==='show-part'){
    done();chosenPart=decision.part;
    const item={answer:partText(chosenPart),parts:[chosenPart]};
    return deliver(q,item,{...mode,formula:true,text:true,voice:mode.spoken},{parent,selected:true},id,signal);
  }
  const visual=action==='image'||action==='video';
  const intent=visual?{type:action,query:decision.query,recent:!!decision.recent,...(decision.url?{url:decision.url}:{})}:null;
  const presentation=mode.formula?(mode.voice?'formula-explained':'formula'):mode.text?(mode.voice?'both':'text'):'voice';
  const options={parent,presentation,lookup:decision.lookup,reference:decision.reference,plot:decision.plot,keepTopic:action==='scene',private:decision.source==='privacy',list:decision.list};
  if(decision.group)subjectParts=decision.group;
  if(decision.topic)lastTopic=decision.topic;
  if(decision.part)chosenPart=decision.part;
  form.dataset.replyMode=visual&&mode.mediaOnly?action:presentation;
  let data,selection;
  if(visual){
    if(!decision.part){subjectParts=[];chosenPart=null;}
    if(intent.query)lastTopic=intent.query;
    if(decision.fixture)intent.match=decision.fixture;
    const matchSearch=!decision.fixture&&action==='video'&&/نتیجه|چند\s*چند|چند شد|گل[‌ ]?زن|کی گل زد|(?:خلاصه|هایلایت|فیلم|وید[یئ]و|کلیپ)\s+(?:بازی|دیدار|مسابقه)|\b(?:score|result|scorers?)\b/i.test(q);
    let report=null;
    if(matchSearch || !mode.mediaOnly&&(mode.factual||mode.formula||decision.independentFacts)){
      setStatus('سانا در حال بررسی منابع…');
      try{data=await answerDetails(q,signal,options);}catch(error){if(!live())throw error;}
      if(!live())return;
      if(matchSearch&&['match-clarification','match-unconfirmed'].includes(data?.model)){
        // An unresolved opponent must not turn into a clip for a different game.
        done();setStatus('');
        return deliver(q,data,{...mode,text:true,mediaOnly:false},options,id,signal);
      }
      if(matchSearch&&data?.match?.teams?.length===2){
        intent.match=fixtureInfo(data.match);
        intent.query=data.match.teams.join(' ')+' highlights';
        intent.recent=Date.now()-Date.parse(data.match.date)<30*86400000;
        report={answer:data.answer,insight:data.match.insight,goals:data.match.goals,sources:data.sources};
      }
    }
    setStatus(action==='image'?'در حال پیدا کردن عکس…':'در حال پیدا کردن فیلم…');
    readingReply=true;ui();
    selection=await loadMedia(intent,report);
    if(!live())return;
    focus=selection?action:'';
    if(mode.mediaOnly||(!selection&&!data)){
      done();
      if(selection)remember(q,(action==='image'?'عکس':'فیلم')+' انتخابی از منبع عمومی با عنوان '+String(selection.item.title||intent.query).slice(0,160),{kind:action,match:intent.match});
      setStatus('');return;
    }
  }else if(action==='scene'){
    selection=currentPhoto?(mode.ordinal<0?currentPhoto:selectPhoto(mode.ordinal)):currentVideo;
  }else{
    if(decision.source==='privacy')lastTopic='';
    setStatus(mode.formula?'در حال نوشتن فرمول…':mode.text?'در حال نوشتن پاسخ…':'سانا در حال فکر کردن…');
    data=await answerDetails(q,signal,options);
    if(!live())return;
    if(!data.conversational&&!data.needsClarification&&!decision.reference&&!mode.follow&&decision.source!=='privacy'&&!/^(?:چرا|چطور|ادامه|بیشتر|مثال|بازم|نه منظورم|یادته|یادت هست|اسمم|از این به بعد|به خاطر بسپار|یادت باشه|بهت گفتم)(?: |$)/.test(normalize(q))){
      const topic=fixtureInfo(data.match)?.teams.join(' ')||(data.parts?.length===1?data.parts[0].title:cleanTopic(mediaTerms(q)));
      if(topic.length>1&&!/^(?:سلام|ممنون|مرسی|باشه|خب|خوبی|بله|ادامه|ادامه بده|چی|چرا)$/.test(topic))lastTopic=topic;
    }
    if(data?.needsClarification&&live()){
      if(mode.formula)awaiting='formula';
      mode.text=true;mode.formula=false;
    }
  }
  if(!data&&selection){
    readingReply=false;ui();
    const photo=selection.item.type==='image';
    const answer=photo?await explainPhoto(selection,q,signal):await explainVideo(selection,q,signal);
    if(selection!==(photo?currentPhoto:currentVideo)){
      if(live())setStatus('انتخاب عوض شد. دربارهٔ مورد جدید بپرس.');return;
    }
    data={answer,sources:selection.matchReport?.sources};
  }
  if(id!==activeTurn)return;
  if(!data?.answer||signal.aborted)throw Error('missing answer');
  done();
  await deliver(q,data,mode,options,id,signal);
}

async function ask(value,force){
 const typed=String(value||'').trim();let q=typed;if(!q||disposed||busy&&!readingReply)return;
 const normalized=normalize(q);
 // A subject supplied after a short clarification completes that one request.
 // Explicit new requests and topic changes take precedence.
 const correction=/^(?:نه )?(?:اشتباه گفتم |اشتباه شد )?(?:منظورم|من گفتم|گفتم) (.+?)(?: بود| هست| است)?$/.exec(normalized);
 if(!force&&(thread.subject?.formula||subjectParts.length)&&correction&&correction[1].length<64&&
    !/[0-9۰-۹؟?!]|فرمول|متن|عکس|فیلم|ویدیو|بگو|توضیح|بنویس|چرا|چطور|نمی|نیست|بده/.test(correction[1])){
    q='فرمول '+correction[1];
 }
 if(awaiting&&!force){
   const next=readRequest(q);
   const clear=/^(?:بی ?خیال|ولش کن|لغو|نه|توقف|سلام|ممنون|انصراف)$/.test(normalized);
   if(!clear&&!next.kind&&!next.text&&!next.spoken&&!next.explanation&&!next.factual&&!/[?؟]|چیه|چگونه|بگو|دارم|سوال|سؤال|میشه|چند/.test(q)&&q.length<=100){
     const label={formula:'فرمول',image:'عکس',video:'فیلم'}[awaiting];
     q=label+' '+q+(awaiting==='formula'?'':' بفرست');
   }
 }
 awaiting='';
 const lookAgain=/^(?:(?:پس|خب|داداش|لطفا) )*(?:خودت (?:ن?می ?تونی )?(?:پیدا|چک|بررسی|جستجو|جست و جو)(?:ش|شو)? (?:کن|کنی|بکن)|(?:ن?می ?تونی )خودت (?:پیدا|چک|بررسی)(?:ش)? کنی|دوباره (?:چک|بررسی|جستجو) کن)$/i;
 if(lookAgain.test(normalized))q=failedQuestion||thread.last?.q||q;
 const retryText=/جواب.*(?:چرا|ندادی|نمیدی|نمی.?دی|نمی.?ده)|چرا.*جواب|دوباره.*(?:جواب|تلاش)|retry/i;
 if(failedQuestion&&retryText.test(q)){q=failedQuestion;force=failedForce;}
 if(q.length>4000){setStatus('حداکثر ۴۰۰۰ نویسه در هر سؤال بنویس.');return;}
 if(busy&&!force&&lastReply&&!mediaRequest){
   const command=readRequest(q);
   if(command.previous&&command.text){
     // Change delivery mid-sentence without losing a pending continuation.
     input.value='';lastReply.text=true;
     if(!command.voice){lastReply.voice=false;playing?.cancel();setStatus('');}
     display(lastReply,{reveal:true});ui();return;
   }
 }
 if(busy)cancelTurn(true);
 window.sanaReactToReply?.('');
 readingReply=false;
 typedQuestion=typed;abortRecognition();busy=true;ui();input.value='';const userBubble=message('user',typed);setStatus('سانا در حال فکر کردن…');
 const id=++activeTurn;const controller=new AbortController();request=controller;
 let timer=setTimeout(()=>controller.abort(),120000);
 try{
   setStatus('سانا در حال درک سؤال است…');
   let decision=await interpretQuestion(q,force,controller.signal);
   if(id!==activeTurn)return;
   if(decision.action==='retry'&&failedQuestion){
     q=failedQuestion;force=failedForce;setStatus('سانا دوباره همان سؤال قبلی را بررسی می‌کند…');
     decision=await interpretQuestion(q,force,controller.signal,false);
     if(id!==activeTurn)return;
   }
   if(decision.source==='public-link')q=q.replace(/https:\/\/\S+/gi,decision.url);
   form.dataset.intentSource=decision.source;
   await respond(decision,q,userBubble,id,controller,timer);
   if(id===activeTurn&&controller.signal.aborted)throw Error('timeout');
 }catch(e){
   if(id===activeTurn){
     const problem=e?.dailyQuota?'سهمیهٔ روزانهٔ مدل‌ها تمام شده. محاسبات و بعضی از کارهای متنی همچنان در دسترس‌اند.':
       e?.status===429?'الان تعداد درخواست‌ها زیاده. کمی بعد دوباره امتحان کن.':
       controller.signal.aborted?'پاسخ به‌موقع نرسید.':'فعلاً سرور پاسخ نداد، حتی بعد از تلاش دوباره.';
     failedQuestion=q;failedForce=force;
     const card=message('assistant',problem+(e?.dailyQuota?' بعد از تمدید سهمیه دوباره امتحان کن.':e?.status===429?'':' می‌توانی همان سؤال را دوباره بفرستی.'));
     const retry=document.createElement('button');retry.type='button';retry.className='sana-scene-button';retry.textContent='↻ تلاش دوباره برای همین سؤال';
     retry.addEventListener('click',()=>{if(busy)return;retry.disabled=true;void ask(q,force);});card.append(retry);
     setStatus(problem);
   }
 }finally{clearTimeout(timer);if(id===activeTurn){typedQuestion='';readingReply=false;busy=false;request=null;ui();laterListen();}}
}
rememberControl?.addEventListener('change',()=>{
  const enabled=rememberControl.checked;
  const ok=thread.setPersistent(enabled);
  ui();
  setStatus(!ok?'تنظیم حافظه تغییر نکرد. دسترسی مرورگر و فضای خالی رو بررسی کن.':
    enabled?'این گفت‌وگو روی این مرورگر می‌مونه.':'نسخهٔ ذخیره‌شده روی دستگاه پاک شد. گفتگو فقط در این تب می‌مونه.');
});
window.addEventListener('storage',event=>{
  if(thread.persistent&&(event.key===null||event.key===thread.setting&&event.oldValue===thread.generation)){
    resetThread(true);
  }
});
$('sana-chat-new')?.addEventListener('click',()=>{
 if((log.childElementCount||input.value)&&!window.confirm(thread.persistent?'همهٔ پیام‌های این گفت‌وگو از این مرورگر پاک شود؟':'پیام‌ها و حافظهٔ این گفت‌وگو در همین تب پاک شود؟'))return;
 resetThread();
});
form.addEventListener('submit',e=>{e.preventDefault();void ask(input.value);});
mic.addEventListener('click',()=>{if(voiceActive){endVoice();if(busy)cancelTurn(true);return;}if(!Recognition){setStatus('این مرورگر تشخیص گفتار ندارد؛ از سؤال تایپی استفاده کن.');return;}listenErrors=0;voiceActive=true;ui();if(!busy)listen();else setStatus('پس از پاسخ سانا، میکروفون فعال می‌شود.');});
stop.addEventListener('click',()=>{endVoice(true);cancelTurn();});
replay.addEventListener('click',async()=>{
 if(canRevealReply()){
  lastReply.text=true;
  display(lastReply,{reveal:true});
  ui();return;
 }
 if(busy||!lastAnswer)return;
 abortRecognition();busy=true;ui();
 const id=++activeTurn,c=new AbortController();request=c;

 try{
  const spoken=await playPart(lastReply,lastAnswer,id,c.signal);
  if(id!==activeTurn)return;
  if(spoken)setStatus('');
  else display(lastReply);
 }finally{
  if(id===activeTurn){readingReply=false;busy=false;request=null;ui();laterListen();}
 }
});
for(const [id,type,phrase] of [['sana-chat-image','image','عکس'],['sana-chat-video','video','فیلم']]){
 $(id)?.addEventListener('click',()=>void ask(input.value.trim()||phrase+' بفرست',type));
}
$('sana-media-close')?.addEventListener('click',()=>{if(busy&&mediaRequest)cancelTurn(true);clearMedia();setStatus('');laterListen();});
$('sana-conversation-open')?.addEventListener('click',()=>{input.scrollIntoView({block:'center',behavior:'smooth'});input.focus({preventScroll:true});});
$('sana-static-reader')?.addEventListener('submit',()=>{endVoice(true);cancelTurn(true);},{capture:true});
$('preview-silent')?.addEventListener('click',()=>{endVoice(true);cancelTurn(true);},{capture:true});
window.addEventListener('pagehide',()=>{disposed=true;endVoice(true);cancelTurn(true);clearMedia();});
window.addEventListener('pageshow',()=>{disposed=false;ui();});
restoreThread();ui();
if(location.hash==='#sports-ask'){
 let entry=null;try{entry=JSON.parse(sessionStorage.getItem('sana-sports-question'));sessionStorage.removeItem('sana-sports-question');}catch{}
 window.history.replaceState(window.history.state,'',location.pathname+location.search+'#sana-conversation');
 if(entry&&typeof entry.question==='string'&&entry.question.length<=4000&&Date.now()-entry.time<300000){
  form.scrollIntoView({block:'center'});void ask(entry.question);
 }else input.focus();
}
})();
