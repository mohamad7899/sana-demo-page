const $ = id => document.getElementById(id);
const keys = ['female', 'male'];
const avatars = {};
const failures = {};
const status = $('model-state'), message = $('message'), stop = $('stop');
let active = null, generation = 0, leaving = false;
const say = value => { message.textContent = value; };
const card = key => document.querySelector('[data-character="'+key+'"]');
const state = (key, value) => { $('state-'+key).textContent = value; };
const count = () => keys.filter(k => avatars[k]).length;
function controls() {
  keys.forEach(k => {
    $('speak-'+k).disabled = !avatars[k] || !!active;
    $('audio-'+k).disabled = !avatars[k] || !!active;
    card(k).classList.toggle('talking', active === k);
  });
  stop.disabled = !active;
}
function updateStatus() {
  if (active) { status.textContent = active === 'female' ? 'خانم در حال گفتار' : 'آقا در حال گفتار'; return; }
  if (count() === 2) status.textContent = 'هر دو مدل سه‌بعدی آماده‌اند';
  else if (count() + Object.keys(failures).length < 2) status.textContent = 'در حال بارگذاری خودکار…';
  else if (count() === 1) status.textContent = 'یک مدل سه‌بعدی · یک تصویر ثابت';
  else status.textContent = 'نمای ثابت · سه‌بعدی در دسترس نیست';
}
function fallback(key, error) {
  console.warn(key, error);
  failures[key] = true;
  avatars[key]?.dispose(); delete avatars[key];
  card(key).classList.remove('ready');
  state(key, 'تصویر ثابت · 3D در دسترس نیست');
  controls(); updateStatus();
}
async function loadBoth() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) throw new Error('WebGL2 unavailable');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const engine = await import('./engine/index.js');
    if (leaving) return;
    await Promise.allSettled(keys.map(async key => {
      let instance;
      try {
        instance = new engine.TalkingAvatar({container:$('avatar-'+key),avatarUrl:engine.AVATARS[key], onError:err=>console.warn(key,err)});
        await instance.ready;
        if (leaving) { instance.dispose(); return; }
        avatars[key] = instance;
        card(key).classList.add('ready');
        state(key,'مدل سه‌بعدی · آماده');
        controls(); updateStatus();
      } catch (error) { instance?.dispose(); if (!leaving) fallback(key,error); }
    }));
  } catch (error) {
    if (!leaving) keys.forEach(key => fallback(key,error));
  }
  if (!leaving && count() < 2) say('برای نمایش سه‌بعدی هر دو شخصیت، مرورگر دارای WebGL2 و شتاب‌دهی گرافیکی و اتصال اینترنت لازم است.');
}
async function play(key, getAudio) {
  if (!avatars[key] || active) return;
  const instance = avatars[key], token = ++generation;
  active = key; controls(); updateStatus(); say('آماده‌سازی صدا و حرکت لب…'); state(key,'در حال آماده‌سازی گفتار');
  try {
    await instance.audioContext();
    const audio = await getAudio();
    if (token !== generation) return;
    state(key,'در حال گفتار');
    await instance.speak(audio);
    if (token === generation) say('پخش تمام شد.');
  } catch (error) {
    console.warn(error);
    if (token === generation) say('پخش انجام نشد. اتصال یا سرویس صوتی را بررسی کن.');
  } finally {
    if (token === generation) {
      active = null; state(key,'مدل سه‌بعدی · آماده'); controls(); updateStatus();
    }
  }
}
keys.forEach(key => {
  $('speak-'+key).addEventListener('click', () => play(key, async () => {
    const response = await fetch('https://sana-admin-panel.pages.dev/api/speech', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({text:'سلام! من سانا هستم. به آزمایش آواتار سه بعدی سانا دمو خوش آمدی.',voice:key})
    });
    if (!response.ok) throw new Error('Speech service unavailable: '+response.status);
    const blob = await response.blob();
    if (!blob.size || !blob.type.includes('audio')) throw new Error('Non-audio response');
    return blob;
  }));
  $('audio-'+key).addEventListener('change', event => {
    const input = event.currentTarget, audio = input.files?.[0]; input.value = '';
    if (!audio) return;
    if (audio.size > 15*1024*1024) { say('فایل صوتی حداکثر ۱۵ مگابایت انتخاب کن.'); return; }
    void play(key, () => Promise.resolve(audio));
  });
});
stop.addEventListener('click', () => {
  const key = active;
  generation++; if (key) { avatars[key]?.stopSpeaking(); state(key,'مدل سه‌بعدی · آماده'); }
  active = null; controls(); updateStatus(); say('پخش متوقف شد.');
});
window.addEventListener('pagehide', e => { if (!e.persisted) { leaving = true; generation++; Object.values(avatars).forEach(a=>a.dispose()); } });
controls();
void loadBoth();
