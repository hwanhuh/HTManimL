// Each pair is [light, dark]. Keep author colors as identifiers: the same
// paint can occur in SVG, a TeX group and a WebGL material in a single pose.
const roles={
  bg:['#fbfcfb','#0e1014'], ink:['#1c2933','#f0f2f5'],
  muted:['#506371','#aab4c0'], line:['#c7d3d7','#394452'],
  surface:['#edf2f2','#1c232d'], accent:['#08765e','#72d6b9'],
  accent2:['#b84d20','#ffa56e'], blue:['#2a5ec1','#8db7ff'],
  violet:['#704ac4','#bca2ff'], rose:['#bd355c','#fa89aa']
};
const hex=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
export function compileAppearance(input,theme){
  if(input==null)return;
  if(input!=='auto'&&(!input||typeof input!=='object'||Array.isArray(input)))
    throw Error('appearance must be "auto" or a map of color pairs');
  const paints={};
  for(const key of ['accent2','accent','line','surface','muted','ink','bg']){
    if(hex(theme[key]))paints[theme[key].toLowerCase()]=roles[key];
  }
  if(input!=='auto')for(const [key,value] of Object.entries(input)){
    const source=key.startsWith('$')?theme[key.slice(1)]:key;
    const pair=typeof value==='string'?roles[value]:value;
    if(!hex(source)||!Array.isArray(pair)||pair.length!==2||!pair.every(hex))
      throw Error('Invalid appearance pair for '+key);
    paints[source.toLowerCase()]=pair;
  }
  return paints;
}
