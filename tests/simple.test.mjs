import test from 'node:test';
import assert from 'node:assert/strict';
import {readRequest} from '../reply-mode.js';

// A question with its own subject must reach the assistant even when media or
// an old explanation is open. Quoted verbs belong to the input, not the UI.
const direct=[
  'این متن رو به انگلیسی ترجمه کن: من امروز به مدرسه می‌روم. فقط متن بده',
  'معنی عبارت «فیلم بفرست» به انگلیسی چیه؟ فقط متن بده',
  'تفاوت عکس و فیلم رو توی یک جمله توضیح بده. فقط متن بده',
  'نتیجهٔ ۱۹ ضربدر ۳ رو توی یک خط نشون بده. فقط متن بده',
  'پایتخت کانادا کجاست؟ فقط اسم شهر رو بنویس',
  'مساحت مستطیل با طول ۱۲ و عرض ۵ سانتی‌متر چنده؟ فقط عدد رو بنویس',
  'نتیجه مسابقه رو در یک خط نشون بده، فقط متن بده',
  'توضیح بده عکس دیجیتال چیه؟ فقط متن بده',
  'یه متن درباره فیلم مستند بنویس',
  'یک جمله با کلمهٔ «عکس» بنویس',
  'به انگلیسی بنویس «عکس گربه بفرست»',
  'این جمله را ترجمه کن: «هم بگو هم بنویس» فقط متن بده',
  'این نوشته رو خلاصه کن: برای کوهنوردی آب کافی ببرید. فقط متن بده',
  'به فارسی ترجمه کن: Send me a video. فقط متن بده',
  'معنی «تصویر» رو بنویس',
  'فیلم کوتاه یعنی چی؟ فقط متن بده',
  'این متن رو رسمی کن: فیلم رو بفرست. فقط متن بده',
  'این متن رو بازنویسی کن\nسلام، امروز دیر میام. فقط متن بده',
  'معنی واژهٔ «بگو» رو بنویس',
  '«فرمول سرعت رو بنویس» را ترجمه کن و فقط متن بده',
  'عکس‌العمل یعنی چی؟ فقط متن بده',
  'نمودار یعنی چی؟ فقط متن بده',
  'تعریف تصویر رو فقط کتبی بگو',
  'چه فرقی بین فیلم و کلیپ هست؟ فقط متن بده',
  'فیلم‌برداری را با یک مثال توضیح بده، فقط متن بده',
  'مساحت رو در یک جمله تعریف کن، فقط متن بده',
  'نتیجه رو به صورت متن نشون بده، عکس و فیلم نمی‌خوام',
  'تاریخ اختراع دوربین عکاسی رو بنویس',
  'نام کارگردان فیلم جدایی نادر از سیمین رو بنویس',
  'درباره فیلم مستند یک متن کوتاه بنویس'
];
const modes=direct.map(q=>[q,{kind:'',requestMedia:false,ambiguous:false,current:false,follow:false,
  previous:false,aboutText:false,formula:false,drawing:false,formulaRef:false,voice:false,text:true}]);
modes.push(
  ['تفاوت عکس و فیلم چیه؟',{kind:'',ambiguous:false,voice:true,text:false}],
  ['فیلم مستند یعنی چی؟',{kind:'',ambiguous:false,voice:true,text:false}],
  ['کلمه عکس به انگلیسی چی میشه؟',{kind:'',ambiguous:false,voice:true,text:false}],
  ['چطور فیلم بسازم؟',{kind:'',ambiguous:false,voice:true,text:false}],
  ['چرا عکس تار میشه؟',{kind:'',ambiguous:false,voice:true,text:false}],
  ['سانا جان، اکسیژن چیه؟',{voice:true,text:false}],
  ['پایتخت ژاپن رو هم بگو هم بنویس',{voice:true,text:true}],
  ['به انگلیسی بگو «متن بده»',{voice:true,text:false,previous:false}],
  ['این عکس رو توضیح بده',{current:true,requestMedia:false}],
  ['این فیلم رو فقط متنی توضیح بده',{current:true,text:true,voice:false}],
  ['عکس دوم رو توضیح بده و متنش رو هم بفرست',{current:true,ordinal:1,text:true,voice:true}],
  ['عکس «برج ایفل» رو نشون بده',{kind:'image',requestMedia:true}],
  ['فیلم بازی رو بفرست',{kind:'video',requestMedia:true}],
  ['یه فیلم از مریخ بفرست و برام توضیح بده',{kind:'video',requestMedia:true,voice:true}],
  ['عکسش رو بفرست و اسمش رو هم بنویس',{kind:'image',requestMedia:true,text:true}],
  ['فرمول مساحت مثلث رو بنویس',{formula:true,text:true,voice:false}],
  ['این متن رو توضیح بده',{aboutText:true,voice:true}],
  ['فقط متن جواب قبلی رو بنویس',{previous:true,text:true,voice:false}],
  ['این فرمول رو توضیح بده',{formulaRef:true,voice:true}],
  ['نمودار تابع y = 2x رو بکش',{drawing:true}]
);
for(const [q,expected] of modes)test('presentation • '+q,()=>{
  const mode=readRequest(q);
  for(const [k,v] of Object.entries(expected))assert.equal(mode[k],v,k);
});

for(const q of [
  'این جمله رو به انگلیسی ترجمه کن: لطفاً پنجره را ببند. فقط ترجمه رو بنویس.',
  'از فرانسه به فارسی ترجمه کن: Merci ! فقط ترجمه‌اش را بنویس',
  'ترجمه کن: Turn on the video.\nجواب رو کتبی بده.',
  'شکل رسمی «می‌خوام برم خونه» رو بنویس. فقط جملهٔ رسمی رو بنویس.',
  'صورت محاوره‌ای «من فردا به خانه می‌روم» را بنویس.',
  'به شکل رسمی بنویس: سلام، فیلم رو بذار',
  'این جمله را بازنویسی کن: «نمودار رو رسم کن» فقط بازنویسی را بنویس.',
  'در جملهٔ «عکس را پاک کن» فعل را بنویس.'
])test('written language task stays in chat • '+q,()=>{
  const r=readRequest(q);
  assert.ok(r.inline&&r.text&&!r.voice);
  for(const key of ['drawing','current','previous','requestMedia','follow','aboutText','formula'])
    assert.equal(r[key],false,key);
});
test('only real instructions outside quoted or pasted data control delivery',()=>{
  for(const [q,text,voice] of [
    ['این جمله رو ترجمه کن: «فقط ترجمه رو بنویس»',false,true],
    ['به انگلیسی ترجمه کن: فقط بنویس',false,true],
    ['ترجمه کن: "فیلم را بفرست. فقط متن بده."',false,true],
    ['ترجمه کن: «فقط صدایش کن». هم بگو هم بنویس',true,true],
    ['به انگلیسی ترجمه کن: پنجره را باز کن. فقط صوتی بگو',false,true],
    ['ترجمه کن: «نمودار رسم کن» فقط متن بده',true,false]
  ]){
    const r=readRequest(q);
    assert.deepEqual([r.text,r.voice,r.drawing,r.requestMedia],[text,voice,false,false],q);
  }
  assert.ok(readRequest('شکل یک مثلث رو رسم کن').drawing);
  assert.ok(readRequest('نمودار تابع y=x² را رسم کن').drawing);
  assert.ok(!readRequest('شکل رسمی درخواست رو چطور بنویسم؟').drawing);
});
