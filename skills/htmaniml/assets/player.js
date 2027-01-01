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
  const blocked = () => panel.open || document.hidden;

  // Publish transport actions, never redraws. Keep the owning step and its
  // clock even when finishing in reverse switches the displayed stop.
  const eventTypes = new Set(['stepenter','stepcomplete','beatenter','beatcomplete',
    'replay','cancel','seek','scrub','pause','resume','progress']);
  const listeners = new Map();
  let playback, revision = 0, startedReduced = false;
  function on(type, callback) {
    if (!eventTypes.has(type)) throw new TypeError('Unknown motionDeck event: ' + type);
    if (typeof callback !== 'function') throw new TypeError('Expected an event listener');
    const group = listeners.get(type) ?? new Set();
    const listener = event => callback(event);
    listeners.set(type, group);
    group.add(listener);
    return () => { if (group.delete(listener) && !group.size) listeners.delete(type); };
  }
  function intent(action, source, silent = true) {
    const {i, j, step} = frames[index];
    return {action, source, silent, direction, sceneIndex:i, stepIndex:j, duration:step.duration};
  }
  function emit(type, info, at = progress, beatIndex = null) {
    const group = listeners.get(type);
    if (!group) return true;
    const before = revision;
    const event = Object.freeze({type, ...info, progress:at, beatIndex, rate,
      paused:paused || (!!direction && blocked())});
    const report = error => console.error('motionDeck ' + type + ' listener failed', error);
    for (const listener of [...group]) {
      if (!group.has(listener)) continue;
      try { listener(event)?.catch?.(report); } catch (error) { report(error); }
      // A listener may have navigated. Stop delivering the superseded run.
      if (revision !== before) return false;
    }
    return true;
  }
  function beatsBetween(info, from, to) {
    if (!listeners.has('beatenter') && !listeners.has('beatcomplete')) return true;
    const {sceneIndex, stepIndex, direction:d} = info;
    const beats = deck.scenes[sceneIndex].steps[stepIndex].beats;
    if (!beats?.length) return true;
    // Each authored beat owns the interval leading up to its pose. A single
    // tick can traverse several complete intervals, in either direction.
    const crosses = at => d*(at-from) > 0 && d*(to-at) >= 0;
    for (let k=d>0 ? 0 : beats.length-1; k>=0 && k<beats.length; k+=d) {
      const lo = k ? beats[k-1].at : 0, hi = beats[k].at;
      const start = d>0 ? lo : hi, end = d>0 ? hi : lo;
      if (from === to && d*(from-start) >= 0 && d*(end-from) > 0)
        return emit('beatenter', info, from, k);
      if (crosses(start) && !emit('beatenter', info, start, k)) return false;
      if (crosses(end) && !emit('beatcomplete', info, end, k)) return false;
    }
    return true;
  }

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
    go(Number(hash.get('scene')) - 1, Number(hash.get('step')) - 1, at?.trim()?Number(at):1, 'hash');
  }

  let rate=1;
  function jump(sign, source = 'timeline'){
    if(!hasMotion(index))return;
    const s=frames[index].step;
    const points=[0,...(s.beats??[]).map(b=>b.at),...(s.score?.marks??[]).map(c=>c.ms/s.duration),1].sort((a,b)=>a-b);
    if(sign<0)points.reverse();
    scrub(points.find(x=>sign*(x-progress)>1e-7)??(sign>0?1:0), source);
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
    revision++;
    cancelAnimationFrame(request);
    request = lastTime = 0;
  }
  function schedule() {
    if (!request && direction && !paused && !blocked()) request = requestAnimationFrame(tick);
  }
  function cancel(action, source) {
    halt();
    if (!direction) return true;
    const info = intent(action, source);
    direction = 0;
    return emit('cancel', info);
  }
  function finish(info, from) {
    const endpoint = direction > 0 ? 1 : 0;
    if (direction < 0) index--;
    direction = 0;
    paused = false;
    progress = 1;
    halt();
    draw();
    sync();
    if (from != null && listeners.size) {
      if (!beatsBetween(info, from, endpoint) || !emit('progress', info, endpoint)) return;
    }
    emit('stepcomplete', info, endpoint);
  }
  function tick(time) {
    request = 0;
    // On a deep link, the first rAF timestamp can predate fonts, parsing
    // and even the first paint by several seconds. Start at the callback.
    // Bound later stalls so a long frame cannot consume an entire reveal.
    if (!lastTime) lastTime = Math.max(time, performance.now());
    const elapsed = Math.max(0, Math.min(time-lastTime, 80));
    lastTime = Math.max(lastTime, time);
    const from = progress;
    progress = clamp(progress + direction * rate * elapsed / frames[index].step.duration, 1);
    if (progress === (direction > 0 ? 1 : 0)) return finish(playback, from);
    draw();
    schedule();
    if (listeners.size && from !== progress && beatsBetween(playback, from, progress))
      emit('progress', playback);
  }
  function go(sceneIndex, stepIndex = 0, at = 1, source = 'api') {
    const i = Math.floor(clamp(sceneIndex, offsets.length - 1));
    const target = offsets[i] + Math.floor(clamp(stepIndex, deck.scenes[i].steps.length - 1));
    position(target, Number.isFinite(at) && at >= 0 && at < 1 ? at : 1, 'seek', source);
  }
  function scrub(value, source = 'timeline') {
    position(index, value, 'scrub', source);
  }
  function position(target, value, action, source) {
    // Consecutive scrubs update the playhead and deep link. The controls
    // and contents list only change at a stop or a navigation change.
    const held=paused&&!direction&&syncedIndex===target&&syncedLang===lang;
    if (!cancel(action, source)) return;
    index = target;
    progress = hasMotion(index) ? clamp(value,1) : 1;
    paused = progress < 1;
    draw();
    if(held&&paused)savePosition();else sync();
    if (listeners.has(action)) emit(action, intent(action, source));
  }
  function run(sign, action, source, explicit = false) {
    paused = false;
    direction = sign;
    startedReduced = reduced.matches;
    const instant = !hasMotion(index) || (startedReduced && !explicit) || progress === (sign > 0 ? 1 : 0);
    const fresh = action === 'replay' || (action === 'next' && progress === 0);
    const silent = !fresh || instant || blocked() || source === 'hash';
    playback = intent(action, source, silent);
    if (!instant) {
      draw();
      sync();
      schedule();
    }
    if ((action === 'replay' || action === 'resume') && !emit(action, playback)) return;
    if (!emit('stepenter', playback)) return;
    if (instant) return finish(playback);
    beatsBetween(playback, progress, progress);
  }
  function move(sign, source = 'api') {
    if (direction === sign) return paused && !reduced.matches ? resume(source) : finish(intent('skip', source));
    const advance = sign > 0 && progress === 1 && direction >= 0;
    if ((advance && index === last) || (sign < 0 && index === 0)) return;
    const action = sign < 0 ? 'prev' : (advance || direction < 0) ? 'next' : 'resume';
    if (!cancel(action, source)) return;
    if (advance) {
      index++;
      progress = 0;
    }
    run(sign, action, source);
  }
  function pause(source = 'api') {
    if (!direction || paused || (!request && !blocked())) return;
    halt();
    paused = true;
    sync();
    emit('pause', intent('pause', source));
  }
  function resume(source = 'api') {
    if (!paused) return;
    halt();
    if (!direction) return run(1, 'resume', source, true);
    paused = false;
    sync();
    schedule();
    emit('resume', intent('resume', source));
  }
  function replay(source = 'api') {
    if (!hasMotion(index) || !cancel('replay', source)) return;
    progress = 0;
    run(1, 'replay', source, true);
  }
  function availability(source) {
    if (!direction || paused) return;
    if (blocked() && request) {
      halt();
      emit('pause', intent('pause', source));
    } else if (!blocked() && !request) {
      schedule();
      emit('resume', intent('resume', source));
    }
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
      button.onclick = () => { panel.close(); go(i, 0, 1, 'contents'); };
      li.append(button);
      toc.append(li);
    });
  }
  function showContents() {
    buildContents();
    panel.showModal();
    availability('contents');
    id('toc').querySelector('[aria-current]')?.scrollIntoView({block:'center'});
  }
  panel.addEventListener('click',event => {
    const b = panel.getBoundingClientRect();
    if (event.target === panel && (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom)) panel.close();
  });
  panel.addEventListener('close', () => { availability('contents'); reveal(); });
  id('contents').onclick = showContents;
  id('closePanel').onclick = () => panel.close();
  let controlSource = 'controls';
  id('prev').onclick = () => move(-1, controlSource);
  id('next').onclick = () => move(1, controlSource);
  id('pause').onclick = () => paused ? resume(controlSource) : pause(controlSource);
  id('replay').onclick = () => replay(controlSource);
  id('theme').onclick = () => setTheme(appearance.mode==='dark'?'light':'dark');
  id('deckLang').onclick = () => setLanguage(deck.languages[(deck.languages.indexOf(lang)+1) % deck.languages.length]);
  seek.oninput = () => scrub(Number(seek.value) / 1000, 'controls');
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
      if(!e.repeat)key==='t'?inspector.toggle():jump(key==='['?-1:1, 'keyboard');
      return;
    }
    if (key === 'home' || key === 'end' || Object.hasOwn(keys,key)) {
      e.preventDefault();
      if (e.repeat) return;
      if (key === 'home') go(0, 0, 1, 'keyboard');
      else if (key === 'end') go(frames[last].i, frames[last].j, 1, 'keyboard');
      else {
        controlSource = 'keyboard';
        try { id(keys[key]).click(); } finally { controlSource = 'controls'; }
      }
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
    if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy)*1.45) return move(dx < 0 ? 1 : -1, 'stage');
    if (Math.hypot(dx, dy) > 9) return;
    const bounds = viewport.getBoundingClientRect();
    const x = (e.clientX - bounds.left) / bounds.width;
    if (immersive() && x > .33 && x < .67) {
      if (player.hasAttribute('data-concealed')) reveal();
      else player.setAttribute('data-concealed','');
    } else move(e.pointerType !== 'mouse' && x < .3 ? -1 : 1, 'stage');
  });

  window.addEventListener('hashchange', restorePosition);
  document.addEventListener('visibilitychange', () => availability('visibility'));
  reduced.addEventListener?.('change', () => {
    // A queued change may arrive after an explicit replay already opted in.
    if (!reduced.matches) startedReduced = false;
    else if (direction && !startedReduced) finish(intent('skip', 'reduced'));
  });
  window.motionDeck = {
    on, go:(i,j,t)=>go(i,j,t), seek:t=>position(index,t,'seek','api'), timeline:inspector.toggle,
    nextCue:()=>jump(1,'api'), prevCue:()=>jump(-1,'api'),
    get rate(){return rate},set rate(v){if(!Number.isFinite(v)||v<=0||v>4)throw Error('Expected a rate in (0,4]');rate=v;lastTime=0;inspector.update(frames[index].step,progress,lang,hasMotion(index))},
    get theme(){return appearance.mode},setTheme,
    get terms(){return render.inspectTerms()},
    get values(){return render.inspectValues()},
    get score(){return frames[index].step.score?JSON.parse(JSON.stringify(frames[index].step.score)):null},
    next:()=>move(1), prev:()=>move(-1), setLanguage, pause:()=>pause(), resume:()=>resume(), replay:()=>replay(),
    get sceneIndex() { return frames[index].i; }, get stepIndex() { return frames[index].j; },
    get progress() { return progress; }, get lang() { return lang; },
    get paused() { return paused; }, get running() { return !!request; }
  };
  restorePosition();
  if(!paused&&new URLSearchParams(location.search).get('replay')==='1'&&!reduced.matches&&hasMotion(index))replay('hash');
  return window.motionDeck;
}
