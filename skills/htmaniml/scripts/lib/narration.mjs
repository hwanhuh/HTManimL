import {execFile} from 'node:child_process';
import {readFileSync,statSync} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {dirname,isAbsolute,join,resolve,win32} from 'node:path';
import {promisify} from 'node:util';

const run=promisify(execFile);
const ms=n=>Number.isSafeInteger(n)&&n>=0;

// Validate the entire selected language even for a clip. Other languages
// may still be in production and need no files on this machine.
export function planNarration(path,lang,poses,first,last){
  function fail(message){throw Error('Narration ('+lang+'): '+message)}
  if(!isAbsolute(path)&&/^[a-z][\w+.-]*:/i.test(path))fail('use a local JSON file.');
  if(!statSync(path,{throwIfNoEntry:false})?.isFile())fail('missing local JSON file '+path+'.');
  let tracks;
  try{tracks=JSON.parse(readFileSync(path,'utf8'))}
  catch(error){fail('cannot read '+path+'. '+error.message)}
  if(!tracks||!Object.hasOwn(tracks,lang)||!tracks[lang])fail('missing language. Check --lang and '+path+'.');
  const {audio,duration,cues,captions=[]}=tracks[lang];
  if(typeof audio!=='string'||!audio.trim()||win32.isAbsolute(audio)||/[:\0]/.test(audio))
    fail('audio must be a relative local file path.');
  const file=resolve(dirname(path),audio);
  if(!statSync(file,{throwIfNoEntry:false})?.isFile())fail('missing local audio file '+file+'.');
  if(!ms(duration)||!duration)fail('duration must be a positive integer in milliseconds.');
  if(!Array.isArray(cues)||cues.length!==poses.length)fail('supply one cue for every step in deck order.');
  const windows=poses.map(({id,duration:move},i)=>{
    const cue=cues[i];
    if(cue?.step!==id)fail('expected step "'+id+'" at cue '+(i+1)+'.');
    const end=i+1<cues.length?cues[i+1]?.at:duration;
    if(!ms(cue.at)||(!i&&cue.at!==0)||!ms(end)||end<=cue.at||end>duration)
      fail('cue times must start at zero and increase before duration. Check step '+id+'.');
    if(cue.duration!==undefined&&(!ms(cue.duration)||cue.duration>end-cue.at))
      fail('duration at step '+id+' must fit inside its cue window.');
    if(i&&move===0&&cue.duration>0)fail('step '+id+' is a cut. Give it motion in the deck before retiming it.');
    return {at:cue.at,end,motion:cue.duration??Math.min(move,end-cue.at)};
  });
  const start=windows[first].at,end=windows[last].end;
  if(!Array.isArray(captions))fail('captions must be an array.');
  const clipped=[];
  let previous=0;
  for(const [i,caption] of captions.entries()){
    const {start:a,end:b,text}=caption??{};
    if(!ms(a)||!ms(b)||a<previous||a>=b||b>duration)
      fail('caption '+(i+1)+' must be ordered, non-overlapping and inside duration.');
    if(typeof text!=='string'||!text.trim()||/[\0-\x09\x0b-\x1f]|\n\s*\n/.test(text))
      fail('caption '+(i+1)+' needs text without blank lines or control characters.');
    previous=b;
    if(a<end&&b>start)clipped.push({start:Math.max(0,a-start),end:Math.min(b,end)-start,text:text.trim()});
  }
  return {file,lang,start,end,windows:windows.slice(first,last+1),captions:clipped};
}

function timestamp(ms){
  const digits=(n,width=2)=>String(n).padStart(width,'0');
  return digits(Math.floor(ms/3600000))+':'+digits(Math.floor(ms/60000)%60)+':'+
    digits(Math.floor(ms/1000)%60)+','+digits(ms%1000,3);
}

// Restrict both probing and muxing to local recordings. FFmpeg also
// recognizes playlists and manifests, which could otherwise fetch URLs.
function recording({start,file}){
  return ['-protocol_whitelist','file','-format_whitelist','wav,aiff,flac,mp3,aac,ogg,mov,matroska,webm',
    '-ss',start+'ms','-i',file];
}

async function ffmpeg(bin,args){
  try{await run(bin,['-nostdin','-v','error','-xerror','-abort_on','empty_output_stream',...args])}
  catch(error){throw Error('Narration failed in FFmpeg. '+(error.stderr?.trim()||error.message))}
}

// Test a decoded audio frame at the clip's start before launching browsers.
// An empty input must fail here, before the muxer's end padding is applied.
export function checkRecording(track){
  return ffmpeg(process.env.FFMPEG||'ffmpeg',[...recording(track),'-map','0:a:0','-frames:a','1','-f','null','-']);
}

// Both assets are siblings of the temporary encode. writeMovie owns cleanup
// and publishes only the successful final file in a single rename.
export async function muxNarration(bin,file,track,frames,fps){
  const {start,end,captions,lang}=track;
  const output=join(dirname(file),'narrated.mp4'),input=[],subs=[];
  const code=lang.split('-')[0].toLowerCase();
  const tag=({en:'eng',ko:'kor'})[code]??(code.length===3?code:'und');
  if(captions.length){
    const srt=join(dirname(file),'captions.srt');
    await writeFile(srt,captions.map(({start,end,text},i)=>
      (i+1)+'\n'+timestamp(start)+' --> '+timestamp(end)+'\n'+text+'\n\n').join(''));
    input.push('-f','srt','-i',srt);
    subs.push('-map','2:s:0','-c:s','mov_text','-metadata:s:s:0','language='+tag,
      '-metadata:s:s:0','handler_name=Captions ('+lang+')','-disposition:s:0','0');
  }
  // Never leak the next line into a partially filled final video frame.
  const samples=Math.round(frames*48000/fps);
  const filter='atrim=duration='+(end-start)+'ms,asetpts=PTS-STARTPTS,aresample=48000,'+
    'apad=whole_len='+samples+',atrim=end_sample='+samples;
  await ffmpeg(bin,['-i',file,...recording(track),...input,'-map','0:v:0','-map','1:a:0',...subs,
    '-c:v','copy','-af',filter,'-c:a','aac','-b:a','160k','-metadata:s:a:0','language='+tag,
    '-metadata:s:a:0','handler_name=Narration ('+lang+')','-movflags','+faststart',output]);
  return output;
}
