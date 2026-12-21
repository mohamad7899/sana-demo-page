// One transcript per tab and specialist. Never persist audio, media, provider
// URLs or DOM objects. Search the local archive before building a short prompt.
import {normalize} from './reply-mode.js?v=20261221-5';

// The prompt has a budget. The transcript has no turn-count eviction policy.
const recent=6, archiveMatches=6;
const kinds=['answer','formula','diagram','image','video','chat','clarify','recall'];
const sensitive=/https?:\/\/|www\.|@|(?:\p{N}[\s.()-]*){9}|رمز|گذرواژه|پسورد|کلید خصوصی|توکن|شماره (?:شناسنامه|حساب|کارت|موبایل|تلفن)|کد ?ملی|آدرس (?:خانه|منزل)|ایمیل|password|secret|api[_ -]?key|access[_ -]?token|passport|credit card/iu;
const pin=/(?:یادت (?:باشه|بمونه)|یاد بگیر|به (?:خاطر|خاطرت|یاد) بسپار|از (?:این به بعد|حالا به بعد)|تا آخر|توی این (?:گفتگو|گفت و گو|چت)|اسمم|نامم|اسم پروژه|صدام کن|من (?:یه |یک )?\S+م(?= |$)|ترجیح می ?دم|رسمی (?:باش|حرف|جواب|صحبت|نباش)|خودمونی |لقب نده|منظورم|اصلاح می ?کنم|اشتباه گفتم)/;
const hindsight=/یادته|یادت هست|گفته بودم|گفتم|قبلا|قبلاً|اول (?:بحث|حرف|چت)|بهت (?:چی )?گفتم|یادت میاد|صحبت کردیم|مرور کن|خلاصه (?:گفت|بحث)|برگرد|شروع کردیم/;
const filler=new Set('ا و از به در با برای که این اون یا را رو هم اگر اگه یک یه من تو بود شد کن بده چی چیه چند چقدر قبلا یادته گفتم بگو بنویس بفرست می میشه هست های حالا مورد درباره همین همون توضیح فقط متن همونطور قبل قبلی باشه گفته بودم سانا سوال جواب اصلا کردم الان رو بگم اسم بهت لطفا'.split(' '));
const terms=s=>new Set(normalize(s).replace(/آ/g,'ا').split(/[^\p{L}\p{N}]+/u)
  .map(x=>x.length>=5?x.replace(/(?:های|ها|مون|تون|شون|م|ت|ش)$/,''):x)
  .filter(x=>x.length>1&&!filler.has(x)));
const overlap=(a,b)=>[...a].reduce((n,x)=>n+(b.has(x)?1:0),0);
const excerpt=(s,n)=>s.length<=n?s:s.slice(0,Math.floor(n*.6)-2)+' … '+s.slice(-(Math.floor(n*.4)-1));
const validPart=p=>p&&typeof p.title==='string'&&typeof p.equation==='string'&&
  typeof p.kind==='string'&&(!p.note||typeof p.note==='string')&&p.title.length<240&&p.equation.length<=800;
const safeRecord=t=>t&&Number.isSafeInteger(t.seq)&&t.seq>0&&(!t.asked||typeof t.asked==='string')&&
  (!t.awaiting||['image','video','formula'].includes(t.awaiting))&&typeof t.q==='string'&&t.q.length<=700&&typeof t.content==='string'&&
  kinds.includes(t.kind)&&typeof t.topic==='string'&&
  (!t.parts||Array.isArray(t.parts)&&t.parts.length<=5&&t.parts.every(validPart));
const canStore=t=>!t.private&&!sensitive.test([t.q,t.content,t.asked,t.topic].join(' '));
const cachedTerms=new WeakMap();
function indexed(t){
  let data=cachedTerms.get(t);
  if(!data||data.content!==t.content){
    data={content:t.content,question:terms(t.q),answer:terms(t.content),pinned:pin.test(normalize(t.q))};
    cachedTerms.set(t,data);
  }
  return data;
}
function record(t,n,keys){
  let answer=excerpt(t.content,n);
  // A relevant detail may be in the middle, outside the normal head/tail excerpt.
  if(t.content.length>n&&keys.size&&!overlap(keys,terms(answer))){
    const body=t.content.toLowerCase().replace(/آ/g,'ا').replace(/ي/g,'ی').replace(/ك/g,'ک');
    const match=[...keys].sort((a,b)=>b.length-a.length).find(key=>body.includes(key));
    if(match){
      const start=Math.max(0,Math.min(body.length-n+2,body.indexOf(match)-Math.floor(n/3)));
      answer='…'+t.content.slice(start,start+n-2)+'…';
    }
  }
  return {question:t.q,answer};
}
function parse(json){
  try{return JSON.parse(json);}catch{return null;}
}
function requestedMode(q){
  const s=normalize(q);
  if(!/از (?:این|حالا) به بعد|تا (?:آخر|پایان) (?:بحث|مکالمه|چت)|همیشه (?:فقط |جواب)|توی این (?:مکالمه|چت)/.test(s))return null;
  if(/مثل قبل|حالت عادی|پیش فرض|لغو کن/.test(s))return '';
  if(/هم (?:بگو|بنویس|متن|صوتی) .*هم |صوتی و متنی|متنی و صوتی/.test(s))return 'both';
  if(/ننویس|فقط (?:با صدا|صوتی|بگو|حرف بزن)|متن نده/.test(s))return 'voice';
  if(/متنی|بنویس|فقط متن|کتبی|بدون صدا|حرف نزن/.test(s))return 'text';
  return null;
}

export class Dialogue {
  constructor(sport,storage){
    const scope=sport?'sport:'+sport:'home';
    this.key='sana:thread:1:'+scope; // Existing tabs may contain the old array.
    this.prefix='sana:thread:2:'+JSON.stringify(scope)+':';
    this.turns=[];
    this.mode='';
    this.unsaved=false;
    const byNumber=new Map();
    try{
      this.storage=storage===undefined?globalThis.sessionStorage:storage;
      const previous=parse(this.storage.getItem(this.key));
      if(Array.isArray(previous)){
        for(const t of previous)if(safeRecord(t)&&canStore(t))byNumber.set(t.seq,t);
      }
      // sessionStorage enumeration order is unspecified. An updated record
      // shadows its old array entry without renumbering any references.
      for(const key of this.keys()){
        const t=parse(this.storage.getItem(key));
        if(safeRecord(t)&&this.prefix+t.seq===key&&canStore(t))byNumber.set(t.seq,t);
      }
    }catch{this.unsaved=true;}
    this.turns=[...byNumber.values()].sort((a,b)=>a.seq-b.seq);
    for(const t of this.turns)this.mode=requestedMode(t.q)??this.mode;
  }
  keys(){
    const result=[];
    for(let i=0,n=this.storage.length;i<n;i++){
      const key=this.storage.key(i);
      if(key?.startsWith(this.prefix))result.push(key);
    }
    return result;
  }
  reset(){
    this.turns=[];
    this.mode='';
    try{
      this.storage.removeItem(this.key);
      for(const key of this.keys())this.storage.removeItem(key);
      this.unsaved=false;
    }catch{this.unsaved=true;}
  }
  save(turn=this.last){
    if(!turn)return;
    const key=this.prefix+turn.seq;
    try{
      // Write only this pair. Never wipe previously saved conversations if
      // the quota is full. The live conversation continues in memory.
      if(canStore(turn))this.storage.setItem(key,JSON.stringify(turn));
      else this.storage.removeItem(key);
    }catch{this.unsaved=true;}
  }
  add(q,content,meta={}){
    const turn={seq:(this.last?.seq||0)+1,q,content,kind:'answer',topic:'',...meta};
    this.turns.push(turn);
    this.mode=requestedMode(q)??this.mode;
    this.save(turn);
    return turn;
  }
  get last(){return this.turns.at(-1);}
  get subject(){return this.turns.findLast(t=>!['chat','clarify'].includes(t.kind));}
  preference(){return this.mode;}
  context(q){
    const s=normalize(q), keys=terms(q), remembering=hindsight.test(s);
    const history=this.turns.slice(-recent).flatMap(t=>[
      {role:'user',content:t.q},
      {role:'assistant',content:excerpt(t.content,t===this.last?4800:1300)}
    ]);
    // Search only the older pairs. Include the neighbouring question when a
    // correction or a short follow-up cannot stand on its own.
    const end=this.turns.length-recent,hits=[];
    // Scan cached terms, retaining just the best candidates for this question.
    // Prefer the most recent item on ties, especially for corrected facts.
    for(let i=end-1;i>=0;i--){
      const data=indexed(this.turns[i]);
      const score=overlap(keys,data.question)*5+Math.min(4,overlap(keys,data.answer)*3)+
        (data.pinned?4:0)+(remembering&&i===0?6:0);
      if(score<3&&!remembering)continue;
      if(hits.length===archiveMatches&&score<=hits.at(-1).score)continue;
      const at=hits.findIndex(item=>item.score<score);
      hits.splice(at<0?hits.length:at,0,{i,score});
      if(hits.length>archiveMatches)hits.pop();
    }
    const selected=new Set();
    const edit=/منظورم|اشتباه گفتم|اصلاح|^نه /;
    for(const {i} of hits){
      selected.add(i);
      if(i>0&&selected.size<archiveMatches&&edit.test(this.turns[i].q))selected.add(i-1);
      if(i+1<end&&selected.size<archiveMatches&&edit.test(this.turns[i+1].q))selected.add(i+1);
      if(selected.size>=archiveMatches)break;
    }
    const earlier=[...selected].sort((a,b)=>a-b).map(i=>record(this.turns[i],460,keys));
    return earlier.length?{history,earlier}:{history};
  }
  // The media planner needs only the active public subject. A prior personal
  // fact or recalled message is not a media search term.
  mediaHistory(){
    return this.turns.slice(-5).filter(t=>canStore(t)&&!pin.test(normalize(t.q))&&
      !['chat','clarify'].includes(t.kind)).slice(-2)
      .flatMap(t=>[{role:'user',content:t.q.slice(0,250)},{role:'assistant',content:t.content.slice(0,250)}]);
  }
}

const names=['اول','دوم','سوم','چهارم','پنجم','ششم','هفتم','هشتم','نهم','دهم'];
const order='('+names.join('|')+'|[0-9۰-۹٠-٩]+)';
function indexOfOrder(token){
  if(!token)return -1;
  const id=names.indexOf(token);
  return id>=0?id:Number(token.replace(/[۰-۹٠-٩]/g,d=>'۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(d)%10))-1;
}
function ordinal(s,noun){
  const post=new RegExp('(?:^| )'+noun+'(?:م|ت|مون|ای|ی)? (?:شماره )?'+order+'(?:ین|ی|م|ت|ش|شو|و)?(?: |$)').exec(s);
  const pre=new RegExp('(?:^| )'+order+'(?:ین|ینم|ینش)? '+noun+'(?:م|ت|مون|ی|و|مو|تو|ش)?(?: |$)').exec(s);
  return indexOfOrder(post?.[1]||pre?.[1]);
}
const formulaName='(?:فرمول|رابطه|معادله)';
const returnCue=/(?:برگرد|برگردیم|یادته|همون|دوباره|قبلی|قبل گفتی|اولی که|قبلا گفتی|نوشتی|داشتیم)/;
const turnQuestion=/(?:چی (?:بود|گفتم|پرسیدم)|چه (?:بود|پرسیدم|گفتم)|یادته|یادت هست|تکرار کن|چی پرسیده بودم|برام بخون)/;
export function recall(turns,q,mode){
  const s=normalize(q).replace(/سؤال/g,'سوال');
  // Asking whether an old message will expire is different from asking
  // for its content. This is a property of the tab, not a model prediction.
  const wording=s.replace(/[ٔ]/g,'');
  const age=/(?:بعد|پس) (?:از )?(?:[0-9۰-۹٠-٩]+|چند(?: تا)?|صد|شصت|هزار) (?:تا )?(?:پیام|نوبت|سوال|جواب)/.test(wording);
  const capacity=/حافظه(?: ات|ت| مکالمه| گفت و گو| گفتگو| چت| این تب)|محدودیت (?:تعداد )?(?:پیام|نوبت|چت)/.test(wording);
  const retention=/پاک می|حذف می|از بین می|فراموش|یادت می ?مون|نگه می ?دار|ذخیره می|ظرفیت|محدود|سقف|چند (?:تا )?(?:پیام|نوبت|سوال)/.test(wording);
  if((age||capacity)&&retention&&!/چی (?:بود|پرسیدم|گفتم)|تکرار کن|برگرد به|بخون|حل کن|بازیابی کن|پاک کن|ترجمه کن|کد بنویس/.test(s))return {capacity:true};
  const wantsReturn=returnCue.test(s);
  const qi=ordinal(s,'(?:سوال|پرسش|پیام|درخواست)');
  const ai=ordinal(s,'(?:پاسخ|جواب|بحث|موضوع)');
  const first=/اول (?:چی (?:گفتم|پرسیدم)|(?:بحث|مکالمه|چت) (?:چی|چه))/.test(s);
  const replay=/^(?:(?:خب|الان|آخرین|حالا|من|بهت) )*(?:چی (?:از[ت ]+)?پرسیدم|(?:سوال|پیام)(?:م| من)?(?: قبلی(?:م| من)?)? چی بود|(?:سوال|پیام) قبلیم چی بود)/.test(s);
  if((qi>=0||ai>=0||first||replay)&&(turnQuestion.test(s)||wantsReturn||mode.explanation||mode.writing||first)){
    const index=first?0:replay?turns.length-1:Math.max(qi,ai);
    const target=replay?turns.at(-1):turns.find((t,i)=>(t.seq||i+1)===index+1);
    if(!target)return {ask:'اون نوبت رو توی این گفت‌وگو ندارم. موضوعش چی بود؟'};
    if((qi>=0||first||replay)&&!mode.explanation&&!/جواب|پاسخ|حل کن/.test(s))return {quote:target.asked||target.q};
    return {target};
  }
  const fi=ordinal(s,formulaName), isFormula=/(?:فرمول|رابطه|معادله)/.test(s);
  if(isFormula&&fi>=0&&turns[0]?.seq>1&&wantsReturn)
    return {ask:'اول این گفت‌وگو خارج از حافظهٔ فعلیه. اسم فرمول رو بگو.'};
  if(isFormula&&(mode.formula||mode.formulaRef||wantsReturn||mode.drawing)&&(fi>=0||wantsReturn||/آخرین فرمول/.test(s))){
    if(/فرمول (?:یک|وان|1|۱) (?:مسابقه|راننده|ماشین|خودرو)/.test(s))return null;
    const formulas=turns.filter(t=>t.kind==='formula').flatMap(t=>t.parts?.length?
      t.parts.map(p=>({...t,part:p,topic:p.title,content:[p.title,p.equation,p.note].filter(Boolean).join('\n')})):[t]);
    const keys=terms(s.replace(/فرمول|رابطه|معادله|برگرد|نوشتی|دوباره|گفتی|تکرار|کن|رو|برام|نشون|رسم|بکش/g,' '));
    const named=formulas.findLast(t=>overlap(keys,terms(t.part?.title||t.q))>0);
    const target=fi>=0?formulas[fi]:named||formulas.at(-1);
    if(target&&fi<0&&!named&&/(?:فرمول|رابطه|معادله) (?:سرعت|مساحت|محیط|شتاب|انرژی|دیفرانسیل|مشتق|نیرو|جرم|فشار|تندی)/.test(s))return null;
    if(!target)return {ask:'کدوم فرمول رو می‌خوای؟ اسم یا موضوعش رو بگو.'};
    return {target};
  }
  if(/برگرد(?:یم)? (?:سر|به|روی) /.test(s)){
    const keys=terms(s.replace(/برگردیم|برگرد|به بحث|به موضوع|سر بحث|سر موضوع|سراغ|راجع به|قبلیمون|خودمون/g,' '));
    const ranked=turns.filter(t=>!['chat','clarify','recall'].includes(t.kind))
      .map(t=>({t,score:overlap(keys,terms(t.q+' '+t.topic))})).filter(x=>x.score)
      .sort((a,b)=>b.score-a.score);
    if(ranked.length)return {target:ranked[0].t};
  }
  return null;
}

export function listItems(content){
  const items=[];
  for(const line of content.split('\n')){
    const match=/^\s*(?:[-*•]|(?:[۰-۹0-9٠-٩]{1,2}|اول|دوم|سوم|چهارم|پنجم)[.،):ـ\-])\s*(.+)/.exec(line);
    if(match)items.push(match[1].trim());
    else if(items.length&&line.trim())items[items.length-1]+='\n'+line.trim();
  }
  return items.length>=2?items:[];
}
