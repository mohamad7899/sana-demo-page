// Ask for a short opening phrase, then prepare the next segment as it plays.
// Lengths are Unicode code points. A period inside a number is not a stop.
export function splitSpeech(text){
  const clean=String(text).replace(/https?:\/\/\S+/gi,'').replace(/[*#_`]/g,' ').replace(/\s+/g,' ').trim();
  const chars=Array.from(clean),chunks=[];
  let start=0;
  while(start<chars.length){
    const first=chunks.length===0;
    const left=chars.length-start;
    if(left<=(first?165:440)){chunks.push(chars.slice(start).join(''));break;}
    const limit=start+(first?145:440);
    let sentence=0,clause=0,space=0;
    for(let i=start+(first?34:175);i<=limit;i++){
      if(chars[i]!==' ')continue;
      space=i;
      if(/[؟?。.！!]/.test(chars[i-1])){
        sentence=i;
        if(first)break;
      }else if(/[،,؛:]/.test(chars[i-1]))clause=i;
    }
    let end=sentence||clause||space;
    if(!end){
      // A single long word has no natural break. Keep it intact if possible.
      end=chars.indexOf(' ',limit);
      if(end<0)end=chars.length;
      end=Math.min(end,start+440);
    }
    chunks.push(chars.slice(start,end).join('').trim());
    start=end+(chars[end]===' '?1:0);
  }
  return chunks.filter(Boolean);
}

// Start an MP3 as bytes arrive when the browser can decode the stream.
// Keep a complete copy for phoneme timing, replay and non-streaming fallback.
export async function openingAudio(response,signal){
  const type=response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  if(!response.body||!['audio/mpeg','audio/mp3'].includes(type)||
    !globalThis.MediaSource?.isTypeSupported?.('audio/mpeg'))return null;
  const source=new MediaSource();
  const finished=response.clone().blob().then(blob=>blob.size?blob:null).catch(()=>null);
  // If the whole clip is available already, normal playback is less work.
  let timer;
  const fast=await Promise.race([finished,new Promise(resolve=>{timer=setTimeout(resolve,45);})]);
  clearTimeout(timer);
  if(fast||signal.aborted){
    response.body.cancel().catch(()=>{});
    return fast;
  }
  const reader=response.body.getReader();
  let stopped=false;
  const stop=()=>{
    if(stopped)return;
    stopped=true;
    signal.removeEventListener('abort',stop);
    reader.cancel().catch(()=>{});
  };
  signal.addEventListener('abort',stop,{once:true});
  source.addEventListener('sourceclose',stop,{once:true});
  function attach(fail){
    source.addEventListener('sourceopen',()=>{
      if(stopped)return;
      try{
        const buffer=source.addSourceBuffer('audio/mpeg');
        const next=async()=>{
          if(stopped)return;
          try{
            const {done,value}=await reader.read();
            if(stopped)return;
            if(done){source.endOfStream();stop();return;}
            buffer.appendBuffer(value);
          }catch{if(!stopped)fail();}
        };
        buffer.addEventListener('updateend',next);
        buffer.addEventListener('error',fail,{once:true});
        void next();
      }catch{fail();}
    },{once:true});
  }
  return {source,attach,stop,finished,started:false};
}
