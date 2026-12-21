import assert from 'node:assert/strict';
import test from 'node:test';
import {readRequest,mediaTerms} from '../reply-mode.js';

const cases=[
  ['سلام خوبی؟',{voice:true,text:false,requestMedia:false}],
  ['چرا آسمان آبی است؟',{voice:true,text:false,requestMedia:false}],
  ['فرمول سرعت',{formula:true,text:true,voice:false}],
  ['فقط فرمول مساحت دایره رو بده',{formula:true,text:true,voice:false}],
  ['فرمولش رو بده',{formula:true,text:true,voice:false}],
  ['توضیح بده',{follow:true,voice:true,text:false}],
  ['این فرمول رو توضیح بده',{formulaRef:true,voice:true,text:false}],
  ['توضیح بده فرمول رو',{formulaRef:true,voice:true,text:false}],
  ['فرمولش رو توضیح بده',{formulaRef:true,voice:true,text:false}],
  ['فرمولو توضیح بده و متنش رو هم بده',{formulaRef:true,voice:true,text:true}],
  ['فرمول شتاب رو بنویس و توضیح بده',{formula:true,voice:true,text:true}],
  ['فرمول یک مسابقه داره؟',{formula:false}],
  ['یه متن دربارهٔ فوتبال بنویس',{text:true,voice:false,previous:false}],
  ['بابا بنویس',{text:true,voice:false,previous:true}],
  ['متنشو بده',{text:true,voice:false,previous:true}],
  ['متن جواب قبلی رو بنویس',{text:true,voice:false,previous:true}],
  ['این متن رو توضیح بده',{text:false,voice:true,aboutText:true}],
  ['توضیحاترو بگو و متنشک بده',{text:true,voice:true,follow:true}],
  ['هم بگو هم بنویس',{text:true,voice:true}],
  ['عکس بفرست',{kind:'image',mediaOnly:true,requestMedia:true}],
  ['عکسش رو برام بفرست',{kind:'image',mediaOnly:true,requestMedia:true}],
  ['عکس مسی رو نشون بده',{kind:'image',mediaOnly:true,requestMedia:true}],
  ['فیلم بفرست',{kind:'video',mediaOnly:true,requestMedia:true}],
  ['ویدئوش رو هم بده',{kind:'video',mediaOnly:true,requestMedia:true}],
  ['فیلمش رو پخش کن',{kind:'video',mediaOnly:true,requestMedia:true}],
  ['این عکس رو توضیح بده',{current:true,voice:true,requestMedia:false}],
  ['عکس دوم رو توضیح بده و متنش رو هم بفرست',{current:true,ordinal:1,text:true,voice:true}],
  ['این فیلم رو فقط متنی توضیح بده',{current:true,text:true,voice:false}],
  ['یه فیلم از مریخ بفرست و برام توضیح بده',{requestMedia:true,voice:true,mediaOnly:false}],
  ['چطور فیلم ساخته میشه؟',{requestMedia:false,voice:true}],
  ['تفاوت عکس و فیلم چیه؟',{requestMedia:false,voice:true}],
  ['توضیح بده چرا آسمان آبیه',{follow:false,voice:true}]
];
for(const [query,expected] of cases){
  test(query,()=>{
    const mode=readRequest(query);
    for(const [key,value] of Object.entries(expected))assert.equal(mode[key],value,key);
  });
}
test('A request without a new subject retains the existing topic',()=>{
 for(const s of ['فیلمشو بفرست','عکسش رو هم بده','عکس بفرست','فیلم بفرست'])assert.equal(mediaTerms(s),'');
 assert.equal(mediaTerms('عکس برج ایفل رو بفرست'),'برج ایفل');
});

test('a question about a term is different from a request for a formula or film',()=>{
  for(const q of ['فرمول یک چیه؟','تفاوت فرمول و معادله رو ساده بگو','معنی کلمه معادله چیست؟','اسم فیلم ساخته اصغر فرهادی رو بگو']){
    const mode=readRequest(q);
    assert.equal(mode.formula,false,q);
    assert.equal(mode.requestMedia,false,q);
    assert.equal(mode.voice,true,q);
    assert.equal(mode.text,false,q);
  }
  assert.equal(readRequest('فرمول یک دایره رو بنویس').formula,true);
  assert.equal(readRequest('فرمول سرعت چیه؟').formula,true);
  assert.equal(readRequest('اسمش رو بگو و فیلمش رو هم بفرست').requestMedia,true);
});
