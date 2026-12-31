import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const tags=new Set(['svg','g','path','rect','text','line','polygon','polyline','circle','ellipse']);
const attrs=new Set('data-c data-mml-node d transform fill stroke stroke-width stroke-linecap stroke-linejoin fill-rule stroke-dasharray x y width height points x1 x2 y1 y2 cx cy r rx ry font-size font-family font-weight font-style text-anchor'.split(' '));

// Let MathJax parse the body, including nested TeX groups and scripts. A
// private textcolor wrapper gives us a labelled mstyle without enabling
// arbitrary HTML attributes or changing TeX's operator spacing. Remove the
// sentinel before serializing. Author colours inside and outside still apply.
function annotate(value){
  const ids=new Map(),seen=new Set(),printed=new Set(),names=new Set();
  // An author-defined TeX macro with this name predates the annotation
  // syntax. Leave that expression entirely in MathJax's hands.
  if(/\\(?:(?:re)?newcommand|providecommand|def|let)\s*\{?\s*\\term(?![a-zA-Z])/.test(value))
    return {ids,seen,printed,names,source:value};
  let prefix='HTManimLTerm';
  while(value.includes(prefix))prefix+='X';
  const source=value.replace(/\\\\|\\term(?![a-zA-Z])(?:\s*\{([^{}]*)\}\s*(?=\{))?/g,(token,name)=>{
    if(token==='\\\\')return token;
    if(!name||!/^[\p{L}_][\p{L}\p{N}_.-]*$/u.test(name))throw Error('expected \\term{name}{expression} with a valid name');
    if(names.has(name))throw Error('duplicate term '+name);
    names.add(name);
    const marker=prefix+ids.size;
    ids.set(marker,name);
    return '\\textcolor{'+marker+'}';
  });
  return {ids,seen,printed,names,source};
}

// Keep inert geometry only. Never pass authored markup to innerHTML.
function shape(n,terms,owner){
  if(n.kind==='#text')return n.value;
  if(!tags.has(n.kind)||n.attributes?.['data-mml-node']==='merror')throw Error('Unsupported math output '+n.kind);
  // MathJax clips stretchable braces in nested, numeric SVG viewports.
  // Keep the clipping geometry and the same restricted children as elsewhere.
  const props={};
  const name=terms.ids.get(n.attributes?.fill);
  if(name){
    if(owner)throw Error('nested term '+name+' inside '+owner);
    if(terms.seen.has(name))throw Error('term '+name+' expanded more than once');
    terms.seen.add(name);
    props['data-term-id']=owner=name;
  }
  if(owner&&((n.kind==='path'&&n.attributes?.d)||['text','rect','polygon','line','polyline','circle','ellipse'].includes(n.kind)))
    terms.printed.add(owner);
  if(n.kind==='svg'){
    const box=(n.attributes?.viewBox??'').split(/\s+/).map(Number);
    if(box.length!==4||!box.every(Number.isFinite)||box[2]<=0||box[3]<=0)
      throw Error('Invalid math viewport');
    props.viewBox=box.join(' ');
  }
  for(const [k,v] of Object.entries(n.attributes??{})){
    if(!attrs.has(k)||name&&(k==='fill'||k==='stroke')&&terms.ids.has(v))continue;
    if((k==='stroke'||k==='fill')&&!/^(?:#[a-f0-9]{3,8}|[a-z]+|rgba?\([\d, .%]+\))$/i.test(v))
      throw Error('Invalid math color');
    props[k]=v;
  }
  return [n.kind,props,(n.children??[]).map(child=>shape(child,terms,owner))];
}

export function mathCompiler(){
  const formulas=[], cache=new Map();
  function compile(value,display,where){
    const key=JSON.stringify([value,display]);
    if(cache.has(key))return cache.get(key);
    try{
      if(!value.trim())throw Error('Empty formula');
      const {typeset}=require('../vendor/mathjax.cjs');
      const terms=annotate(value);
      const svg=typeset(terms.source,display);
      const box=svg.attributes.viewBox.split(/\s+/).map(Number);
      if(box.length!==4||!box.every(Number.isFinite)||box[2]<=0||box[3]<=0)throw Error('Empty math output');
      const parts=svg.children.map(n=>shape(n,terms));
      for(const name of terms.names)if(!terms.printed.has(name))throw Error('term '+name+' has no printed marks');
      const i=formulas.push({box,parts,...(terms.names.size?{terms:[...terms.names]}:{})})-1;
      cache.set(key,i);
      return i;
    }catch(e){throw new Error(where+' / LaTeX: '+e.message)}
  }
  return {formulas,compile};
}
