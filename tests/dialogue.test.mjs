import assert from 'node:assert/strict';
import test from 'node:test';
import {Dialogue,recall,listItems} from '../dialogue.js';
import {readRequest,mediaTerms} from '../reply-mode.js';

function storage(){
  const map=new Map();
  return {get length(){return map.size;},key:i=>[...map.keys()][i],
    getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
}
const ask=(d,q)=>recall(d.turns,q,readRequest(q));
const a={kind:'velocity',title:'سرعت متوسط',equation:'v = Δx / Δt'};
const b={kind:'curve',title:'دیفرانسیل تابع',equation:'dy = 2x dx',coefficients:[0,0,1]};

test('a public discussion and each specialist are independent across refresh and reset',()=>{
  const store=storage(),home=new Dialogue('',store),sport=new Dialogue('فوتبال',store);
  home.add('سؤال اصلی','پاسخ اصلی',{written:true});
  sport.add('آفساید','پاسخ ورزشی');
  assert.equal(new Dialogue('',store).last.content,'پاسخ اصلی');
  assert.equal(new Dialogue('والیبال',store).last,undefined);
  home.reset();
  assert.equal(new Dialogue('',store).last,undefined);
  assert.equal(new Dialogue('فوتبال',store).last.q,'آفساید');
});

test('specific formula survives switching topics, social replies, media and a reload',()=>{
  const store=storage(),d=new Dialogue('',store);
  d.add('سرعت و دیفرانسیل','هر دو',{kind:'formula',formula:true,parts:[a,b]});
  d.add('فیلمش رو بده','عنوان فیلم',{kind:'video'});
  d.add('سلام','درود',{kind:'chat'});
  d.add('مساحت دایره','A=πr²',{kind:'formula',formula:true});
  const restored=new Dialogue('',store);
  assert.equal(ask(restored,'برگرد به همون فرمول اول').target.part.kind,'velocity');
  assert.deepEqual(ask(restored,'دومین فرمول رو توضیح بده').target.part,b);
  assert.equal(ask(restored,'فرمول شماره ۳ رو بنویس').target.content,'A=πr²');
  assert.ok(ask(restored,'برگرد به فرمول چهارم').ask);
  assert.equal(ask(restored,'فرمول ۱ مسابقه داره؟'),null);
  assert.equal(mediaTerms('یه فیلم آموزشی ازش نشون بده'),'');
  assert.equal(mediaTerms('یه فیلم آموزشی از مریخ بفرست'),'آموزشی مریخ');
});

test('ordinal recall returns the actual user words, never a rewritten intent or an unrelated position',()=>{
  const d=new Dialogue('',storage());
  d.add('فرمول شتاب','الف',{asked:'نه منظورم شتاب بود'});
  d.add('سؤال بعد','ب');
  assert.equal(ask(d,'اولین سوالم چی بود؟').quote,'نه منظورم شتاب بود');
  assert.equal(ask(d,'سؤال دوم من چی بود؟').quote,'سؤال بعد');
  assert.equal(ask(d,'برگرد به جواب اول').target.content,'الف');
  for(let i=0;i<65;i++)d.add('سؤال '+i,'جواب '+i);
  assert.equal(d.turns.length,67);
  assert.equal(ask(d,'اولین سوالم چی بود؟').quote,'نه منظورم شتاب بود');
  assert.equal(ask(d,'آخرین سوالم چی بود؟')?.quote,d.last.q);
});

test('remembered statements and corrections are retrieved with relevant history outside the recent window',()=>{
  const d=new Dialogue('',storage());
  d.add('یادت باشه اسم پروژه آسمانه','باشه');
  d.add('اشتباه گفتم، اسم پروژه بارانه','باران');
  for(let i=0;i<16;i++)d.add('تمرین '+i,'پاسخ '+i);
  const {history,earlier}=d.context('گفته بودم اسم پروژه چی بود؟');
  assert.equal(history.length,12);
  assert.equal(history[0].content,'تمرین 10');
  assert.equal(history.at(-1).content,'پاسخ 15');
  assert.equal(earlier[0].answer,'باشه');
  assert.equal(earlier[1].answer,'باران');
  assert.ok(earlier.length<=6);
});

test('long responses retain both opening and closing without flooding the next request',()=>{
  const d=new Dialogue('',storage());
  for(let i=0;i<22;i++)d.add('زمین '+i,'شروع'+'الف'.repeat(8000)+'پایان');
  const {history,earlier}=d.context('زمین');
  for(const s of [history.at(-1).content,history[1].content,earlier[0].answer]){
    assert.match(s,/^شروع.*پایان$/);
    assert.ok(s.length<=4800);
  }
  assert.ok(earlier[0].answer.length<=460);
});

test('personal and sensitive content never supplies media search context or a stored credential',()=>{
  const store=storage(),d=new Dialogue('',store);
  d.add('یادت باشه اسم تیم من آذر هست','حتماً');
  d.add('شماره تلفن ۰۹۱۲۱۲۳۴۵۶۷','خصوصی');
  d.add('موضوع خصوصی','خصوصی',{private:true});
  d.add('موضوع عمومی','الف');
  assert.deepEqual(d.mediaHistory().map(m=>m.content),['موضوع عمومی','الف']);
  const saved=new Dialogue('',store);
  assert.equal(saved.turns.length,2);
  assert.equal(ask(saved,'سؤال دوم من چی بود؟').quote,undefined);
  assert.equal(ask(saved,'سؤال چهارم چی بود؟').quote,'موضوع عمومی');
});

test('broken storage and corrupted transcripts do not break a conversation',()=>{
  const store=storage(),d=new Dialogue('',store);
  for(const data of ['{}','oops','[null,{"kind":"formula","q":5}]']){
    store.setItem(d.key,data);
    assert.deepEqual(new Dialogue('',store).turns,[]);
  }
  const blocked=new Dialogue('',{getItem(){throw Error()},setItem(){throw Error()}});
  blocked.add('الف','ب');
  assert.equal(blocked.last.content,'ب');
  blocked.reset();assert.equal(blocked.last,undefined);
});

test('explicit preferences can be revised without a one-turn request changing them',()=>{
  const d=new Dialogue('',storage());
  d.add('فقط متن بده','باشه');assert.equal(d.preference(),'');
  d.add('از این به بعد فقط متنی جواب بده','باشه');assert.equal(d.preference(),'text');
  d.add('فقط بگو','الف');assert.equal(d.preference(),'text');
  d.add('از حالا به بعد هم بنویس هم بگو','ب');assert.equal(d.preference(),'both');
  d.add('از این به بعد مثل قبل','ج');assert.equal(d.preference(),'');
});

test('a list maintains distinct items across Persian, Arabic and Latin numbering',()=>{
  assert.deepEqual(listItems('رنگ‌ها\n۱. آبی\n۲) طلایی\n٣- سبز\nشرح سبز\n4. سفید'),['آبی','طلایی','سبز\nشرح سبز','سفید']);
  assert.deepEqual(listItems('متن معمولی\nبا دو بند'),[]);
});

test('turns survive the old cutoff, reload, preference recall and four-digit ordinals',()=>{
  const store=storage(),d=new Dialogue('',store);
  d.add('فرمول سرعت','رابطهٔ اول',{kind:'formula',formula:true,parts:[a]});
  d.add('از این به بعد فقط متنی جواب بده','باشه');
  d.add('اسم پروژه سیمرغ است','سیمرغ');
  for(let i=4;i<=1200;i++)d.add('تمرین '+i,'پاسخ '+i);
  for(const chat of [d,new Dialogue('',store)]){
    assert.equal(chat.turns.length,1200);
    assert.equal(chat.preference(),'text');
    assert.equal(ask(chat,'اولین سوالم چی بود؟').quote,'فرمول سرعت');
    assert.equal(ask(chat,'برگرد به همون فرمول اول').target.part.kind,'velocity');
    assert.equal(ask(chat,'سؤال شماره ۶۱ من چی بود؟').quote,'تمرین 61');
    assert.equal(ask(chat,'سؤال شماره ۱۰۱ من چی بود؟').quote,'تمرین 101');
    assert.equal(ask(chat,'برگرد به جواب ١٢٠٠').target.content,'پاسخ 1200');
    const {history,earlier}=chat.context('اسم پروژه چی بود؟');
    assert.ok(earlier.some(t=>t.question.includes('سیمرغ')));
    assert.ok(earlier.length<=6);assert.equal(history.length,12);
  }
  d.reset();
  assert.equal(new Dialogue('',store).turns.length,0);
});

test('edits and continuations save just their own record, keeping long answers intact',()=>{
  const store=storage(),d=new Dialogue('',store);
  let writes=0;
  const write=store.setItem;
  store.setItem=(k,v)=>{writes++;write(k,v)};
  const entry=d.add('خلاصه','ابتدا');
  for(let i=0;i<75;i++)d.add('تمرین','پاسخ');
  entry.written=true;
  entry.content+='الف '.repeat(3000)+'سیاره زهره'+' ب'.repeat(4000)+'پایان';
  d.save(entry);
  assert.equal(writes,77);
  const reread=new Dialogue('',store);
  assert.equal(reread.turns[0].content,entry.content);
  assert.equal(reread.turns[0].written,true);
  const context=reread.context('زهره');
  assert.match(context.earlier[0].answer,/زهره/);
  assert.ok(context.earlier[0].answer.length<=460);
  assert.equal(reread.turns.length,76);
});

test('quota pressure keeps live recall and all successful writes, including other specialists',()=>{
  const store=storage(),d=new Dialogue('',store),other=new Dialogue('فوتسال',store);
  other.add('دفاع','پاسخ');
  for(let i=0;i<84;i++)d.add('سؤال '+i,'پاسخ '+i);
  store.setItem=()=>{throw Error('quota exceeded')};
  d.add('پیام تازه','فقط در حافظه');
  assert.ok(d.unsaved);assert.equal(d.turns.length,85);
  assert.equal(ask(d,'اولین سوالم چی بود؟').quote,'سؤال 0');
  assert.equal(new Dialogue('',store).turns.length,84);
  d.reset();assert.equal(new Dialogue('',store).turns.length,0);
  assert.equal(new Dialogue('فوتسال',store).turns.length,1);
});

test('older sessions upgrade without duplicate records and clear both formats',()=>{
  const store=storage(),{key,prefix}=new Dialogue('',store);
  const before=[{seq:19,q:'قبل از به‌روزرسانی',kind:'answer',topic:'',content:'پاسخ قدیمی'}];
  store.setItem(key,JSON.stringify(before));
  store.setItem(prefix+'12','broken');
  const d=new Dialogue('',store);
  assert.equal(d.turns.length,1);
  d.last.written=true;d.save();
  d.add('پیام جدید','پاسخ');
  const upgraded=new Dialogue('',store);
  assert.deepEqual(upgraded.turns.map(t=>t.seq),[19,20]);
  assert.equal(upgraded.turns[0].written,true);
  assert.ok(ask(upgraded,'اولین سوالم چی بود؟').ask);
  upgraded.reset();assert.equal(store.length,0);
});

test('retention questions with ordinals are distinct from requests to retrieve messages',()=>{
  const d=new Dialogue('',storage());
  for(const q of ['حافظهٔ مکالمه‌ات چند نوبته؟ بعد از ۶۰ نوبت پیام اول پاک میشه؟ خیلی کوتاه فقط متن بده','بعد از ۱۰۰ پیام، اولین سوالم پاک میشه؟','بعد ۶۰ پیام سؤال اول رو یادت میمونه؟'])
    assert.equal(ask(d,q)?.capacity,true,q);
  d.add('مقدار اولیه','پاسخ');
  assert.equal(ask(d,'بعد از ۶۰ پیام، اولین سوالم چی بود؟').quote,'مقدار اولیه');
  assert.equal(ask(d,'حافظه گوشی بعد از چند سال محدود میشه؟'),null);
});
