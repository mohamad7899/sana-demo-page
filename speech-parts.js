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
