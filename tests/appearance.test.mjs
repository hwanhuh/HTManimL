import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {readDeck,normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';

const mini={title:'One',scenes:[{title:'One',steps:[{nodes:[{id:'p',type:'circle',x:50,y:50,r:10}]}]}]};
test('color pairs are opt-in and validated before bundling',()=>{
  const old=normalize(mini);
  assert.equal(old.appearance,undefined);
  assert.equal(old.fonts,undefined);
  const deck=normalize({...mini,appearance:{'$accent':'blue','#123abc':['#012345','#fedcba']}});
  assert.equal(deck.fonts[0].family,'Manrope');
  assert.match(deck.fonts[0].license,/SIL OPEN FONT LICENSE/i);
  assert.deepEqual(deck.appearance['#123abc'],['#012345','#fedcba']);
  assert.deepEqual(deck.appearance[deck.theme.accent],['#2a5ec1','#8db7ff']);
  for(const invalid of [false,'unknown',{'$who':'blue'},{'#123abc':'black'},{'#123abc':['red','green']}]){
    assert.throws(()=>normalize({...mini,appearance:invalid}),/appearance/);
  }
});
test('all shipped talks open in English, retain Korean and have directed motion',async()=>{
  function check(value,lang,source){
    if(typeof value==='string'){
      if(lang==='en')assert.doesNotMatch(value,/[가-힣]/,source+' / '+value);
      assert.doesNotMatch(value,/\[object Object\]|\\n(?!abla|eq|ot|u|ormal|ew|exists)|\bundefined\b|\bNaN\b/,source+' / '+value);
    }else if(value&&typeof value==='object'){
      if(Object.hasOwn(value,'ko'))check(value[lang],lang,source);
      else for(const item of Object.values(value))check(item,lang,source);
    }
  }
  for(const dir of ['examples','skills/htmaniml/examples'])for(const name of await readdir(dir)){
    if(!name.endsWith('.mjs'))continue;
    const d=await readDeck(dir+'/'+name);
    assert.equal(d.lang,'en',name);
    assert.deepEqual(d.languages,['en','ko'],name);
    assert.ok(d.appearance&&d.scenes.some(s=>s.steps.some(p=>p.score?.rows.length)),name);
    for(const lang of d.languages)check([d.title,d.scenes],lang,name);
  }
});
test('dolly comparison uses the actual camera for the framing measurement',async()=>{
  const d=await readDeck('skills/htmaniml/examples/dolly.mjs');
  const ratios=d.scenes[0].steps.slice(1).map(step=>{
    const {distance,fov}=step.nodes.find(n=>n.id==='studio').camera;
    const percent=140/(distance*Math.tan(fov*Math.PI/360));
    const reading=step.nodes.find(n=>n.id==='fraction');
    assert.equal(reading.value.en,`Current view · ${percent.toFixed(1)}% of frame height`);
    assert.equal(reading.value.ko,`현재 시점 · 화면 높이의 ${percent.toFixed(1)}%`);
    return percent;
  });
  assert.ok(ratios[3]<ratios[0]*.4);
  assert.ok(Math.abs(ratios[4]-ratios[0])<1e-6);
});
