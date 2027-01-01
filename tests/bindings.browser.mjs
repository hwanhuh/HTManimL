import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readDeck,normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {expr} from '../skills/htmaniml/scripts/lib/bindings.mjs';
import {axes} from '../skills/htmaniml/scripts/lib/primitives.mjs';
import {circle,polyline,link,numberText} from '../skills/htmaniml/scripts/lib/shapes.mjs';

const {add,mul,sub,div,sin,cos,asin}=expr;
const close=(a,b,limit=1e-7)=>assert.ok(Math.abs(a-b)<limit,a+' ≠ '+b);
async function open(t,data){
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await p.setContent(await bundle(data));
  await p.evaluate(async()=>{await window.motionDeckReady});
  return p;
}

test('direct, forward, reverse, shuffled and common 30/60 fps samples preserve the parabola and tangent',async t=>{
  const page=await open(t,await readDeck('skills/htmaniml/references/recipes/parabola.mjs'));
  const {direct,f30,f60,reverse,shuffled}=await page.evaluate(()=>{
    const get=id=>document.querySelector('[data-id="'+id+'"]');
    const xy=(id,...keys)=>keys.map(k=>+get(id).getAttribute(k));
    const frame=t=>{
      motionDeck.seek(t);
      return {t,point:xy('point','cx','cy'),line:xy('tangent','x1','y1','x2','y2'),
        values:['input','height','slope'].map(id=>Number(get(id).textContent))};
    };
    motionDeck.go(0,1);
    const direct=frame(.537);
    const f30=Array.from({length:46},(_,i)=>frame(i/45));
    const f60=Array.from({length:91},(_,i)=>frame(i/90));
    const reverse=f30.slice().reverse().map(({t})=>frame(t));
    motionDeck.go(0,0);motionDeck.go(0,1);
    const shuffled=[.537,.97,0,.03,.5,.781,.63,1,.537].map(frame);
    return {direct,f30,f60,reverse,shuffled};
  });
  assert.deepEqual(f30,f60.filter((_,i)=>i%2===0));
  assert.deepEqual(reverse,f30.slice().reverse());
  assert.deepEqual(shuffled[0],direct);
  assert.deepEqual(shuffled.at(-1),direct);
  for(const {t,point,line,values} of [...f60,...shuffled]){
    const x=2*t,y=x*x;
    close(point[0],310+300*x);close(point[1],680-90*y);
    const [x1,y1,x2,y2]=line;
    close(((y1-y2)/90)/((x2-x1)/300),2*x);
    close(y1+(y2-y1)*(point[0]-x1)/(x2-x1),point[1]);
    values.forEach((v,i)=>close(v,[x,y,2*x][i],.00500001));
  }
});

// Construct a single internal reflection in water. The independent checks
// below measure screen geometry and incidence directly from the SVG.
function refraction(){
  const chart=axes('plot',900,200,500,500,{xDomain:[20,70],yDomain:[0,50]});
  const vector=a=>[cos(a),sin(a)];
  const rim=(a,r)=>add([500,450],mul(r,vector(a)));
  const derive={
    i:mul('degrees',Math.PI/180),r:asin(div(sin('i'),4/3)),sweep:sub(mul(4,'r'),mul(2,'i')),
    angle:mul('sweep',180/Math.PI),
    entry:rim('i',-180),bounce:rim(sub('i',mul(2,'r')),180),exit:rim(sub('i',mul(4,'r')),-180),
    path:[sub('entry',[180,0]),'entry','bounce','exit',add('exit',mul(180,vector(sub(Math.PI,'sweep'))))]
  };
  const nodes=[
    link('edge','dot','head',{gap:0,sourceSide:'center',targetSide:'center'}),
    circle('head',0,0,6,{follow:'ray'}),
    circle('dot',0,0,9,{bind:{position:chart.point('degrees','angle')}}),
    polyline('ray',[],{bind:{points:'path'}}),
    numberText('value',100,100,0,{precision:2,suffix:'°',bind:{number:'angle'}})
  ];
  return normalize({title:'Refraction',ease:'linear',scenes:[{title:'Water',bare:true,derive,
    steps:[20,70].map(degrees=>({params:{degrees},nodes}))}]});
}
test('one angle drives a five-point ray, plot, number, follower and link in dependency order',async t=>{
  const page=await open(t,refraction());
  const frames=await page.evaluate(()=>{
    const get=id=>document.querySelector('[data-id="'+id+'"]');
    const center=id=>['cx','cy'].map(k=>+get(id).getAttribute(k));
    motionDeck.go(0,1);
    return [0,.311,.99,.052,.605,.294,.5,1,.311].map(t=>{
      motionDeck.seek(t);
      const {path}=motionDeck.values;
      const edge=get('edge'),end=edge.getPointAtLength(edge.getTotalLength());
      return {t,points:Array.from(get('ray').points,p=>[p.x,p.y]),head:center('head'),dot:center('dot'),
        value:parseFloat(get('value').textContent),end:[end.x,end.y],
        frozen:[motionDeck.values,path,...path].every(Object.isFrozen)};
    });
  });
  assert.deepEqual(frames[1],frames.at(-1));
  for(const {t,points,head,dot,value,end,frozen} of frames){
    assert.ok(frozen);assert.equal(points.length,5);
    const [source,entry,bounce,exit,tip]=points;
    const incidence=Math.atan2(450-entry[1],500-entry[0]);
    const degrees=incidence*180/Math.PI;
    const expected=(4*Math.asin(.75*Math.sin(incidence))-2*incidence)*180/Math.PI;
    const ray=Math.atan2(tip[1]-exit[1],exit[0]-tip[0])*180/Math.PI;
    close(source[1],entry[1]);
    for(const [x,y] of [entry,bounce,exit])close(Math.hypot(x-500,y-450),180,.0001);
    close(degrees,20+t*50,.0001);close(ray,expected,.0001);
    close((dot[0]-900)/10+20,degrees,.0001);close((700-dot[1])/10,expected,.0001);
    close(value,expected,.00501);
    for(let k=0;k<2;k++){close(head[k],tip[k],.0001);close(end[k],tip[k],.0001)}
  }
});

test('beat clocks, holds, reversal, draw trimming and binding changes are seekable across scenes',async t=>{
  const path=polyline('path',[],{bind:{points:[[100,200],[add(100,mul(20,'x','x')),200]]}});
  const dot=(x='x')=>circle('dot',300,400,9,{bind:{x:mul(100,x)}});
  const head=circle('head',0,0,10,{follow:'path'});
  const nodes=[head,dot(),path];
  const scene={title:'Clock',bare:true,steps:[
    {params:{x:0},nodes:[head,dot(),{...path,draw:0}]},
    {params:{x:4},duration:2000,nodes:[...nodes,circle('new',0,0,8,{bind:{x:mul('x',10)}})],
      beats:[{at:.5,params:{x:2},nodes,timeline:{tracks:[
        {target:'@param.x',keys:[[200,.5],[400,.5],[600,.25]]},
        {target:'path',channel:'draw',to:800}
      ]}}],timeline:{tracks:[{target:'@param.x',from:250,to:750}]}},
    {params:{x:5},nodes:[dot(mul('x',2)),head,path]},
    {params:{x:6},nodes:[circle('dot',300,400,9),head,path]}
  ]};
  const other=(x,fn)=>({bare:true,title:'Other',steps:[{params:{x},derive:{v:fn('x')},nodes:[dot('v')]}]});
  const page=await open(t,normalize({title:'Timing',ease:'linear',scenes:[scene,other(.5,asin),other(9,expr.sqrt)]}));
  const frames=await page.evaluate(()=>{
    const cx=id=>+document.querySelector('[data-id="'+id+'"]').getAttribute('cx');
    motionDeck.go(0,1);
    const samples=[.1,.15,.3,.4,.5,.625,.75,.875,1,.15].map(t=>{
      motionDeck.seek(t);return [motionDeck.values.x,cx('dot'),cx('head')];
    });
    motionDeck.seek(.9);
    const entering=cx('new');
    motionDeck.go(0,2);motionDeck.seek(.5);
    const changed=cx('dot');
    motionDeck.go(0,3);motionDeck.seek(.5);
    const released=cx('dot');
    motionDeck.go(2,0);motionDeck.seek(.5);
    const cross=cx('dot');
    motionDeck.seek(1);
    return {samples,entering,changed,released,cross,stop:cx('dot')};
  });
  for(const [i,[x,px,hx]] of frames.samples.entries()){
    close(x,[1,1,.5,1.25,2,2,3,4,4,1][i]);
    close(px,x*100);close(hx,100+20*x*x*[.25,.375,.75,1,1,1,1,1,1,.375][i]);
  }
  close(frames.entering,40);
  close(frames.changed,675);close(frames.released,700);
  close(frames.cross,50*(Math.asin(.5)+3));close(frames.stop,300);
});
