// Run with Node 22+ to regenerate the three transparent depth layers.
// A procedural bell and tentacles sampled in 3D. Orthographic camera,
// +z toward the viewer. Tangent-aligned elliptical Gaussian kernels.
// No textures, downloaded model, neural network or external packages.
import {writeFileSync} from 'node:fs';
import {deflateSync,crc32} from 'node:zlib';
import {splatField} from './cloud.mjs';
const {exp,round,sqrt,max,min,floor,ceil}=Math;
const N=1120,splats=[];
splatField((x,y,z,col,alpha,r,s,c,b)=>splats.push({x,y,z,col,alpha,r,s,c,b}));
function buf32(n){const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b}
function chunk(name,data){const d=Buffer.concat([Buffer.from(name),data]);return Buffer.concat([buf32(data.length),d,buf32(crc32(d))])}
function draw(list,filename){
  const b=new Float32Array(N*N*4);
  for(const {x,y,col,alpha,r,s,c,b:v} of list){
    const w=3.4*sqrt((r*c)**2+(s*v)**2),h=3.4*sqrt((r*v)**2+(s*c)**2);
    for(let i=max(0,floor(y-h));i<min(N,ceil(y+h));i++)for(let j=max(0,floor(x-w));j<min(N,ceil(x+w));j++){
      const dx=j-x,dy=i-y,q=((c*dx+v*dy)/r)**2+((c*dy-v*dx)/s)**2;
      if(q>11.56)continue;
      const a=alpha*exp(-.5*q),k=4*(i*N+j);
      for(let l=0;l<3;l++)b[k+l]=a*col[l]+b[k+l]*(1-a);
      b[k+3]=a+b[k+3]*(1-a);
    }
  }
  const raw=Buffer.alloc((4*N+1)*N);
  for(let i=0;i<N*N;i++){
    const a=b[4*i+3],k=4*i+floor(i/N)+1;
    if(a<.003) continue;
    for(let j=0;j<3;j++)raw[k+j]=min(255,round(b[4*i+j]/a));
    raw[k+3]=round(255*a*min(1,min(i%N,N-i%N,floor(i/N),N-floor(i/N))/40));
  }
  const header=Buffer.concat([buf32(N),buf32(N),Buffer.from([8,6,0,0,0])]);
  writeFileSync(new URL(filename,import.meta.url),Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
}
splats.sort((a,b)=>a.z-b.z);
for(let i=0;i<3;i++){
  const layer=splats.slice(floor(splats.length*i/3),floor(splats.length*(i+1)/3));
  draw(layer,'current-'+i+'.png');
  console.log('Depth slab',i,layer.length);
}
console.log('Total',splats.length);
if(process.argv.includes('--preview'))draw(splats,'preview.png');
