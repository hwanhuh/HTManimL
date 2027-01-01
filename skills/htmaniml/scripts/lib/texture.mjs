// Pixels are data, sampled at build time. Row zero starts at v=0.
function size(width,height){
  if(![width,height].every(n=>Number.isInteger(n)&&n>0&&n<=1024))
    throw Error('texture width and height must be integers from 1 to 1024');
}
const byte=n=>Number.isInteger(n)&&n>=0&&n<=255;
export function texture3d(width,height,sample){
  size(width,height);
  if(typeof sample!=='function')throw Error('texture3d needs a pixel sampler');
  const rgba=new Uint8Array(width*height*4);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    let p=sample((i+.5)/width,(j+.5)/height,i,j);
    if(typeof p==='string'&&/^#[0-9a-f]{6}$/i.test(p))
      p=[1,3,5].map(k=>parseInt(p.slice(k,k+2),16)).concat(255);
    if(!Array.isArray(p)||p.length!==4||![...p].every(byte)||![0,255].includes(p[3]))
      throw Error('texture3d: expected #rrggbb or four RGBA bytes with alpha 0 or 255 at '+[i,j]);
    rgba.set(p,4*(j*width+i));
  }
  return {width,height,rgba};
}

export function textureCompiler(){
  const textures=[],pool=new Map(),known=new Map();
  const white={width:1,height:1,rgba:[255,255,255,255]};
  function index(texture,fail){
    if(known.has(texture))return known.get(texture);
    const {width,height,rgba}=texture;
    size(width,height);
    if(!(Array.isArray(rgba)||rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==4*width*height)
      fail('texture needs four RGBA bytes per texel');
    for(let i=0;i<rgba.length;i++){
      if(!byte(rgba[i])||i%4===3&&rgba[i]!==0&&rgba[i]!==255)
        fail('texture needs byte values and alpha 0 or 255');
    }
    const data=Buffer.from(rgba).toString('base64'),key=width+' / '+data;
    if(!pool.has(key))pool.set(key,textures.push({width,height,data})-1);
    known.set(texture,pool.get(key));
    return pool.get(key);
  }
  function prepare(o,fail){
    if(o.texture===undefined&&o.uvClip===undefined)return;
    const {geometry,texture=white,uvClip=[0,0,1,1]}=o;
    if(!geometry?.uv)fail(o.id+' needs UV coordinates for texture or uvClip');
    if(!texture||typeof texture!=='object')fail(o.id+' needs a texture3d or RGBA texture');
    if(!Array.isArray(uvClip)||uvClip.length!==4||![...uvClip].every(x=>Number.isFinite(x)&&x>=0&&x<=1)||
        uvClip[0]>uvClip[2]||uvClip[1]>uvClip[3])
      fail(o.id+' needs uvClip:[uMin,vMin,uMax,vMax] within [0,1]');
    return {texture:index(texture,fail),uvClip};
  }
  return {textures,prepare};
}
