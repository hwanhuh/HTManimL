// A step owns the transition into it. Scrubbing, playing and reversing
// therefore all sample the same pair of endpoints with the same clock.
function installPlayer(deck, render, appearance) {
  const id = key => document.getElementById(key);
  const player = id('deckPlayer'), viewport = id('viewport'), stage = id('stage');
  const nav = id('navigation'), panel = id('panel'), seek = id('seek');
  id('theme').hidden=!deck.appearance;
  function setTheme(next,remember=true){
    if(appearance.change(next,remember)){
      render.refreshPalette();draw();sync();
    }
  }
  appearance.follow(setTheme);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const frames = [], offsets = [];
  deck.scenes.forEach((scene, i) => {
    offsets.push(frames.length);
    scene.steps.forEach((step, j) => frames.push({step, i, j}));
  });
  const last = frames.length - 1;
  const clamp = (n, max) => Math.max(0, Math.min(max, Number(n) || 0));
  const pad = n => String(n).padStart(2,'0');
  let lang = deck.lang, index = 0, progress = 1;
  let direction = 0, paused = false, request = 0, lastTime = 0, hideTimer;
  const tr = (en, ko) => /^ko\b/i.test(lang) ? ko : en;
  const sceneName = i => localized(deck.scenes[i].title, lang);
  const immersive = () => player.hasAttribute('data-immersive');
  const nativeFull = () => document.fullscreenElement || document.webkitFullscreenElement;
  const hasMotion = i => i > 0 && frames[i].step.duration > 0;

  function fit() {
    const scale = Math.min(viewport.clientWidth / 1600, viewport.clientHeight / 900);
    if (scale > 0) {
      stage.style.width = 1600 * scale + 'px';
      stage.style.height = 900 * scale + 'px';
    }
  }
  if (window.ResizeObserver) new ResizeObserver(fit).observe(viewport);
  window.addEventListener('resize', fit);
  fit();

  function savePosition() {
    const {i, j} = frames[index];
    const url = new URL(location.href);
    url.hash = 'scene=' + (i+1) + '&step=' + (j+1);
    if (paused && progress < 1 && new URLSearchParams(location.hash.slice(1)).has('at'))
      url.hash += '&at=' + progress;
    if (lang !== deck.lang || url.searchParams.has('lang')) url.searchParams.set('lang', lang);
    if (url.href === location.href) return;
    try { history.replaceState(history.state, '', url); }
    catch {
      // Some file: implementations allow a fragment but reject query updates.
      try { history.replaceState(history.state, '', url.hash + '&lang=' + encodeURIComponent(lang)); } catch {}
    }
  }
  function restorePosition() {
    const hash = new URLSearchParams(location.hash.slice(1));
    const chosen = hash.get('lang') || new URLSearchParams(location.search).get('lang');
    lang = deck.languages.includes(chosen) ? chosen : deck.lang;
    const at=hash.get('at');
    go(Number(hash.get('scene')) - 1, Number(hash.get('step')) - 1, at?.trim()?Number(at):1);
  }

  let rate=1;
  function jump(sign){
    if(!hasMotion(index))return;
    const s=frames[index].step;
    const points=[0,...(s.beats??[]).map(b=>b.at),...(s.score?.marks??[]).map(c=>c.ms/s.duration),1].sort((a,b)=>a-b);
    if(sign<0)points.reverse();
    scrub(points.find(x=>sign*(x-progress)>1e-7)??(sign>0?1:0));
  }
  const inspector=createInspector(player,nav,{
    programs:deck.programs,values:render.inspectValues,
    jump,seek:scrub,get rate(){return rate},set rate(x){rate=x;lastTime=0},
    refresh(){fit();inspector.update(frames[index].step,progress,lang,hasMotion(index))}
  });
  function draw() {
    const step = frames[index].step;
    render(index ? frames[index - 1].step : step, step, progress, lang);
    seek.value = Math.round(1000 * progress);
    inspector.update(step,progress,lang,hasMotion(index));
  }
  function label(key, text, shortcut) {
    const el = id(key);
    el.setAttribute('aria-label', text);
    el.title = shortcut ? text + '  ·  ' + shortcut : text;
  }
  let syncedIndex,syncedLang;
  function sync() {
    syncedIndex=index;syncedLang=lang;
    const {i, j, step} = frames[index], count = deck.scenes[i].steps.length;
    const title = localized(step.title, lang) || sceneName(i);
    document.documentElement.lang = lang;
    document.title = localized(deck.title, lang);
    nav.setAttribute('aria-label', tr('Presentation controls', '발표 탐색'));
    id('contents').querySelector('span').textContent = tr('Contents','목차');
    id('panelTitle').textContent = tr('Contents','목차');
    id('hint').textContent = matchMedia('(pointer:coarse)').matches
      ? tr('Swipe to navigate','좌우로 밀어 이동') : tr('Click or use ← → to navigate','클릭 또는 ← → 키로 이동');
    const tip=id('orientationTip');
    tip.hidden=index!==0||last===0;
    if(!tip.hidden)tip.textContent=tr('Swipe to advance · Rotate for a larger view','밀어서 넘기기 · 가로로 돌려 크게 보기');
    id('current').textContent = pad(i + 1);
    id('total').textContent = '/ ' + pad(deck.scenes.length);
    const part = count > 1 ? tr('Step ', '단계 ') + (j+1) + ' / ' + count : '';
    id('status').title = part;
    id('steps').replaceChildren();
    if (count > 1 && count <= 7) {
      for (let k = 0; k < count; k++) {
        const marker = document.createElement('i');
        if (k === j) marker.className = 'active';
        id('steps').append(marker);
      }
    } else if (count > 7) {
      id('steps').textContent = (j+1) + ' / ' + count;
    }
    // A delayed title can contain the answer. Announce it at the stop.
    const summary = progress === 1 ? [tr('Slide ', '슬라이드 ') + (i+1) + ' / ' + deck.scenes.length, part, title].filter(Boolean).join('. ') : '';
    if (id('announcer').textContent !== summary) id('announcer').textContent = summary;
    id('prev').disabled = index === 0;
    id('next').disabled = index === last && progress === 1 && !direction;
    id('motion').setAttribute('aria-label', tr('Transition','애니메이션'));
    id('replay').disabled = seek.disabled = !hasMotion(index);
    id('pause').disabled = !direction && progress === 1;
    id('pause').setAttribute('aria-pressed', String(paused));
    id('full').setAttribute('aria-pressed', String(immersive()));
    label('theme',appearance.mode==='dark'?tr('Light mode','라이트 모드'):tr('Dark mode','다크 모드'),'D');
    label('contents', tr('Contents','목차'), 'O');
    label('closePanel', tr('Close contents','목차 닫기'), 'Esc');
    label('prev', tr('Previous step','이전 단계'), '←');
    label('next', tr('Next step','다음 단계'), '→ / Space');
    label('replay', tr('Replay transition','애니메이션 다시 재생'), 'R');
    label('pause', paused ? tr('Resume','계속 재생') : tr('Pause','일시 정지'), 'P');
    label('seek', tr('Scrub transition','현재 애니메이션 탐색'));
    label('full', immersive() ? tr('Exit fullscreen','전체 화면 종료') : tr('Fullscreen','전체 화면'), 'F');
    const nextLang = deck.languages[(deck.languages.indexOf(lang)+1) % deck.languages.length];
    const button = id('deckLang');
    button.hidden = deck.languages.length < 2;
    button.textContent = nextLang.split('-')[0].toUpperCase();
    button.lang = nextLang;
    label('deckLang', tr('Switch language to ','언어 변경 · ') + nextLang.toUpperCase());
    if (panel.open) buildContents();
    savePosition();
  }

  function halt() {
    cancelAnimationFrame(request);
    request = lastTime = 0;
  }
  function schedule() {
    if (!request && direction && !paused && !panel.open && !document.hidden) request = requestAnimationFrame(tick);
  }
  function finish() {
    if (direction < 0) index--;
    direction = 0;
    paused = false;
    progress = 1;
    halt();
    draw();
    sync();
  }
  function tick(time) {
    request = 0;
    // On a deep link, the first rAF timestamp can predate fonts, parsing
    // and even the first paint by several seconds. Start at the callback.
    // Bound later stalls so a long frame cannot consume an entire reveal.
    if (!lastTime) lastTime = Math.max(time, performance.now());
    const elapsed = Math.max(0, Math.min(time-lastTime, 80));
    lastTime = Math.max(lastTime, time);
    progress = clamp(progress + direction * rate * elapsed / frames[index].step.duration, 1);
    if (progress === (direction > 0 ? 1 : 0)) finish();
    else { draw(); schedule(); }
  }
  function go(sceneIndex, stepIndex = 0, at = 1) {
    const i = Math.floor(clamp(sceneIndex, offsets.length - 1));
    index = offsets[i] + Math.floor(clamp(stepIndex, deck.scenes[i].steps.length - 1));
    direction = 0;
    if (Number.isFinite(at) && at >= 0 && at < 1 && hasMotion(index)) return scrub(at);
    finish();
  }
  function scrub(value) {
    // Consecutive scrubs update the playhead and deep link. The controls
    // and contents list only change at a stop or a navigation change.
    const held=paused&&!direction&&syncedIndex===index&&syncedLang===lang;
    halt();
    direction = 0;
    progress = hasMotion(index) ? clamp(value,1) : 1;
    paused = progress < 1;
    draw();
    if(held&&paused)savePosition();else sync();
  }
  function run(sign, explicit = false) {
    halt();
    paused = false;
    direction = sign;
    if (!hasMotion(index) || (reduced.matches && !explicit) || progress === (sign > 0 ? 1 : 0)) {
      finish();
      return;
    }
    draw();
    sync();
    schedule();
  }
  function move(sign) {
    if (direction === sign && !paused) return finish();
    if (sign > 0 && progress === 1 && direction >= 0) {
      if (index === last) return;
      index++;
      progress = 0;
    } else if (sign < 0 && index === 0) return;
    run(sign);
  }
  function pause() {
    if (!direction) return;
    halt();
    paused = true;
    sync();
  }
  function resume() {
    if (paused) run(direction || 1, true);
  }
  function replay() {
    if (hasMotion(index)) { progress = 0; run(1, true); }
  }
  function setLanguage(value) {
    if (!deck.languages.includes(value) || value === lang) return;
    lang = value;
    draw();
    sync();
  }
  function buildContents() {
    const toc = id('toc');
    toc.replaceChildren();
    deck.scenes.forEach((_, i) => {
      const li = document.createElement('li'), button = document.createElement('button');
      const num = document.createElement('span');
      num.textContent = pad(i + 1);
      button.append(num, document.createTextNode(sceneName(i)));
      if (i === frames[index].i) button.setAttribute('aria-current','page');
      button.onclick = () => { panel.close(); go(i); };
      li.append(button);
      toc.append(li);
    });
  }
  function showContents() {
    halt();
    buildContents();
    panel.showModal();
    id('toc').querySelector('[aria-current]')?.scrollIntoView({block:'center'});
  }
  panel.addEventListener('click',event => {
    const b = panel.getBoundingClientRect();
    if (event.target === panel && (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom)) panel.close();
  });
  panel.addEventListener('close', () => { schedule(); reveal(); });
  id('contents').onclick = showContents;
  id('closePanel').onclick = () => panel.close();
  id('prev').onclick = () => move(-1);
  id('next').onclick = () => move(1);
  id('pause').onclick = () => paused ? resume() : pause();
  id('replay').onclick = replay;
  id('theme').onclick = () => setTheme(appearance.mode==='dark'?'light':'dark');
  id('deckLang').onclick = () => setLanguage(deck.languages[(deck.languages.indexOf(lang)+1) % deck.languages.length]);
  seek.oninput = () => scrub(Number(seek.value) / 1000);
  seek.onpointerup = () => seek.blur();

  function reveal() {
    clearTimeout(hideTimer);
    player.removeAttribute('data-concealed');
    if (!immersive()) return;
    hideTimer = setTimeout(() => {
      if (!nav.contains(document.activeElement) && !panel.open) player.setAttribute('data-concealed','');
    }, 2700);
  }
  function setFullscreen(enabled) {
    player.toggleAttribute('data-immersive', enabled);
    if (nav.contains(document.activeElement)) document.activeElement.blur();
    reveal();
    fit();
    sync();
  }
  id('full').onclick = async () => {
    const root = document.documentElement;
    try {
      if (nativeFull()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if (immersive()) setFullscreen(false);
      else if (root.requestFullscreen || root.webkitRequestFullscreen) await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      else setFullscreen(true);
    } catch { setFullscreen(!immersive()); }
  };
  for (const type of ['fullscreenchange','webkitfullscreenchange'])
    document.addEventListener(type, () => setFullscreen(!!nativeFull()));
  document.addEventListener('pointermove',e => { if (immersive() && e.pointerType === 'mouse' && e.clientY>=innerHeight-80) reveal(); });
  nav.addEventListener('focusout', reveal);
  nav.addEventListener('click', e => {
    if (e.detail) { e.target.closest('button')?.blur(); reveal(); }
  });

  const keys = {
    arrowleft:'prev', pageup:'prev', arrowright:'next', pagedown:'next', ' ':'next',
    p:'pause', r:'replay', f:'full', o:'contents', l:'deckLang', d:'theme'
  };
  document.addEventListener('keydown', e => {
    if (panel.open || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
    if (e.key === 'Tab') reveal();
    if (e.key === 'Escape' && immersive() && !nativeFull()) return setFullscreen(false);
    if (e.target.matches('input,textarea,select,[contenteditable]') || (e.key === ' ' && e.target.closest('button,a'))) return;
    const key = e.key.toLowerCase();
    if(key==='t'||key==='['||key===']'){
      e.preventDefault();
      if(!e.repeat)key==='t'?inspector.toggle():jump(key==='['?-1:1);
      return;
    }
    if (key === 'home' || key === 'end' || Object.hasOwn(keys,key)) {
      e.preventDefault();
      if (e.repeat) return;
      if (key === 'home') go(0);
      else if (key === 'end') go(frames[last].i, frames[last].j);
      else id(keys[key]).click();
    }
  });

  let start;
  viewport.addEventListener('pointerdown', e => {
    start = null;
    if (!e.isPrimary || e.button !== 0 || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.target.closest('a,button,input')) return;
    start = {id:e.pointerId,x:e.clientX,y:e.clientY};
    viewport.setPointerCapture?.(e.pointerId);
  });
  viewport.addEventListener('pointercancel', () => {start = null;});
  viewport.addEventListener('pointerup', e => {
    const origin = start;
    start = null;
    if (!origin || origin.id !== e.pointerId || panel.open || window.getSelection()?.toString()) return;
    const dx = e.clientX - origin.x, dy = e.clientY - origin.y;
    if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy)*1.45) return move(dx < 0 ? 1 : -1);
    if (Math.hypot(dx, dy) > 9) return;
    const bounds = viewport.getBoundingClientRect();
    const x = (e.clientX - bounds.left) / bounds.width;
    if (immersive() && x > .33 && x < .67) {
      if (player.hasAttribute('data-concealed')) reveal();
      else player.setAttribute('data-concealed','');
    } else move(e.pointerType !== 'mouse' && x < .3 ? -1 : 1);
  });

  window.addEventListener('hashchange', restorePosition);
  document.addEventListener('visibilitychange', () => document.hidden ? halt() : schedule());
  reduced.addEventListener?.('change', () => { if (direction && reduced.matches) finish(); });
  window.motionDeck = {
    go, seek:scrub, timeline:inspector.toggle, nextCue:()=>jump(1),prevCue:()=>jump(-1),
    get rate(){return rate},set rate(v){if(!Number.isFinite(v)||v<=0||v>4)throw Error('Expected a rate in (0,4]');rate=v;lastTime=0;inspector.update(frames[index].step,progress,lang,hasMotion(index))},
    get theme(){return appearance.mode},setTheme,
    get terms(){return render.inspectTerms()},
    get values(){return render.inspectValues()},
    get score(){return frames[index].step.score?JSON.parse(JSON.stringify(frames[index].step.score)):null},
    next:()=>move(1), prev:()=>move(-1), setLanguage, pause, resume, replay,
    get sceneIndex() { return frames[index].i; }, get stepIndex() { return frames[index].j; },
    get progress() { return progress; }, get lang() { return lang; },
    get paused() { return paused; }, get running() { return !!request; }
  };
  restorePosition();
  if(!paused&&new URLSearchParams(location.search).get('replay')==='1'&&!reduced.matches&&hasMotion(index))replay();
  return window.motionDeck;
}
