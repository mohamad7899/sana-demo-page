import assert from 'node:assert/strict';
import test from 'node:test';
import {canPlot,curveAt,orbitAt} from '../science-visuals.js';
import {readRequest} from '../reply-mode.js';

test('a follow-up can select a part and request two formats',()=>{
  const m=readRequest('دومی رو توضیح بده و متنش رو هم بده');
  assert.equal(m.ordinal,1);
  assert.equal(m.text,true);
  assert.equal(m.voice,true);
  assert.equal(readRequest('فرمول سوم رو بنویس').ordinal,2);
});
test('a graph, a photo, and the explanation of a visible graph differ',()=>{
  for(const q of ['نمودارش رو بکش','نمودار y=۳x^۲ - ۲x + ۱ رو بکش','شکل مدار رو بکش'])assert.equal(readRequest(q).drawing,true,q);
  for(const q of ['فرمول سرعت رو به شکل متن بده','عکس واقعی بده','این شکل رو توضیح بده','فیلم مدار بفرست','نمودار نکش'])assert.equal(readRequest(q).drawing,false,q);
  assert.equal(readRequest('این شکل رو توضیح بده').aboutDrawing,true);
  assert.equal(readRequest('عکس واقعی بده').requestMedia,true);
});
test('a written differential is recognized despite common spelling variations',()=>{
  for(const s of ['دیفرانسل تابع y = x² رو بنویس','مشتق ۳x^۲ + ۱','مشتق ایکس به توان دو']){
    const m=readRequest(s);assert.ok(m.formula&&m.text&&!m.voice,s);
  }
  assert.equal(readRequest('مفهوم مشتق تابع y=x² چیه؟').formula,false);
});
test('curve height and tangent are evaluated from coefficients only',()=>{
  assert.deepEqual(curveAt([1,-2,3],1),{y:2,slope:4});
  assert.deepEqual(curveAt([0,0,1],-2),{y:4,slope:-4});
  assert.deepEqual(curveAt([5],20),{y:5,slope:0});
  assert.equal(canPlot({kind:'curve',coefficients:[0,-2,5]}),true);
  for(const coefficients of [[],[Infinity],[NaN],['x'],Array(14).fill(1),[1e18]])assert.equal(canPlot({kind:'curve',coefficients}),false);
});
test('the orbit radius includes Earth and speed falls with altitude',()=>{
  assert.ok(Math.abs(orbitAt(400).radius-6771.0084)<0.001);
  assert.ok(Math.abs(orbitAt(400).speed-7.673)<0.001);
  assert.ok(orbitAt(400).speed>orbitAt(36000).speed);
});
