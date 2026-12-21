import test from 'node:test';
import assert from 'node:assert/strict';
import {splitSpeech} from '../speech-parts.js';
test('short voice answers stay in one request',()=>{
  const s='نتیجهٔ بازی بارسلونا و رئال سوسیداد تأیید نشد.';
  assert.deepEqual(splitSpeech(s),[s]);
  assert.deepEqual(splitSpeech('  https://example.org/a  '),[]);
});
test('the opening sentence can play while the rest is prepared',()=>{
  const first='مقدار میانگین سرعت برای این مسافت برابر با 12.5 متر بر ثانیه است.';
  const full=first+' '+('توضیح بعدی با جزییات بیشتر و مثال عددی. '.repeat(65)).trim();
  const chunks=splitSpeech(full);
  assert.equal(chunks[0],first);
  assert.ok(chunks.every(t=>Array.from(t).length<=440));
  assert.equal(chunks.join(' '),full);
});
test('long input preserves words, decimal points and Unicode characters',()=>{
  const full=('با دقت 3.14 و عدد ۲٫۷۱ اندازه می‌گیریم 🏆 '.repeat(50)).trim();
  const chunks=splitSpeech(full);
  assert.ok(Array.from(chunks[0]).length<150);
  assert.equal(chunks.join(' '),full);
  assert.equal(splitSpeech('🎲'.repeat(1010)).join(''),'🎲'.repeat(1010));
});
