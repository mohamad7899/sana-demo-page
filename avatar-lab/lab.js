const $ = (id) => document.getElementById(id);
const stage = $('avatar'), empty = $('empty'), message = $('message'), status = $('model-state');
const load = $('load'), speak = $('speak'), stop = $('stop'), file = $('audio');
const choices = [...document.querySelectorAll('[data-model]')];
let engine = null, avatar = null, selected = 'female', loading = false, playing = false, generation = 0;
const say = (m) => { message.textContent = m; };
function controls() {
  load.disabled = loading || playing;
  speak.disabled = loading || playing || !avatar;
  file.disabled = loading || playing || !avatar;
  stop.disabled = !playing;
  choices.forEach(b => { b.disabled = loading || playing; b.classList.toggle('active', b.dataset.model === selected); b.setAttribute('aria-pressed', String(b.dataset.model === selected)); });
}
function errorMessage(err) { console.warn(err); say('عملیات انجام نشد. اتصال اینترنت یا پشتیبانی مرورگر از WebGL2 را بررسی کن.'); }
async function loadModel() {
  if (loading || playing) return;
  loading = true; controls(); status.textContent = 'در حال بارگذاری…'; say('');
  try {
    if (!engine) {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) throw new Error('WebGL2 unavailable');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      engine = await import('./engine/index.js');
    }
    if (!avatar) {
      avatar = new engine.TalkingAvatar({container:stage,avatarUrl:engine.AVATARS[selected],onError:errorMessage});
      await avatar.ready;
    } else await avatar.setAvatar(engine.AVATARS[selected]);
    empty.hidden = true; status.textContent = 'مدل سه‌بعدی آماده است'; say('آواتار آماده است. نگاه و پلک‌زدن به‌صورت خودکار متحرک‌اند.');
    load.textContent = 'بارگذاری دوباره';
  } catch (e) {
    avatar?.dispose(); avatar = null; empty.hidden = false;
    status.textContent = 'مدل بارگذاری نشد'; errorMessage(e);
    empty.querySelector('strong').textContent = 'مدل سه‌بعدی در دسترس نیست';
    empty.querySelector('p').textContent = 'این مرورگر ممکن است از WebGL2 پشتیبانی نکند. با Chrome یا Edge روی دستگاه دارای شتاب‌دهی گرافیکی امتحان کن.';
  } finally { loading = false; controls(); }
}
choices.forEach(b => b.addEventListener('click', () => {
  selected = b.dataset.model; controls(); if(avatar) void loadModel();
}));
load.addEventListener('click', loadModel);
async function play(getAudio) {
  if (!avatar || playing || loading) return;
  const token = ++generation;
  playing = true; controls(); say('آماده‌سازی صدا و حرکت لب…');
  const instance = avatar;
  try {
    // Start the SDK's AudioContext within the user gesture before any network await.
    await instance.audioContext();
    const audio = await getAudio();
    if (token !== generation) return;
    status.textContent = 'در حال گفتار';
    await instance.speak(audio);
    if (token === generation) say('پخش تمام شد.');
  } catch (err) { if(token===generation) errorMessage(err); }
  finally { if(token===generation) { playing = false; status.textContent = 'مدل سه‌بعدی آماده است'; controls(); } }
}
speak.addEventListener('click', () => play(async () => {
  const response = await fetch('https://sana-admin-panel.pages.dev/api/speech', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({text:'سلام! من سانا هستم. به آزمایش آواتار سه بعدی سانا دمو خوش آمدی. این نمونه برای بررسی حرکت لب و چشم طراحی شده است.',voice:selected})
  });
  if(!response.ok) throw new Error('Speech service unavailable: '+response.status);
  const blob = await response.blob();
  if(!blob.size || !blob.type.includes('audio')) throw new Error('Non-audio response');
  return blob;
}));
file.addEventListener('change', () => {
  const audio = file.files?.[0]; file.value = '';
  if (!audio) return;
  if (audio.size > 15*1024*1024) { say('فایل صوتی حداکثر ۱۵ مگابایت انتخاب کن.'); return; }
  void play(() => Promise.resolve(audio));
});
stop.addEventListener('click', () => {
  generation++; avatar?.stopSpeaking(); playing=false; controls();
  status.textContent = 'مدل سه‌بعدی آماده است'; say('پخش متوقف شد.');
});
window.addEventListener('pagehide', e => { if (!e.persisted) avatar?.dispose(); });
controls();
