'use strict';
const p=new URLSearchParams(location.search);
const sport=(p.get('sport')||'فوتبال').slice(0,80);
const images={'فوتبال':'football','والیبال':'volleyball','فوتسال':'futsal','کشتی':'wrestling'};
const $=id=>document.getElementById(id);
document.title=sport+' | SanaDemo';
$('sport-title').textContent=sport;
$('specialist-title').textContent='متخصص '+sport;
const img=$('sport-portrait');
if(images[sport]){img.src='assets/sports/'+images[sport]+'.webp';img.alt='تصویر رشته '+sport;}else img.hidden=true;

const form=$('chat-form');
const submit=form.querySelector('button[type=submit]');
const input=$('question');
const chat=$('chat');
const status=$('status');
try{sessionStorage.removeItem('sana-sport-chat:'+sport);}catch{}
let history=[];
let pending=null;
let lastReply='';

function showMessage(label,content,sources=[]) {
  const message=document.createElement('p');
  const author=document.createElement('strong');
  author.textContent=label;
  message.append(author,document.createElement('br'),document.createTextNode(content));
  chat.append(message);
  for(const source of sources) {
    let url;
    try{url=new URL(source.url);}catch{continue;}
    if(url.protocol!=='https:'||url.username||url.password)continue;
    const link=document.createElement('a');
    link.href=url.href;
    link.target='_blank';
    link.rel='noopener noreferrer';
    link.textContent=source.title||url.hostname;
    chat.append(link,document.createElement('br'));
  }
  chat.scrollTop=chat.scrollHeight;
}

function speak(text){
  if(!text||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
  speechSynthesis.cancel();
  const voice=new SpeechSynthesisUtterance(text);
  voice.lang='fa-IR';
  speechSynthesis.speak(voice);
}
$('replay').onclick=()=>speak(lastReply);

async function ask(question,retry=false) {
  if(!question||pending)return;
  const controller=new AbortController();
  pending=controller;
  submit.disabled=true;
  if(!retry){
    showMessage('شما',question);
    input.value='';
  }
  status.textContent='در حال بررسی سؤال…';
  window.speechSynthesis?.cancel();
  const timer=setTimeout(()=>controller.abort(),36000);
  try{
    const response=await fetch('https://sana-admin-panel.pages.dev/api/assistant',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({question,sport,history}),signal:controller.signal
    });
    if(!response.ok)throw Error('response '+response.status);
    const data=await response.json();
    if(!data.answer||typeof data.answer!=='string')throw Error('missing answer');
    if(pending!==controller)return;
    history.push({role:'user',content:question},{role:'assistant',content:data.answer});
    history=history.slice(-10);
    lastReply=data.answer;
    showMessage('متخصص',lastReply,Array.isArray(data.sources)?data.sources:[]);
    status.textContent='';
  }catch{
    if(pending!==controller)return;
    status.textContent=controller.signal.aborted?'زمان پاسخ‌گویی تمام شد. ':'پاسخ به دستم نرسید. ';
    const retryButton=document.createElement('button');
    retryButton.type='button';
    retryButton.textContent='تلاش دوباره';
    retryButton.onclick=()=>void ask(question,true);
    status.append(retryButton);
    return;
  }finally{
    clearTimeout(timer);
    if(pending===controller){pending=null;submit.disabled=false;}
  }
  speak(lastReply);
}
form.addEventListener('submit',event=>{
  event.preventDefault();
  void ask(input.value.trim());
});
window.addEventListener('pagehide',()=>{
  pending?.abort();
  pending=null;
  submit.disabled=false;
  status.textContent='';
  window.speechSynthesis?.cancel();
});
