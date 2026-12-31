import {readFileSync} from 'node:fs';

export function imageCompiler(){
  const images=[],known=new Map();
  function compile(url,where){
    if(!(url instanceof URL)||url.protocol!=='file:')throw Error(where+': use a local file URL for images');
    if(known.has(url.href))return known.get(url.href);
    const bytes=readFileSync(url),head=bytes.subarray(0,12).toString('hex');
    const kind=head.startsWith('89504e470d0a1a0a')?'png':head.startsWith('ffd8ff')?'jpeg':
      /^52494646.{8}57454250/.test(head)?'webp':null;
    if(!kind)throw Error(where+': expected PNG, JPEG or WebP');
    const index=images.push('data:image/'+kind+';base64,'+bytes.toString('base64'))-1;
    known.set(url.href,index);
    return index;
  }
  return {images,compile};
}

// Opt-in single-line prose with math delimited by one pair of dollar signs.
// Only equation fragments reach MathJax. Text remains ordinary SVG text.
export function inlineRuns(value,langs,math,where){
  let any=false;
  const runs=Object.fromEntries(langs.map(lang=>{
    const text=typeof value==='string'?value:value[lang];
    const parts=text.split('$');
    if(parts.length===1)return [lang,null];
    if(parts.length%2===0||text.includes('\n'))throw Error(where+': use balanced $...$ in one line of inline math');
    any=true;
    return [lang,parts.map((part,i)=>i%2?math.compile(part,false,where+' / '+lang):part)];
  }));
  return any?runs:null;
}

export function fontFiles(entries){
  if(!Array.isArray(entries))throw Error('fonts must be an array of local font faces');
  const signatures=new Set();
  return entries.map(({family,src,weight=400,license,style='normal'})=>{
    if(typeof family!=='string'||!/^[\p{L}\p{N} _-]+$/u.test(family)||!family.trim())throw Error('invalid font family');
    if(!(src instanceof URL)||src.protocol!=='file:')throw Error('use a local font URL');
    const weights=Array.isArray(weight)?weight:[weight];
    if(![1,2].includes(weights.length)||weights.some(w=>!Number.isInteger(w)||w<1||w>1000)||
       weights[0]>weights.at(-1)||!['normal','italic'].includes(style))throw Error('invalid font weight or style');
    const key=JSON.stringify([family,weights,style]);
    if(signatures.has(key))throw Error('duplicate font face '+family);
    signatures.add(key);
    const bytes=readFileSync(src);
    const type=({'774f4632':'woff2','774f4646':'woff','00010000':'ttf','4f54544f':'otf'})[bytes.subarray(0,4).toString('hex')];
    if(!type)throw Error('expected a WOFF2, WOFF, TTF or OTF font');
    if(license!=null&&typeof license!=='string')throw Error('Font license must be text');
    return {family,weight:weights.join(' '),style,...(license?{license}:{}),data:'data:font/'+type+';base64,'+bytes.toString('base64')};
  });
}
