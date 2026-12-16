(() => {

  // Retain only a recent position in this tab. Never start media without a user action.
  function checkpoint(media, id) {
    const key = 'lc-resume-1:' + id;
    let savedAt = 0;
    const forget = () => { try { sessionStorage.removeItem(key); } catch (_) {} };
    function save() {
      if (media.ended || media.currentTime < 1) return forget();
      if (media.seeking || media.paused || !Number.isFinite(media.duration)) return;
      const now = Date.now();
      if (now - savedAt < 3000) return;
      try { sessionStorage.setItem(key, JSON.stringify([now, media.currentTime])); } catch (_) {}
      savedAt = now;
    }
    media.addEventListener('timeupdate', save);
    media.addEventListener('ended', forget);
    return { forget, restore() {
      let entry;
      try { entry = JSON.parse(sessionStorage.getItem(key)); } catch (_) {}
      forget();
      if (!Array.isArray(entry)) return;
      const [when, time] = entry;
      if (!Number.isFinite(when) || Date.now() < when || Date.now() - when > 900000 ||
          !Number.isFinite(time) || time < 1 || media.currentTime > 0.25) return;
      function seek() {
        if (media.currentTime <= 0.25 && time < media.duration - 1) {
          try { media.currentTime = time; } catch (_) {}
        }
      }
      if (media.readyState >= 1) seek();
      else media.addEventListener('loadedmetadata', seek, {once:true});
    }};
  }
 const words={zh:['播放','暫停','快退 10 秒','快進 10 秒','音量','播放進度','影片暫時無法播放，請重試。'],en:['Play','Pause','Back 10 seconds','Forward 10 seconds','Volume','Playback position','Unable to play. Please try again.'],ja:['再生','一時停止','10秒戻る','10秒進む','音量','再生位置','再生できません。もう一度お試しください。'],ko:['재생','일시 정지','10초 뒤로','10초 앞으로','음량','재생 위치','재생할 수 없습니다. 다시 시도해 주세요.'],es:['Reproducir','Pausar','Retroceder 10 segundos','Avanzar 10 segundos','Volumen','Posición de reproducción','No se puede reproducir. Inténtalo de nuevo.'],de:['Abspielen','Pause','10 Sekunden zurück','10 Sekunden vor','Lautstärke','Wiedergabeposition','Wiedergabe nicht möglich. Bitte erneut versuchen.'],it:['Riproduci','Pausa','Indietro di 10 secondi','Avanti di 10 secondi','Volume','Posizione di riproduzione','Riproduzione non disponibile. Riprova.']};
 const mobile=matchMedia('(pointer:coarse)').matches || /iPhone|iPad|iPod|Android/.test(navigator.userAgent) || (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const time=n=>Number.isFinite(n)?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):'0:00';
 document.querySelectorAll('.video-section').forEach(section=>{
  const v=section.querySelector('video'), start=section.querySelector('.video-play');if(!v||!start)return;
  const path = v.querySelector('source')?.getAttribute('src') || v.getAttribute('src');
  const progress = path && checkpoint(v, path);
  let firstPlay = true;
  const bar=document.createElement('div');bar.className='video-glass single-controls';
  bar.innerHTML="<div class=\"glass-player\" data-video-control=\"controls\"><div class=\"glass-timeline\"><span class=\"glass-time\" data-video-control=\"current\" dir=\"ltr\">0:00</span><label class=\"glass-seek\"><span class=\"single-accessible\">播放進度</span><input data-video-control=\"seek\" type=\"range\" min=\"0\" max=\"1000\" value=\"0\" step=\"1\" disabled></label><span class=\"glass-time\" data-video-control=\"duration\" dir=\"ltr\">5:03</span></div><div class=\"glass-transport\"><button class=\"glass-skip\" data-video-control=\"back\" type=\"button\" aria-label=\"快退 10 秒\" disabled><svg aria-hidden=\"true\" viewBox=\"0 0 32 32\"><path d=\"M16 6 2 16l14 10V6Zm14 0L16 16l14 10V6Z\"/></svg><span class=\"single-accessible\">快退 10 秒</span></button><button class=\"glass-play\" data-video-control=\"toggle\" type=\"button\"><svg data-play-icon aria-hidden=\"true\" viewBox=\"0 0 32 32\"><path d=\"M10 5 27 16 10 27Z\"/></svg><svg data-pause-icon aria-hidden=\"true\" viewBox=\"0 0 32 32\" hidden><rect x=\"7\" y=\"5\" width=\"6\" height=\"22\" rx=\"2\"/><rect x=\"19\" y=\"5\" width=\"6\" height=\"22\" rx=\"2\"/></svg><span data-play-label class=\"single-accessible\">播放</span><span data-pause-label class=\"single-accessible\" hidden>暫停</span></button><button class=\"glass-skip\" data-video-control=\"forward\" type=\"button\" aria-label=\"快進 10 秒\" disabled><svg aria-hidden=\"true\" viewBox=\"0 0 32 32\"><path d=\"m2 6 14 10L2 26V6Zm14 0 14 10-14 10V6Z\"/></svg><span class=\"single-accessible\">快進 10 秒</span></button></div><div class=\"glass-bottom\"><label class=\"glass-volume\" data-video-control=\"volume-group\"><svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M3 9h4l5-4v14l-5-4H3Z\"/></svg><span class=\"single-accessible\">音量</span><input data-video-control=\"volume\" type=\"range\" min=\"0\" max=\"1\" step=\"0.05\" value=\"1\"><svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M2 9h4l5-4v14l-5-4H2Z\"/><path d=\"M15 8q5 4 0 8M18 5q8 7 0 14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/></svg></label><span class=\"glass-device-volume\" data-video-control=\"device-volume\" hidden>請使用裝置音量鍵</span><button class=\"glass-airplay\" data-video-control=\"airplay\" type=\"button\" aria-label=\"AirPlay\" title=\"AirPlay\" hidden><svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M5 16H3V4h18v12h-2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\"/><path d=\"m12 12 7 9H5Z\" fill=\"currentColor\"/></svg></button></div></div>";
  const stage=section.querySelector('.video-stage');stage.append(bar);v.controls=false;
  const full=document.createElement('button');full.type='button';full.className='glass-airplay video-fullscreen';
  full.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  bar.querySelector('.glass-bottom').append(full);
  const fullCopy={zh:['全螢幕','離開全螢幕'],en:['Full screen','Exit full screen'],ja:['全画面表示','全画面表示を終了'],ko:['전체 화면','전체 화면 종료'],es:['Pantalla completa','Salir de pantalla completa'],de:['Vollbild','Vollbild verlassen'],it:['Schermo intero','Esci da schermo intero']};
  let hideTimer,keyboardMode=false;
  function hideControls(){if(!v.paused && !(keyboardMode&&bar.contains(document.activeElement)))stage.classList.add('video-controls-hidden');}
  function showControls(){stage.classList.remove('video-controls-hidden');clearTimeout(hideTimer);if(!v.paused)hideTimer=setTimeout(hideControls,2200);}
  stage.addEventListener('pointermove',showControls);
  stage.addEventListener('pointerdown',()=>{keyboardMode=false;showControls();});
  stage.addEventListener('pointerup',showControls);
  stage.addEventListener('pointerleave',()=>{clearTimeout(hideTimer);if(!v.paused)hideTimer=setTimeout(hideControls,250);});
  stage.addEventListener('keydown',()=>{keyboardMode=true;showControls();});
  bar.addEventListener('focusin',showControls);bar.addEventListener('focusout',showControls);
  v.addEventListener('click',showControls);
  ['play','playing','pause','ended','error'].forEach(type=>v.addEventListener(type,showControls));
  function fullLabel(){const l=document.querySelector('#language-select')?.value;const c=fullCopy[l]||fullCopy.en;full.setAttribute('aria-label',c[document.fullscreenElement===stage?1:0]);full.title=full.getAttribute('aria-label');}
  full.addEventListener('click',async()=>{showControls();try{if(document.fullscreenElement)await document.exitFullscreen();else if(stage.requestFullscreen)await stage.requestFullscreen();else if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();}catch(e){if(v.webkitEnterFullscreen)try{v.webkitEnterFullscreen();}catch(_){} }fullLabel();});
  if(!stage.requestFullscreen&&!v.webkitEnterFullscreen)full.hidden=true;
  document.addEventListener('fullscreenchange',()=>{fullLabel();showControls();});
  document.addEventListener('guide-language-change',fullLabel);fullLabel();
  const toggle=bar.querySelector('[data-video-control="toggle"]'),back=bar.querySelector('[data-video-control="back"]'),forward=bar.querySelector('[data-video-control="forward"]'),seek=bar.querySelector('[data-video-control="seek"]'),volume=bar.querySelector('[data-video-control="volume"]');
  bar.querySelector('[data-video-control="volume-group"]').hidden=mobile;
  const error=document.createElement('p');error.className='vg-error';error.setAttribute('role','status');error.hidden=true;section.append(error);
  const wordsNow=()=>words[document.querySelector('#language-select')?.value]||words.en;
  function update(){const w=wordsNow();toggle.setAttribute('aria-label',w[v.paused?0:1]);toggle.querySelector('[data-play-icon]').toggleAttribute('hidden',!v.paused);toggle.querySelector('[data-pause-icon]').toggleAttribute('hidden',v.paused);toggle.querySelector('[data-play-label]').textContent=w[0];toggle.querySelector('[data-pause-label]').textContent=w[1];toggle.querySelector('[data-play-label]').hidden=!v.paused;toggle.querySelector('[data-pause-label]').hidden=v.paused;start.hidden=!v.paused;start.setAttribute('aria-label',w[0]);back.setAttribute('aria-label',w[2]);forward.setAttribute('aria-label',w[3]);volume.setAttribute('aria-label',w[4]);seek.setAttribute('aria-label',w[5]);error.textContent=w[6];bar.querySelectorAll('.glass-skip .single-accessible').forEach((e,i)=>e.textContent=w[i?3:2]);bar.querySelector('.glass-seek .single-accessible').textContent=w[5];bar.querySelector('.glass-volume .single-accessible').textContent=w[4];const ready=Number.isFinite(v.duration)&&v.duration>0;back.disabled=forward.disabled=seek.disabled=!ready;seek.value=ready?v.currentTime/v.duration*1000:0;seek.style.setProperty('--fill',seek.value/10+'%');volume.style.setProperty('--fill',volume.value*100+'%');bar.querySelector('[data-video-control="current"]').textContent=time(v.currentTime);bar.querySelector('[data-video-control="duration"]').textContent=time(v.duration);}
  async function playPause(){if(!v.paused){v.pause();return;}if(firstPlay){ firstPlay=false; progress?.restore(); }
    error.hidden=true;try{await v.play();}catch(e){if(e.name!=='AbortError')error.hidden=false;}update();}
  toggle.addEventListener('click',playPause);start.addEventListener('click',playPause);
  back.addEventListener('click',()=>{v.currentTime=Math.max(0,v.currentTime-10)});forward.addEventListener('click',()=>{v.currentTime=Math.min(v.duration,v.currentTime+10)});
  seek.addEventListener('input',()=>{if(Number.isFinite(v.duration))v.currentTime=Number(seek.value)/1000*v.duration;});volume.addEventListener('input',()=>{v.volume=Number(volume.value);v.muted=false;update();});
  v.addEventListener('play',()=>{document.querySelectorAll('audio,video').forEach(m=>{if(m!==v)m.pause()});});
  ['play','playing','pause','ended','loadedmetadata','durationchange','timeupdate','emptied'].forEach(e=>v.addEventListener(e,update));
  v.addEventListener('error',()=>{error.hidden=false;update()});document.addEventListener('guide-language-change',update);update();
 });
})();
