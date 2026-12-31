// Live takes are deliberately separate from deterministic CLI rendering.
// The browser always owns source selection. Never request a microphone.
function installRecorder(player,dock,controls,refresh,tr){
  const devices=navigator.mediaDevices;
  if(!devices?.getDisplayMedia||!window.MediaRecorder||!devices.getSupportedConstraints?.().displaySurface)return;
  const format=['video/mp4;codecs=avc1.42002a','video/webm;codecs=vp9','video/webm;codecs=vp8']
    .find(type=>MediaRecorder.isTypeSupported(type));
  if(!format)return;
  const el=tag=>document.createElement(tag);
  const record=el('button'),info=el('div'),note=el('span'),start=el('button'),cancel=el('button'),save=el('a');
  record.className='record-take';
  info.className='record-info';
  note.setAttribute('role','status');
  info.append(note,start,cancel,save);
  dock.prepend(info);
  controls.insertBefore(record,controls.lastElementChild);
  let active,pending=false;
  function words(){
    record.textContent=tr('Record','녹화');
    record.title=tr('Record this tab','이 탭 녹화');
    start.textContent=tr('Choose tab','탭 선택');
    cancel.textContent=tr('Close','닫기');
    save.textContent=tr('Save again','다시 저장');
  }
  function message(text,choose=false,download=false){
    info.hidden=!text;
    note.textContent=text;
    start.hidden=!choose;
    save.hidden=!download;
    words();
  }
  message('');
  record.onclick=()=>{
    message(tr('Choose this tab. No audio. Press V to stop and save.',
      '현재 탭을 선택하세요. 소리 없이 녹화하며 V 키로 종료하고 저장합니다.'),true);
    start.focus();
  };
  cancel.onclick=()=>{message('');record.focus()};
  const stop=()=>{if(active?.state==='recording')active.stop()};
  document.addEventListener('keydown',event=>{
    if(!active||event.ctrlKey||event.metaKey||event.altKey)return;
    const key=event.key.toLowerCase();
    if(key==='v'||key==='escape'||key==='t'||key==='o'){
      event.preventDefault();
      if(key==='v'||key==='escape')stop();
    }
  },true);
  window.addEventListener('pagehide',stop);
  start.onclick=async()=>{
    if(pending||active)return;
    pending=true;
    let stream,handle;
    const release=()=>{
      stream?.getTracks().forEach(track=>track.stop());
      if(handle)devices.setCaptureHandleConfig({});
      pending=false;active=null;
      player.removeAttribute('data-recording');
      refresh();
    };
    try{
      // A per-take nonce lets compatible browsers reject a different tab
      // even when both tabs are playing the same presentation.
      if(devices.setCaptureHandleConfig&&window===window.top&&location.origin!=='null'){
        handle=crypto.randomUUID();
        devices.setCaptureHandleConfig({handle,permittedOrigins:[location.origin]});
      }
      stream=await devices.getDisplayMedia({
        audio:false,video:{displaySurface:'browser',frameRate:{ideal:60,max:60}},
        preferCurrentTab:true,selfBrowserSurface:'include',monitorTypeSurfaces:'exclude',surfaceSwitching:'exclude'
      });
      const track=stream.getVideoTracks()[0];
      if(track.getSettings().displaySurface!=='browser'||
         (handle&&track.getCaptureHandle&&track.getCaptureHandle()?.handle!==handle)){
        release();
        message(tr('Select the presentation tab to record.','발표 중인 탭을 선택하세요.'),true);
        return;
      }
      const take=new MediaRecorder(stream,{mimeType:format,videoBitsPerSecond:16000000});
      const chunks=[];
      let failed=false;
      take.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      take.onerror=()=>{failed=true};
      take.onstop=()=>{
        release();
        if(failed||!chunks.length){
          message(tr('Recording failed. Try a shorter take.','녹화에 실패했습니다. 더 짧게 녹화해 보세요.'));
          return;
        }
        if(save.href)URL.revokeObjectURL(save.href);
        const type=format.split(';')[0];
        save.href=URL.createObjectURL(new Blob(chunks,{type}));
        save.download='HTManimL-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+type.split('/')[1];
        message(tr('Recording ready.','녹화를 마쳤습니다.'),false,true);
        save.click();
      };
      track.onended=stop;
      player.setAttribute('data-recording','');
      start.blur();refresh();
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      if(track.readyState==='ended'){release();message('');return}
      active=take;
      take.start(1000);
    }catch(err){
      release();
      message(err.name==='NotAllowedError'?'':
        tr('Tab capture unavailable. Try the render command.','탭 녹화를 사용할 수 없습니다. render 명령을 사용해 보세요.'));
    }
  };
  return words;
}
