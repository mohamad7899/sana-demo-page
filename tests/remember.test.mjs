import assert from 'node:assert/strict';
import test from 'node:test';
import {Dialogue,recall} from '../dialogue.js';
import {readRequest} from '../reply-mode.js';

function storage(){
  const rows=new Map();
  return {get length(){return rows.size;},key:i=>[...rows.keys()][i],getItem:k=>rows.get(k)??null,
    setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k),dump:()=>[...rows.values()].join(' ')};
}
const ask=(d,q)=>recall(d.turns,q,readRequest(q));
test('device memory is opt-in, per specialist and usable after closing the original tab',()=>{
  const device=storage(),tab=storage();
  const d=new Dialogue('',tab,device);
  d.add('اسم پروژه من سیمرغ است','باشه');
  assert.equal(device.length,0);
  assert.equal(new Dialogue('',storage(),device).last,undefined);
  assert.equal(d.setPersistent(true),true);
  assert.equal(tab.length,0);
  d.add('از این به بعد فقط متنی جواب بده','باشه');
  const reopened=new Dialogue('',storage(),device);
  assert.equal(reopened.persistent,true);
  assert.equal(reopened.turns.length,2);
  assert.equal(reopened.preference(),'text');
  assert.equal(new Dialogue('فوتبال',storage(),device).last,undefined);
  const sport=new Dialogue('والیبال',storage(),device);
  sport.setPersistent(true);sport.add('امتیاز','ورزش');
  assert.equal(reopened.reset(),true);
  assert.equal(new Dialogue('',storage(),device).last,undefined);
  assert.equal(new Dialogue('والیبال',storage(),device).last.content,'ورزش');
  assert.doesNotMatch(device.dump(),/سیمرغ/);
});
test('switching off removes the durable copy and stale tabs cannot recreate it',()=>{
  const device=storage(),tab=storage(),d=new Dialogue('',tab,device);
  d.setPersistent(true);
  d.add('الف','ب');
  const old=new Dialogue('',storage(),device);
  assert.equal(d.setPersistent(false),true);
  old.add('قدیمی','پاسخ');
  assert.equal(old.unsaved,true);
  assert.equal(device.length,0);
  assert.equal(new Dialogue('',tab,device).last.content,'ب');
  assert.equal(new Dialogue('',storage(),device).last,undefined);
});
test('clearing and simultaneous tabs cannot overwrite a newer saved response',()=>{
  const device=storage(),d=new Dialogue('',storage(),device);
  d.setPersistent(true);
  const other=new Dialogue('',storage(),device);
  d.add('الف','پاسخ اول');
  other.add('ب','متفاوت');
  assert.equal(other.unsaved,true);
  assert.equal(new Dialogue('',storage(),device).last.content,'پاسخ اول');
  d.reset();
  other.save();assert.equal(new Dialogue('',storage(),device).last,undefined);
});
test('failed migration rolls back without losing the tab transcript',()=>{
  const device=storage(),tab=storage(),d=new Dialogue('',tab,device);
  d.add('الف','۱');d.add('ب','۲');
  const write=device.setItem;
  device.setItem=(k,v)=>{if(device.length)throw Error('quota');write(k,v)};
  assert.equal(d.setPersistent(true),false);
  assert.equal(device.length,0);
  assert.equal(d.persistent,false);
  assert.equal(new Dialogue('',tab,device).turns.length,2);
});
test('private and sensitive inputs stay out of disk and future prompt excerpts',()=>{
  const device=storage(),d=new Dialogue('',storage(),device);
  d.add('رمز حساب من ۱۲۳۴ است','اوکی');
  d.add('یادداشت محرمانه','یادداشت دوم',{private:true});
  d.setPersistent(true);
  d.add('شماره کارت ۶۰۳۷۹۹۱۲۳۴۵۶۷۸۹۰','باشه');
  for(let i=0;i<10;i++)d.add('متن عادی '+i,'باشه');
  d.add('گذرواژه','محرمانه');
  assert.doesNotMatch(device.dump()+JSON.stringify(d.context('یادداشت و رمز من چی بود؟')),/محرمانه|گذرواژه|۶۰۳۷|۱۲۳۴/);
});
test('a new calculation stays in context when the answer ends and the topic starts with digits',()=>{
  const tab=storage(),device=storage(),d=new Dialogue('',tab,device);
  const q='۱۰۰۰ رو ۲۰ درصد کم کن بعد ۲۰ درصد زیاد کن، فقط متن بده';
  const answer='۹۶۰\nمقدار شروع ۱۰۰۰، ۲۰ درصد کاهش می‌شود ۸۰۰، ۲۰ درصد افزایش می‌شود ۹۶۰.';
  d.add('۳۰ درصد از ۲۰۰ چنده؟','۶۰');
  d.add(q,answer,{topic:'۱۰۰۰ ۲۰ درصد کم کن بعد ۲۰ درصد زیاد کن'});
  const lastPair=thread=>thread.context('حالا ۲۰ درصدش چقدره؟ هم بگو هم بنویس').history.slice(-2).map(m=>m.content);
  assert.deepEqual(lastPair(d),[q,answer]);
  assert.deepEqual(lastPair(new Dialogue('',tab,device)),[q,answer]);
  d.setPersistent(true);
  assert.deepEqual(lastPair(new Dialogue('',storage(),device)),[q,answer]);
});
test('a sensitive number inside any single field still excludes the entire turn',()=>{
  const tab=storage(),device=storage(),d=new Dialogue('',tab,device);
  const value='۱۲۳ ۴۵۶ ۷۸۹';
  for(const key of ['q','asked','content','topic'])d.add('الف','ب',{[key]:value});
  for(const key of ['title','equation','note'])d.add('الف','ب',{parts:[{kind:'formula',title:'x',equation:'y',[key]:value}]});
  assert.equal(d.context('چه عددی؟').history.length,0);
  assert.doesNotMatch(tab.dump(),/۱۲۳/);
  d.setPersistent(true);
  assert.doesNotMatch(device.dump(),/۱۲۳/);
});
test('corrected details come from the speaker after hundreds of unrelated turns',()=>{
  const device=storage(),d=new Dialogue('',storage(),device);
  d.add('اسم من محمده','من محمد هستم');
  d.add('یادت باشه اسم پروژه‌م بارانه','آذر');
  d.add('نه منظورم سیمرغ بود','چیز دیگر');
  for(let i=0;i<240;i++)d.add('تمرین '+i,'اسم پروژه من اشتباه است');
  d.setPersistent(true);
  const reloaded=new Dialogue('',storage(),device);
  assert.match(ask(reloaded,'یادته اسم پروژه‌م چی بود؟ فقط متن بده').quote,/سیمرغ/);
  assert.match(ask(reloaded,'اسم من چیه؟').quote,/محمد/);
  assert.ok(ask(reloaded,'رنگ مورد علاقه‌ام چی بود؟').ask);
  assert.equal(ask(reloaded,'سه پیام پیش چی گفتم؟').quote,'تمرین 237');
  assert.equal(ask(reloaded,'۲۴۱ پیام قبل چی گفتم؟').quote,'نه منظورم سیمرغ بود');
  assert.equal(ask(reloaded,'بعد از بستن تب پیام‌ها میمونن؟').capacity,true);
});
test('long questions survive reload with the beginning and end in bounded context',()=>{
  const device=storage(),d=new Dialogue('',storage(),device),q='شروع'+'ب'.repeat(3970)+'پایان';
  d.setPersistent(true);d.add(q,'پاسخ');
  const r=new Dialogue('',storage(),device);
  assert.equal(ask(r,'اولین سؤال من چی بود؟').quote,q);
  const recent=r.context('حالا').history[0].content;
  assert.match(recent,/^شروع.*پایان$/);assert.ok(recent.length<=700);
});

test('recalling a personal fact does not send the quote to a media search',()=>{
  const d=new Dialogue('',storage(),storage());
  d.add('اسم من محمده','باشه');
  d.add('رنگ مورد علاقه‌ام سبزه','به خاطر سپردم');
  d.add('اسمم چی بود؟','گفتی اسم من محمده',{kind:'recall'});
  assert.deepEqual(d.mediaHistory(),[]);
});
