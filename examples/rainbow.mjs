// The primary rainbow, in geometrical optics. Angles are in radians until printed.
// C. E. Mungan, Rainbows, eqs. 1–4 (one internal reflection)
// https://www.usna.edu/Users/physics/mungan/_files/documents/Scholarship/Rainbows.pdf
// Approximate red and violet indices from Colorado Mesa's lecture on rainbows
// https://org.coloradomesa.edu/~chmiddle/research/files/Rainbows.pdf (p. 32)
// Intermediate colors interpolate the indices for illustration. No intensity model.
import assert from 'node:assert/strict';

const {sin,cos,asin,acos,tan,sqrt,PI,abs,hypot}=Math;
const deg=PI/180, tau=2*PI, nWater=4/3;
const tr=(en,ko)=>({en,ko});
const range=n=>Array.from({length:n},(_,k)=>k);
const series=(n,f)=>range(n+1).map(k=>f(k/n));
const lerp=(a,b,t)=>a+(b-a)*t;
const mix=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t));
const polar=([x,y],r,a)=>[x+r*cos(a),y+r*sin(a)];
const arc=(p,r,a,b,n=24)=>series(n,t=>polar(p,r,lerp(a,b,t)));
const fixed=a=>(a/deg).toFixed(1)+'°';
const refract=(i,n)=>asin(sin(i)/n);
const alpha=(i,n)=>4*refract(i,n)-2*i;
function peak(n){
  const i=acos(sqrt((n*n-1)/3));
  return {i,n,r:refract(i,n),a:alpha(i,n)};
}
const mean=peak(nWater),red=peak(1.331),violet=peak(1.344),sample=38*deg;
assert.deepEqual([sample,mean.i,mean.r,mean.a,red.a,violet.a].map(fixed),
  ['38.0°','59.4°','40.2°','42.0°','42.4°','40.5°']);
for(const {n,a} of [mean,red,violet]){
  const sweep=series(9000,q=>alpha(q*PI/2,n));
  assert(abs(Math.max(...sweep)-a)<2e-8);
}

// In a cross-section the inward normal at entry points at i, measured
// clockwise from the horizontal. Each water chord spans pi − 2r at the center.
function ray(i,n,{center,R,left,reach}){
  const r=refract(i,n),a=4*r-2*i;
  const entry=polar(center,R,PI+i);
  const back=polar(center,R,i-2*r);
  const exit=polar(center,R,PI+i-4*r);
  const eye=polar(exit,reach,PI-a);
  return {i,r,a,entry,back,exit,eye,points:[[left,entry[1]],entry,back,exit,eye]};
}
// Independently check the ray against the surface normals at all three hits.
for(const n of [red.n,nWater,violet.n])for(const j of range(90)){
  const {points:p}=ray(j*deg,n,{center:[0,0],R:1,left:-2,reach:1});
  const tangent=(k,l)=>{const [x,y]=p[k],[u,v]=p[l];return (x*v-y*u)/hypot(u-x,v-y)};
  assert(abs(tangent(1,0)+n*tangent(1,2))<1e-10);
  assert(abs(tangent(2,1)+tangent(2,3))<1e-10);
  assert(abs(n*tangent(3,2)+tangent(3,4))<1e-10);
}

export default function({circle,rect,line,polyline,path,math,tex,text,numberText,expr,group,frame2d,
                         view3d,rod3d,sphere3d,mesh3d,project3d}){
  const ink='$ink',quiet='$muted',bg='$bg',blue='$accent',gold='$accent2';
  const appearance={
    '$bg':['#f8faf9','#081323'],'$ink':['#132c42','#f4f7fe'],
    '$muted':['#415e74','#a9bfd5'],'$line':['#bbcfda','#30465d'],
    '$accent':['#006799','#6cdcff'],'$accent2':['#be570b','#ffca68']
  };
  // Each paint keeps its identity when the viewer switches themes.
  function pair(day,night){appearance[day]=[day,night];return day}
  const coral=pair('#c43135','#ff8379'),iris=pair('#7338b9','#be95ff');
  const green=pair('#00765e','#50dbb3'),sun=pair('#e18c13','#ffdb81');
  const ice=pair('#55a1c9','#7bdaff'),water=pair('#68b9e9','#2c9bdb');
  const shine=pair('#ffffff','#edfcff');
  const rgb=c=>[1,3,5].map(k=>parseInt(c.slice(k,k+2),16));
  const blend=(a,b,t)=>'#'+mix(rgb(a),rgb(b),t).map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
  const palette=['#ff4947','#ff8726','#ffcc27','#88e149','#14d99e','#1bcfee','#3886ff','#7267fa','#b159f5'];
  const spectrum=t=>{
    const u=t*(palette.length-1),k=Math.min(Math.floor(u),palette.length-2);
    return blend(palette[k],palette[k+1],u-k);
  };
  const band=t=>peak(lerp(red.n,violet.n,t));
  const mid={align:'middle'},end={align:'end'};
  const T=(id,x,y,v,size=30,fill=ink,o={})=>text(id,x,y,v,{size,fill,weight:560,tracking:-.45,...o});
  const M=(id,x,y,v,size=36,fill=ink,o={})=>math(id,x,y,v,{size,fill,...o});
  const L=(id,a,b,stroke,w=2,o={})=>line(id,...a,...b,{stroke,strokeWidth:w,...o});
  const P=(id,ps,stroke,w=2,o={})=>polyline(id,ps,{stroke,strokeWidth:w,...o});
  const C=(id,p,r,fill,o={})=>circle(id,...p,r,{fill,...o});
  const O=(id,p,r,stroke,w=2,o={})=>C(id,p,r,'none',{stroke,strokeWidth:w,...o});
  const dot=(id,p,r,c,o={})=>C(id,p,r,c,{stroke:bg,strokeWidth:2.6,...o});
  const route=ps=>'M'+ps.map(p=>p.map(x=>+x.toFixed(1)).join(' ')).join('L');
  const chapter=(id,title,steps)=>({id,bare:true,title,steps});
  const step=(nodes,duration=1500,extra={})=>({nodes,duration,...extra});
  const title=(v,o={})=>T('question',875,161,v,58,ink,{weight:790,tracking:-2,maxWidth:656,...o});
  const body=(v,y=260,o={})=>T('detail',878,y,v,32,quiet,{maxWidth:625,lineHeight:46,...o});
  const note=(v,o={})=>T('note',800,827,v,32,ink,{...mid,maxWidth:1460,weight:610,...o});
  function spark(id,p,size=1,c=shine,o={}){
    const ring=range(4).map(i=>C(id+'-bloom'+i,p,size*(36-8*i),c,{opacity:[.05,.09,.16,.27][i],...o}));
    const star=range(8).map(k=>polar(p,size*(k%2?2.8:k%4?16:23),k*PI/4));
    return [ring,P(id+'-star',[...star,star[0]],c,.5,{fill:c,...o}),C(id,p,size*4,shine,o)];
  }
  const glint=(id,a,b,f,c,o={})=>{
    const tip=mix(a,b,f),theta=Math.atan2(b[1]-a[1],b[0]-a[0]);
    return P(id,[polar(tip,17,theta+PI-.52),tip,polar(tip,17,theta+PI+.52)],c,4.5,o);
  };

  // A view along the antisolar axis, projected onto a plane normal to it.
  // The lake and the mountains are original, repeatable vector drawings.
  const skyCenter=[1085,645],focal=468/tan(red.a);
  const radius=t=>focal*tan(band(t).a);
  const target=polar(skyCenter,radius(.15),-2.06);
  const skyTop=pair('#abdaf5','#0a1b36'),skyBase=pair('#fff0d2','#628eac');
  const shore=pair('#183f57','#07182b'),far=pair('#98b5c5','#385675');
  const hill=pair('#6c98b5','#214466'),ridge=pair('#3e7390','#112f4a');
  const lake=pair('#78adbf','#183755'),haze=pair('#fff3ce','#ffcd91');
  const coverInk=pair('#0a293d','#f6f9ff'),coverSmall=pair('#244a60','#bfdbf1');
  function scenery(){
    let seed=6739;
    const rand=()=>((seed=seed*16807%2147483647)-1)/2147483646;
    const noise=(x,s)=>sin(.018*x+s)*6+sin(.041*x+2*s)*3+sin(.1*x+3*s)*1.2;
    const waterline=702;
    const sky=[
      rect('sky-base',0,0,1600,900,{fill:skyTop}),
      // Each veil has the same hue. Their accumulated opacity gives the sky its depth.
      range(54).map(k=>rect('sky-haze'+k,0,12*k,1600,900-12*k,
        {fill:skyBase,opacity:.004+.052*(k/53)**1.5})),
      range(14).map(k=>rect('sky-dawn'+k,0,482+14*k,1600,400-14*k,
        {fill:haze,opacity:.024})),
      range(5).map(j=>{
        const strokes=range(26).map(()=>{
          const x=rand()*1530,y=476+rand()*137,w=15+rand()*135;
          return 'M'+x.toFixed(1)+' '+y.toFixed(1)+'l'+w.toFixed(1)+' -1.3';
        }).join('');
        return path('sky-cloud'+j,strokes,{stroke:shine,opacity:.055,strokeWidth:1+j*.85});
      })
    ];
    function mountain(k,knots,color,fuzz){
      const points=range(401).map(j=>{
        const x=4*j,t=x/1600*(knots.length-1),l=Math.min(knots.length-2,Math.floor(t));
        return [x,lerp(knots[l],knots[l+1],t-l)+fuzz*(noise(x,2*k)+rand()*6)];
      });
      return path('land-range'+k,route([...points,[1600,waterline],[0,waterline]])+'Z',{fill:color});
    }
    const mountains=[
      mountain(1,[490,543,579,547,587,525,558,599,573,609,629,605,588,546,504,550,463],far,1.45),
      mountain(2,[555,590,567,615,640,610,630,645,613,653,666,653,620,610,566,536,572],hill,1),
      mountain(3,[612,593,635,653,634,657,646,676,663,677,694,675,666,651,625,632,610],ridge,.65),
      rect('land-water',0,waterline,1600,198,{fill:lake}),
      range(16).map(k=>rect('land-reflection'+k,0,waterline,1600,196-12*k,{fill:skyBase,opacity:.059})),
      range(7).map(k=>{
        const marks=range(57).map(()=>{
          const x=rand()*1596,y=waterline+rand()*190+2;
          return 'M'+x.toFixed(1)+' '+y.toFixed(1)+'h'+(6+rand()*Math.min(x,90)).toFixed(1);
        }).join('');
        return path('land-ripple'+k,marks,{stroke:k%3===0?ridge:shine,strokeWidth:.8+k*.21,opacity:.12+k*.015});
      })
    ];
    const coastPath=ps=>route(ps.map(([x,y])=>[Math.max(0,Math.min(1600,x)),Math.min(y,900)]));
    function pine(x,y,h){
      const p=[[x,y-h]];
      for(const s of [1,-1]){
        const b=[];
        for(let k=1;k<9;k++){
          const v=k/10,w=h*(.02+.125*v)*(.7+rand()*.56);
          b.push([x+s*w,y-h*(1-v-.10)],[x+s*w*.36,y-h*(1-v-.055)]);
        }
        b.push([x+s*h*.018,y-h*.86*.13],[x+s*h*.018,y]);
        p.push(...(s===1?b:b.reverse()));
      }
      return coastPath(p)+'Z';
    }
    function bank(k,x,y,w,h,count,side,color){
      const at=u=>[x+side*w*u,y-h*(1-u)**1.5+noise(w*u,k)*.55];
      const coast=series(100,at),trees=range(count).map(()=>{
        const t=.94*rand(),[a,b]=at(t);
        return pine(a,b+5,h*(.12+rand()*.8)*(1.2-t)+7);
      }).join('');
      return [path('land-bank'+k,coastPath([...coast,[x+w*side,y+6],[x,y+6]])+'Z',{fill:color}),
        path('land-wood'+k,trees,{fill:color})];
    }
    const birds=[[809,466,11],[837,453,7],[829,479,5],[792,486,5],[871,457,5]].map(([x,y,r])=>
      'M'+(x-r)+' '+(y-r*.36)+'q'+r*.78+' 0 '+r+' '+r*.46+'q'+r*.48+' '+(-r*.7)+' '+r+' '+(-r*.62)).join('');
    return [sky,mountains,bank(0,0,735,695,72,71,1,ridge),bank(1,1600,761,373,93,44,-1,ridge),
      bank(2,0,811,508,86,64,1,shore),bank(3,1600,899,315,83,53,-1,shore),
      path('land-fore',route([[0,792],[248,805],[392,829],[470,865],[632,900],[0,900]])+'Z',{fill:shore}),
      path('land-birds',birds,{stroke:shore,strokeWidth:2.6,opacity:.86})];
  }
  const [sky,...terrain]=scenery();
  // Use the same radial coordinate in the landscape and the last 3D view.
  // The ground hides the lower part of the circle. Keep the optical radius
  // exact throughout the final camera move and clip the sky at the frame.
  function bow([cx, cy], focalLength) {
    const center = [cx - 800, cy - 450];
    const radiusAt = t => focalLength * tan(band(t).a);
    const middle = radiusAt(.5);
    const width = (radiusAt(0) - radiusAt(1)) / 22 + 1.4;
    return frame2d('bow-window', [
      C('sky-inner', center, radiusAt(.7), shine, {opacity: .108}),
      range(21).map(k => O('bow-glow' + k, center, middle, k % 2 ? shine : haze,
        144 - 5.35 * k, {opacity: .002 + .027 * (k / 20) ** 2})),
      series(22, t => O('bow-' + Math.round(t * 22), center, radiusAt(t), spectrum(t),
        width, {opacity: .84 - .20 * Math.abs(2 * t - 1) ** 6})),
      O('bow-warm', center, radiusAt(0), spectrum(0), 12, {opacity: .16}),
      O('bow-cool', center, radiusAt(1), spectrum(1), 14, {opacity: .15})
    ], {x: 800, y: 450, clip: [1600, 900]});
  }
  const landscape=[sky,bow(skyCenter,focal),terrain];
  const label=tr('THE PRIMARY RAINBOW','1차 무지개');
  const coverTitle=tr('Why 42°?','왜 42°일까?');
  const cover=[
    T('sky-title',79,260,coverTitle,118,coverInk,{weight:800,tracking:-5,maxWidth:555}),
    T('sky-label',86,136,label,24,coverSmall,{weight:760,tracking:3.2}),
    T('sky-copy',86,413,tr('What sets the size\nof a rainbow?','무지개의 크기는\n무엇이 결정할까요?'),
      43,coverSmall,{lineHeight:58,maxWidth:492,weight:590,tracking:-1.2})
  ];
  const radiusLine=(draw=1)=>[
    P('sky-radius',[skyCenter,target],coverInk,2.5,{dash:'6 9',draw}),
    O('sky-reticle',skyCenter,14,coverInk,2.8),
    [0,PI/2].map((a,k)=>L('sky-cross'+k,polar(skyCenter,23,a),polar(skyCenter,-23,a),coverInk,2.3)),
    T('sky-center',skyCenter[0]+10,skyCenter[1]-103,tr('Opposite the Sun','태양의 정반대쪽'),25,coverInk,{weight:700}),
    T('sky-radius-label',1030,416,'42°',57,coverInk,{weight:760,delay:.49}),
    drop({center:target,R:16}).flat().map(n=>({...n,delay:.57})),spark('sky-selection',target,.71,shine,{delay:.57})
  ];
  const opening=chapter('sky',coverTitle,[
    {nodes:[landscape,cover,P('sky-radius',[skyCenter,target],coverInk,2.5,{dash:'6 9',draw:0})]},
    step([landscape,
      T('sky-label',86,136,label,24,coverSmall,{weight:760,tracking:3.2}),
      T('sky-title',81,267,tr('Face away\nfrom the Sun.','태양을 등지고\n서 보세요.'),69,coverInk,
        {weight:780,tracking:-2.6,lineHeight:80,maxWidth:535}),
      T('sky-copy',86,424,tr('The arc lies about 42° from\nthe point opposite the Sun.','태양의 정반대 지점에서 약 42°\n떨어진 곳에 무지개가 보입니다.'),32,coverSmall,
        {lineHeight:47,maxWidth:517}),radiusLine()],2120,{timeline:{tracks:[
          {target:['sky-reticle','sky-cross0','sky-cross1','sky-center'],to:470,label:'Opposite the Sun'},
          {target:'sky-radius',channel:'draw',from:280,to:1000,label:'Trace the radius'},
          {target:'sky-radius-label',from:1230,to:1680,label:'Read the angle'},
          {target:'sky-copy',from:1380,to:1940,label:'Locate the arc'}
        ]},expect:[{target:'sky-radius-label',equals:42,afterDraw:'sky-radius'}]})
  ]);

  // Layers of translucent water, a thin Fresnel rim and off-axis highlights.
  // All highlights scale with the same drop as we go in and out of the sky.
  function drop({center:c,R}){
    const pt=(dx,dy)=>[c[0]+R*dx,c[1]+R*dy];
    const crescent=(id,r,from,to,w,fill,opacity)=>
      P('drop-'+id,arc(c,R*r,from*deg,to*deg,24),fill,w*R,{opacity});
    return [
      C('drop-body',c,R,water,{opacity:.097}),
      range(11).map(k=>O('drop-tint'+k,c,R*(.745+.021*k),water,R*(.51-.042*k),{opacity:.032})),
      range(7).map(k=>C('drop-pool'+k,pt(.016*k,.061*k),R*(.93-.068*k),water,{opacity:.023})),
      crescent('wet',.977,192,325,.025,shine,.47),
      crescent('cool',.94,3,132,.081,water,.27),
      crescent('right',.97,-20,81,.014,shine,.55),
      crescent('left',.94,105,175,.025,ice,.48),
      crescent('low',.886,35,75,.015,shine,.68),
      crescent('flare',.846,226,275,.052,shine,.46),
      crescent('bright',.857,231,252,.03,shine,.89),
      crescent('thin',.858,280,302,.014,shine,.57),
      C('drop-spot',pt(.62,.53),R*.045,shine,{opacity:.82}),
      C('drop-small',pt(.53,.642),R*.018,shine,{opacity:.66}),
      O('drop-rim',c,R,ice,3.3),O('drop-stripe',c,R*.991,shine,1.1,{opacity:.77})
    ];
  }
  const close={center:[496,394],R:270,left:60,reach:254};
  const wide={center:[498,398],R:212,left:55,reach:263};
  const s=ray(sample,nWater,close);
  const [source,E,B,X,V]=s.points;
  const normal=(id,point,o={})=>L(id,mix(close.center,point,point===B?1.33:1.45),close.center,quiet,2.2,{dash:'6 7',...o});
  const angle=(id,p,r,a,b,label,color,options={})=>[
    P(id+'-shade',[p,...arc(p,r,a,b),p],'none',0,{fill:color,opacity:.09}),
    P(id+'-arc',arc(p,r,a,b),color,3.2),
    M(id+'-letter',...polar(p,r+28,(a+b)/2),label,38,color,{...mid,...options})
  ];
  function beam(points,draw=1,c=sun){
    return [
      P('ray-halo',points,c,24,{opacity:.085,draw}),
      P('ray-glow',points,c,10,{opacity:.27,draw}),
      P('ray-path',points,c,4.6,{draw}),
      P('ray-core',points,shine,1.4,{opacity:.85,draw})
    ];
  }
  const head=(x=0,y=0)=>[C('drop-hit-bloom0',[x,y],17,sun,{opacity:.2,follow:'ray-path'}),
    C('drop-hit-bloom1',[x,y],10,sun,{opacity:.5,follow:'ray-path'}),
    C('drop-hit-bloom2',[x,y],5,shine,{follow:'ray-path'})];
  const lengths=s.points.slice(1).map(([x,y],j)=>hypot(x-s.points[j][0],y-s.points[j][1]));
  const progress=k=>lengths.slice(0,k).reduce((a,b)=>a+b,0)/lengths.reduce((a,b)=>a+b,0);
  const snell=M('snell',878,417,tex`\sin i = n\sin r`,53,ink,{maxWidth:632});
  const nLabel=M('water-index',878,513,tex`n \approx \tfrac43`,40,blue);
  const read=(id,x,y,label,v,fill)=>numberText(id,x,y,typeof v==='number'?v/deg:0,{
    inlineMath:true,prefix:'$'+label+'=$ ',suffix:'°',precision:1,size:35,weight:540,fill,
    ...(typeof v==='string'&&{bind:{number:expr.div(v,deg)}})
  });
  const refraction=[
    angle('incidence',E,76,PI,PI+s.i,'i',blue),
    angle('refraction',E,76,s.i-s.r,s.i,'r',green),
  ];
  function pathThrough(k){
    const theta=s.i-2*s.r;
    return [
      drop(close),normal('first-normal',E),k>=2&&normal('back-normal',B,{delay:.4}),
      k===3&&L('exit-normal',close.center,mix(close.center,X,1.31),quiet,2.2,{dash:'6 7'}),
      C('drop-center',close.center,5.4,quiet),
      k===0?angle('incidence',E,76,PI,PI+s.i,'i',blue):refraction,
      k>=2&&[
        angle('reflect-in',B,73,PI+theta,PI+theta+s.r,'r',green,{delay:.39}),
        angle('reflect-out',B,73,PI+theta-s.r,PI+theta,'r',green,{delay:.39})
      ],
      beam(s.points,progress(k+1)),head(),
      T('sunlight',source[0],source[1]-42,tr('Sunlight','햇빛'),23,gold,{weight:740}),
      range(k+1).map(j=>glint('direction'+j,s.points[j],s.points[j+1],j===0?.37:j===3?.66:.53,gold,{delay:j===k?.48:0})),
      range(k).map(j=>dot('joint'+j,s.points[j+1],6.5,gold)),
      k===3&&[
        L('eye-axis',V,[V[0]+338,V[1]],quiet,2,{dash:'7 7',delay:.55}),
        angle('observer',V,92,-s.a,0,'\\alpha',gold,{delay:.63})
      ]
    ];
  }
  const drawTo=(from,to)=>({target:['ray-halo','ray-glow','ray-path','ray-core'],channel:'draw',from,to,label:'Follow the ray'});
  const qRay=tr('Follow one ray','빛 한 줄기를 따라가면');
  const watch=chapter('drop',qRay,[
    step([pathThrough(0),title(qRay),
      body(tr('Sunlight hits a spherical drop.\nThe radius meets the surface\nat a right angle.','햇빛이 구형 물방울에 닿습니다.\n이 지점에서 반지름은 표면과\n수직을 이룹니다.'),303),
      T('measure',878,492,tr('Measure the incoming angle\nfrom this normal.','이 수직선인 법선을 기준으로\n입사각을 잽니다.'),31,quiet,{lineHeight:44}),
      read('i-reading',878,620,'i',sample,blue)
    ],2480,{beats:[
      {at:.61,nodes:[drop(close),beam(s.points,0),head(),title(qRay)]}
    ],timeline:{tracks:[
      drawTo(0,570),
      {target:['first-normal','incidence-arc','incidence-shade','incidence-letter'],from:410,to:760,label:'Surface normal'},
      {target:'i-reading',from:610,label:'Incidence'}
    ]},expect:[{target:'ray-path',anchor:'end',equals:E},{target:'i-reading',equals:38,after:'incidence-letter'}]}),
    step([pathThrough(1),title(tr('The first bend','첫 번째 굴절')),
      body(tr('Light slows down in water and\nbends toward the normal.','빛은 물속에서 느려지면서\n법선 쪽으로 꺾입니다.'),267),
      snell,nLabel,
      T('index-kind',1056,515,tr('for water in air','공기 중 물의 굴절률'),26,quiet),
      read('i-reading',878,650,'i',sample,blue),read('r-reading',1170,650,'r',s.r,green),
      note(tr('Snell’s law gives the angle inside the drop.','스넬의 법칙으로 물방울 안의 굴절각을 구합니다.'))
    ],1900,{timeline:{tracks:[
      {target:'measure',to:240,label:'Clear the incidence instruction'},
      {target:['snell','water-index','index-kind'],from:220,to:660,label:'Use the index of water'},
      drawTo(340,1430),
      {target:['refraction-arc','refraction-letter','refraction-shade'],from:650,to:1060,label:'Compare with the normal'},
      {target:'direction1',from:1010,to:1270,label:'Follow the chord'},
      {target:'r-reading',from:1180,to:1580,label:'Read the smaller angle'},
      {target:'note',from:1520,label:'Name the rule'}
    ]},expect:[{target:'snell',contains:'sin r'},{target:'r-reading',contains:'27.5',after:'refraction-letter'},
      {target:'ray-path',anchor:'end',equals:B}]}),
    step([pathThrough(2),title(tr('One reflection','한 번의 반사')),
      body(tr('Some light escapes through the back.\nFollow the part that reflects.','빛의 일부는 뒤쪽으로 빠져나갑니다.\n반사된 빛을 따라가 봅시다.'),267),
      snell,nLabel,read('i-reading',878,650,'i',sample,blue),read('r-reading',1170,650,'r',s.r,green),
      note(tr('At the back, the two angles on either side of the normal are equal.','뒷면에서는 법선을 기준으로 입사각과 반사각이 같습니다.'))
    ],1950,{timeline:{tracks:[
      {target:'back-normal',to:405,label:'Normal at the second contact'},
      {target:['reflect-in-arc','reflect-in-shade','reflect-in-letter'],from:260,to:670,label:'Incoming angle'},
      drawTo(530,1630),
      {target:['reflect-out-arc','reflect-out-shade','reflect-out-letter'],from:890,to:1270,label:'Reflected angle'},
      {target:'direction2',from:1170,to:1440,label:'Follow the reflected ray'},
      {target:'note',from:1480,label:'Compare both angles'}
    ]},expect:[{target:'reflect-in-letter',after:'back-normal'},{target:'reflect-out-letter',after:'reflect-in-letter'},
      {target:'note',after:'reflect-out-letter'},{target:'ray-path',anchor:'end',equals:X}]}),
    step([pathThrough(3),title(tr('Back into the air','다시 공기 속으로')),
      body(tr('The ray bends away from the normal.\nHow far is it from going straight back?','빛이 법선에서 멀어지며 꺾입니다.\n되돌아가는 방향과 몇 도 차이가 날까요?'),267),
      T('turn-rule',878,376,tr('Two bends and one reflection turn the ray by','두 번의 굴절과 한 번의 반사로 방향이 바뀐 각도'),25,quiet,{maxWidth:638}),
      M('turn',878,445,tex`180^\circ-\alpha=2(i-r)+(180^\circ-2r)`,36,ink,{maxWidth:644}),
      M('answer-rule',878,561,tex`\alpha=4r-2i`,51,gold,{delay:.44}),
      read('a-reading',878,665,'\\alpha',s.a,gold),
      note(tr('At your eye, measure from the direction opposite the Sun.','눈에 들어오는 빛의 각도는 태양의 정반대 방향에서부터 잽니다.'),{delay:.62})
    ],2280,{timeline:{tracks:[
      {target:'exit-normal',to:340,label:'Normal at the exit'},
      drawTo(225,1240),
      {target:['turn-rule','turn'],from:650,to:1210,label:'Add the three turns'},
      {target:['eye-axis','observer-arc','observer-shade','observer-letter'],from:1160,to:1620,label:'Sight line'},
      {target:'answer-rule',from:1280,to:1720,label:'Return angle'},
      {target:'a-reading',from:1660,to:2010,label:'Read the angle'},
      {target:'note',from:1810,label:'Reference direction'}
    ]},expect:[{target:'a-reading',contains:'34.0',afterDraw:'ray-path'}]})
  ]);

  // A second coordinate system, linked to the very same ray. The graph
  // samples incident angle, while equal spacings on the drop sample sin i.
  const graph=(i,a)=>[917+575*i/(PI/2),665-8.8*a/deg];
  const zoom=(i,a)=>[917+575*(i/deg-48)/22,665-54*(a/deg-36)];
  const plot=(i,n,xy=graph)=>xy(i,alpha(i,n));
  const curve=(start,stop,n=nWater,xy=graph)=>series(64,t=>plot(lerp(start,stop,t),n,xy));
  function axes(detail=false){
    const grid=detail?zoom:graph;
    const xTicks=detail?[48,54,60,66,70]:[0,15,30,45,60,75,90];
    const yTicks=detail?[36,38,40,42,44]:[0,10,20,30,40,50];
    const x=a=>grid(a*deg,0)[0],y=a=>grid(0,a*deg)[1];
    const x0=xTicks[0],y0=yTicks[0],y1=yTicks.at(-1);
    return [
      yTicks.map(a=>[
        L('guide-y'+a,[917,y(a)],[1492,y(a)],a===y0?quiet:'$line',a===y0?2.2:1.35,{dash:a===y0?'':'4 6'}),
        T('tick-y'+a,891,y(a),a+'°',23,quiet,end)]),
      xTicks.map(a=>[
        L('guide-x'+a,[x(a),665],[x(a),y(y1)],a===x0?quiet:'$line',a===x0?2.2:1.2,{dash:a===x0?'':'4 6'}),
        T('tick-x'+a,x(a),698,a+'°',23,quiet,mid)]),
      M('output-angle',918,177,'\\alpha',34,gold),
      T('output-label',962,175,tr('Return angle','되돌아오는 각도'),26,quiet),
      T('input-label',1200,754,tr('Angle of incidence  $i$','입사각  $i$'),26,quiet,{...mid,inlineMath:true})
    ];
  }
  const top=(v,o={})=>T('sweep-question',76,77,v,54,ink,{weight:790,tracking:-1.9,maxWidth:819,...o});
  const rule=[M('answer-rule',967,78,tex`\alpha=4r-2i`,36,gold),
    M('snell',1228,78,tex`\sin i = n\sin r`,36,quiet)];
  const endAngle=90*deg,windowMin=48*deg,windowMax=70*deg;
  // The sweep has one clock, the incident angle i in radians. Reconstruct the
  // two chords from Snell's law at that instant, even when seeking backwards.
  const {add,sub,mul,div}=expr;
  const offset=(p,r,a)=>add(p,mul(r,[expr.cos(a),expr.sin(a)]));
  const bend=i=>expr.asin(div(expr.sin(i),nWater));
  const returned=(i,r)=>sub(mul(4,r),mul(2,i));
  const chart=(i,a)=>[add(917,mul(575/endAngle,i)),sub(665,mul(8.8/deg,a))];
  const hits=['source','entry','back','exit','eye'];
  const optics={
    r:bend('i'),alpha:returned('i','r'),
    source:[wide.left,expr.y('entry')],
    entry:offset(wide.center,-wide.R,'i'),
    back:offset(wide.center,wide.R,sub('i',mul(2,'r'))),
    exit:offset(wide.center,-wide.R,sub('i',mul(4,'r'))),
    eye:offset('exit',wide.reach,sub(PI,'alpha')),
    point:chart('i','alpha')
  };
  const incident=i=>({params:{i},derive:optics});
  const guides=[
    L('project-i',[0,665],[0,0],blue,2.5,{dash:'5 6',bind:{x1:expr.x('point'),to:'point'}}),
    L('project-a',[917,0],[0,0],gold,2.5,{dash:'5 6',bind:{y1:expr.y('point'),to:'point'}})
  ];
  const spot=dot('plot-spot',[0,0],9,gold,{bind:{position:'point'}});
  const track=[
    P('angle-curve',[],gold,5.4,{bind:{points:series(64,t=>{
      const i=mul(t,'i');
      return chart(i,returned(i,bend(i)));
    })}}),
    guides,spot
  ];
  function movingAngle(id,p,r,a,b,label,color){
    const at=t=>offset(p,r,add(a,mul(t,sub(b,a))));
    const arc=series(24,at);
    return [
      P(id+'-shade',[],'none',0,{fill:color,opacity:.09,bind:{points:[p,...arc,p]}}),
      P(id+'-arc',[],color,3.2,{bind:{points:arc}}),
      M(id+'-letter',0,0,label,38,color,{...mid,bind:{position:offset(p,r+28,mul(.5,add(a,b)))}})
    ];
  }
  function movingGlint(j){
    const delta=sub(hits[j+1],hits[j]),tip=add(hits[j],mul(j===3?.53:.54,delta));
    const theta=expr.atan2(expr.y(delta),expr.x(delta));
    const wing=a=>offset(tip,-17,add(theta,a));
    return P('direction'+j,[],gold,4.5,{bind:{points:[wing(-.52),tip,wing(.52)]}});
  }
  const specimen=[
    beam([]).map(n=>({...n,bind:{points:hits}})),range(4).map(movingGlint),
    range(3).map(j=>dot('joint'+j,[0,0],5.8,gold,{bind:{position:hits[j+1]}})),head(),
    L('eye-axis',[0,0],[0,0],quiet,2,{dash:'7 7',bind:{from:'eye',to:add('eye',[241,0])}}),
    movingAngle('observer','eye',103,expr.neg('alpha'),0,'\\alpha',gold),
    L('first-normal',[0,0],wide.center,quiet,1.9,{dash:'6 7',
      bind:{from:offset(wide.center,-1.32*wide.R,'i')}}),
    movingAngle('incidence','entry',52,PI,add(PI,'i'),'i',blue)
  ];
  const sweepTitle=tr('What if the ray hits higher up?','빛이 더 위쪽에 닿으면 어떻게 될까요?');
  const inputNote=tr('Move the ray up the drop and follow the point on the graph.','빛이 닿는 위치를 높이면서 그래프 위의 점을 따라가 봅시다.');
  const family=range(71).map(j=>{
    const i=asin((j+.5)/71);
    const {points}=ray(i,nWater,wide);
    return P('bundle-'+j,points,sun,1.52,{opacity:.43,draw:1,delay:.31*j/70,span:.55});
  });
  // Keep both readings outside the moving projection lines.
  const summary=[
    read('i-reading',1165,175,'i','i',blue),
    read('a-reading',1340,175,'\\alpha','alpha',gold)
  ];
  const frame=[top(sweepTitle),rule,drop(wide),specimen,axes(),track,summary];
  function sweep(from,to,conclusion,duration){
    // The cubic track keeps the original ease and gives the last 18% to the note.
    const at=[.17,.41,.69,1];
    const angleAt=t=>{
      const u=Math.min(t/.82,1);
      return lerp(from,to,u*u*(3-2*u));
    };
    // Compare the live construction with the independent numeric ray above,
    // whose angles at all three surface contacts were checked against normals.
    const check=t=>ray(angleAt(t),nWater,wide);
    return step([frame,note(conclusion)],duration,{...incident(to),
      timeline:{cues:{arrive:.82*duration},tracks:[
        {target:'@param.i',to:'arrive',ease:[1/3,0,2/3,1]},
        {target:'note',from:'arrive'}
      ]},
      expect:[
        {target:'i-reading',at,equals:t=>angleAt(t)/deg,tolerance:.05},
        {target:'a-reading',at,equals:t=>check(t).a/deg,tolerance:.05},
        {target:'plot-spot',at,equals:t=>plot(angleAt(t),nWater),tolerance:.01},
        ...['angle-curve','project-i','project-a'].map(target=>({
          target,anchor:'end',at,distanceTo:'plot-spot',equals:0,tolerance:.01
        })),
        ...['entry','back','exit'].map((hit,j)=>({
          target:'joint'+j,at,equals:t=>check(t)[hit],tolerance:.01
        })),
        {target:'ray-path',anchor:'end',at,equals:t=>check(t).eye,tolerance:.01}
      ]});
  }
  const corner=plot(mean.i,nWater);
  const curveParts=[
    P('left-of-crest',curve(0,windowMin),gold,4.6),
    P('crest',curve(windowMin,windowMax),gold,5.4),
    P('right-of-crest',curve(windowMax,endAngle),gold,4.6)
  ];
  const edgeTitle=tr('Why is the edge so bright?','왜 가장자리가 밝을까요?');
  const peakLabel=[T('max-angle',corner[0],corner[1]-54,fixed(mean.a),42,gold,{...mid,weight:780}),
    dot('plot-spot',corner,9,gold)];
  const pileTitle=tr('A whole bundle leaves together','여러 빛줄기가 한 방향으로 모입니다');
  const peakStatic=[drop(wide),family,axes(),curveParts,peakLabel];
  // Use the *same* 12 incident directions for the bright strands, graph
  // markers, and the two interval widths printed underneath.
  const nearPeak=range(12).map(j=>(54+j)*deg);
  const span=Math.max(...nearPeak.map(i=>mean.a-alpha(i,nWater)))/deg;
  assert(span>.73&&span<.8);
  const closeBundle=ready=>nearPeak.map((i,k)=>{
    const q=ray(i,nWater,wide),[x,y]=plot(i,nWater);
    return [
      P('fine-ray'+k,q.points,sun,2.25,{opacity:.79,draw:ready?1:0}),
      L('to-crest'+k,[x,665],[x,ready?y:665],blue,1.8,{opacity:ready?.57:0}),
      L('to-angle'+k,[x,y],[ready?917:x,y],gold,1.55,{opacity:ready?.63:0}),
      C('in'+k,[x,665],4,blue),
      ready&&[C('out'+k,[917,y],3.9,gold),
        C('crest-sample'+k,[x,y],4.8,gold)]
    ];
  });
  // Show the input interval first. The blue dots already identify the rays
  // whose return directions the viewer can predict from the flat crest.
  const firstInput=plot(nearPeak[0],nWater)[0],lastInput=plot(nearPeak.at(-1),nWater)[0];
  const inputRange=[
    M('incoming-span',1244,598,tex`\Delta i=${Math.round((nearPeak.at(-1)-nearPeak[0])/deg)}^\circ`,33,blue,end),
    P('input-bracket',[[firstInput,651],[firstInput,637],[lastInput,637],[lastInput,651]],blue,2.5)
  ];
  const peakState=[top(edgeTitle),rule,peakStatic,specimen,summary,guides,closeBundle(false),inputRange,
    note(tr('For the 12 blue dots, how far apart will the return angles be?',
      '파란 점 12개에서 되돌아오는 빛은 각도가 얼마나 벌어질까요?'))];
  const crowd=[
    top(pileTitle),rule,peakStatic,closeBundle(true),beam(ray(mean.i,nWater,wide).points),head(),
    inputRange,
    M('outgoing-span',1244,526,tex`\Delta\alpha<0.8^\circ`,33,gold,end),
    note(tr('More rays per degree make a bright edge. The curve stops at about 42°.',
      '각도당 빛줄기가 많아 밝게 보입니다. 약 42°를 넘으면 이 경로로 오는 빛이 없습니다.'),{delay:.58})
  ];
  const sweepUp=sweep(sample,mean.i,tr('At about 59° in, the ray comes back at 42°. Can it go any higher?',
    '입사각이 약 59°일 때 빛은 42°로 돌아옵니다. 더 커질 수 있을까요?'),2700);
  const sweepDown=sweep(mean.i,88*deg,tr('The incoming angle still grows, but the return angle falls.',
    '입사각은 계속 커지지만 빛이 되돌아오는 각도는 작아집니다.'),2900);
  const strand=prefix=>nearPeak.map((_,k)=>prefix+k);
  const firstPoint=plot(sample,nWater);
  const turning=chapter('maximum',edgeTitle,[
    // First make room for the graph. Read the height from the same ray
    // before extending its guide horizontally to the 38° input.
    step([frame,note(inputNote)],2460,{...incident(sample),
      beats:[{at:.55,nodes:[top(sweepTitle),rule,drop(wide),specimen,axes(),summary,
        L('project-a',[917,firstPoint[1]],[917,firstPoint[1]],gold,2.5,{dash:'5 6'}),
        dot('plot-spot',[917,firstPoint[1]],9,gold)],timeline:{tracks:[
          {target:['answer-rule','a-reading'],to:940,label:'Keep the measured angle'},
          {target:['output-angle','output-label','plot-spot'],from:920,label:'Read the vertical axis'}
        ]}}],
      timeline:{tracks:[
        {target:['project-a','plot-spot'],to:650,label:'Locate the sample'},
        {target:['project-i','angle-curve'],from:510,to:910,label:'Mark the input'},
        {target:'note',from:710,label:'Next ray'}
      ]},expect:[{target:'plot-spot',at:.55,equals:[917,firstPoint[1]]},
        {target:'project-a',anchor:'end',at:[.66,.74,1],distanceTo:'plot-spot',equals:0}]}),
    sweepUp,sweepDown,
    // Retrace the already measured curve with the ray still live. The
    // maximum is where that moving point stops, before the other rays arrive.
    step(peakState,2910,{...incident(mean.i),beats:[{at:.5,nodes:[
      top(edgeTitle),rule,drop(wide),axes(),curveParts,specimen,summary,guides,spot,
      family.map(v=>({...v,delay:0,span:1,draw:0}))],timeline:{tracks:[
        {target:['left-of-crest','crest','right-of-crest'],to:260,label:'Keep the full curve'},
        {target:'angle-curve',from:220,to:430,label:'Retire the moving trace'},
        {target:'@param.i',from:230,to:1340,label:'Return to the crest'}
      ]}}],timeline:{tracks:[
        {target:'max-angle',to:450,label:'Mark the maximum'},
        {target:strand('in'),from:415,to:690,stagger:24,label:'Select twelve incident angles'},
        {target:['input-bracket','incoming-span'],from:765,to:1160,label:'Measure the input interval'},
        {target:'note',from:1010,label:'Predict the output spread'}
      ]},
      expect:[{target:'max-angle',at:.42,visible:false},{target:'max-angle',equals:42},
        {target:'plot-spot',at:[.5,.81,1],equals:corner},
        {target:'incoming-span',after:'in11'},
        {target:'project-i',anchor:'end',at:[.16,.27,.4],distanceTo:'plot-spot',equals:0}]}),
    step(crowd,2630,{timeline:{tracks:[
      {target:strand('fine-ray'),channel:'draw',to:950,label:'Twelve rays'},
      {target:'sweep-question',from:1820,to:2260,label:'Name the concentration'},
      {target:strand('to-crest'),from:320,to:910,stagger:26,label:'Project upward'},
      {target:strand('crest-sample'),from:820,to:1080,stagger:26,label:'At the crest'},
      {target:strand('to-angle'),from:1210,to:1770,label:'Project to the same narrow band'},
      {target:strand('out'),from:1610,to:1880,label:'Outputs'},
      {target:'outgoing-span',from:1810,to:2210,label:'Output interval'},
      {target:'note',from:2120,label:'Brightness'}
    ]},expect:[{target:'outgoing-span',at:.67,visible:false},
      ...[0,11].flatMap(k=>[
        {target:'to-crest'+k,anchor:'end',distanceTo:'crest-sample'+k,equals:0},
        {target:'to-angle'+k,anchor:'end',distanceTo:'out'+k,equals:0}]),
      {target:'outgoing-span',contains:'<0.8',after:'out11'},{target:'note',after:'outgoing-span'}]})
  ]);

  // Magnify a fixed interval of the old curve before introducing dispersion.
  // For each color, track its own stationary ray instead of splitting a
  // single incident direction into a fictitiously broad fan.
  const colorTitle=tr('Does every color turn at 42°?','어떤 색이든 42°에서 꺾일까요?');
  const zoomDraw=[axes(true),P('crest',curve(windowMin,windowMax,nWater,zoom),gold,5.4),
    dot('plot-spot',plot(mean.i,nWater,zoom),9,gold),
    nearPeak.map((i,k)=>C('crest-sample'+k,plot(i,nWater,zoom),4.8,gold))];
  const lens={center:[479,362],R:218,left:55,reach:295};
  const colors=series(16,t=>{
    const {i,n,a}=band(t),q=ray(i,n,lens);
    return {i,n,a,q,c:spectrum(t)};
  });
  const colorCurves=colors.map(({i,n,c},k)=>[
    P('spectral-halo'+k,curve(windowMin,windowMax,n,zoom),c,11,{opacity:.11}),
    P('spectral-curve'+k,curve(windowMin,windowMax,n,zoom),c,6.75,{opacity:.93}),
    C('spectral-stop'+k,plot(i,n,zoom),3.4,c)
  ]);
  const beamGlow=colors.map(({q,c},k)=>P('split-glow'+k,q.points,c,17,{opacity:.037}));
  const coloredRays=colors.map(({q,c},k)=>P('split'+k,q.points,c,2.8,{opacity:.87}));
  const redEntry=colors[0].q;
  const sunlight=L('white-in',redEntry.points[0],redEntry.entry,sun,3.5);
  const exitFlash=spark('prism-light',redEntry.exit,.89);
  const colorDrop=[drop(lens),beamGlow,coloredRays,sunlight,spark('red-light',redEntry.entry,.81),exitFlash];
  const maxima=[red,violet].map(({n,a,i},k)=>{
      const p=plot(i,n,zoom),c=k?iris:coral,d=k?1:-1;
      return [dot('color-turn'+k,p,7,c),
        L('color-pointer'+k,[p[0],p[1]+d*8],[p[0],p[1]+d*32],c,2.4),
        T(k?'violet-max':'red-max',p[0],p[1]+d*63,fixed(a),36,c,{...mid,weight:770})];
    });
  const colorPlot=[axes(true),colorCurves,maxima];
  const key=(k,x,y,v,n,c)=>[
    T('hue'+k,x,y,v,29,c,{weight:780}),
    M('index'+k,x,y+56,'n\\approx '+n,31,c)
  ];
  const redKey=key(0,584,665,tr('Red','빨강'),red.n,coral);
  const violetKey=key(1,68,665,tr('Violet','보라'),violet.n,iris);
  const spectral=k=>['split-glow','split','spectral-halo','spectral-curve','spectral-stop'].map(prefix=>prefix+k);
  const compare=chapter('dispersion',colorTitle,[
    step([top(colorTitle),rule,drop(wide),specimen,zoomDraw,
      note(tr('Water bends violet light more than red. Which curve will peak higher?',
        '물은 빨간빛보다 보랏빛을 더 많이 굴절시킵니다. 어느 쪽 곡선이 더 높을까요?'))],2010,{...incident(mean.i),
      timeline:{tracks:[
        {target:['input-bracket','incoming-span','outgoing-span','max-angle',...strand('in'),...strand('out'),
          ...strand('to-angle'),...strand('to-crest')],to:410,label:'Clear the old scale'},
        {target:['crest','plot-spot',...strand('crest-sample'),'guide-x60','tick-x60','guide-y40','tick-y40'],
          from:380,to:1570,label:'Magnify the twelve points'},
        {target:'note',from:1410,label:'Water index'}
      ]},expect:[{target:'plot-spot',equals:plot(mean.i,nWater,zoom)},
        {target:'crest-sample0',equals:plot(54*deg,nWater,zoom)},
        {target:'crest-sample11',equals:plot(65*deg,nWater,zoom)}]}),
    step([top(tr('Each color has its own edge','색마다 빛이 모이는 각도가 다릅니다')),rule,
      colorDrop,colorPlot,
      redKey,violetKey,
      note(tr('Red reaches the larger angle, so it forms the outer edge of the bow.',
        '빨간빛의 최대 각도가 더 커서 무지개의 바깥쪽이 빨갛게 보입니다.'))
    ],3090,{timeline:{tracks:[
      {target:[...strand('crest-sample'),'plot-spot','crest'],from:410,to:865,label:'Release the common index'},
      {target:['hue0','index0','hue1','index1'],to:585,label:'Compare the indices'},
      {target:drop(lens).flat(Infinity).map(n=>n.id),to:595,label:'Reframe the drop'},
      {target:specimen.flat(Infinity).map(n=>n.id),to:395,label:'Release the reference ray'},
      {target:[...spectral(0),'white-in',...exitFlash.flat(Infinity).map(n=>n.id)],
        from:480,to:990,label:'Follow red'},
      {target:['red-max','color-pointer0','color-turn0'],from:940,to:1320,label:'Locate the red maximum'},
      {target:spectral(colors.length-1),from:1250,to:1740,label:'Follow violet'},
      {target:['violet-max','color-pointer1','color-turn1'],from:1660,to:2030,label:'Locate the violet maximum'},
      {target:colors.slice(1,-1).flatMap((_,k)=>spectral(k+1)),from:1960,to:2540,label:'Intermediate indices'},
      {target:'sweep-question',from:2130,to:2640,label:'Compare the maxima'},
      {target:'note',from:2510,label:'Color order'}
    ]},expect:[{target:'red-max',equals:42.4,after:'spectral-stop0'},
      {target:'violet-max',at:.47,visible:false},{target:'violet-max',equals:40.5,after:'spectral-stop16'},
      {target:'spectral-stop16',after:'red-max'},{target:'note',after:'violet-max'}]})
  ]);

  // The cone consists of directions, not a material hoop in the sky. For a
  // cross-section x = D, its radius is D tan(alpha). Every point on a
  // generator subtends the same angle, regardless of the drop's distance.
  const D=3.6,H=D*tan(red.a),eye=[0,0,0],rim=[D,H,0],axis=[D,0,0];
  const count=64;
  function slice(){
    const positions=[],colors=[],indices=[];
    for(let j=0;j<=8;j++)for(let k=0;k<=4;k++){
      const r=D*tan(band(j/8).a),a=(k/4-.5)*tau/count;
      positions.push(D,r*cos(a),r*sin(a));
      colors.push(spectrum(j/8));
      const l=j*5+k;
      if(k&&j)indices.push(l-6,l-5,l,l-6,l,l-1);
    }
    return {positions,colors,indices};
  }
  // Thin tapered sight lines can be seen in profile and resolve to points
  // on the rim when viewed from their shared vertex.
  function sight(radius,tone,dropAt){
    const positions=[],colors=[],indices=[];
    for(const f of [0.018,1])for(let k=0;k<5;k++){
      const r=f*radius;
      positions.push(f*D,f*H+r*sin(tau*k/5),r*cos(tau*k/5));
      colors.push(tone);
      if(f===1){
        const l=(k+1)%5;
        indices.push(k,l,l+5,k,l+5,k+5);
      }
    }
    if(dropAt){
      const x=D*dropAt,y=H*dropAt,r=.042;
      positions.push(x+r,y,0,x-r,y,0,x,y+r,0,x,y-r,0,x,y,r,x,y,-r);
      colors.push('#e3f7ff','#68b7ea','#c8ebff','#77cfff','#ffffff','#8db6ef');
      for(const [a,b] of [[10,12],[12,11],[11,13],[13,10]])indices.push(a,b,14,b,a,15);
    }
    return {positions,colors,indices};
  }
  const sector=slice(),rayMeshes=range(count).map(k=>
    sight(k===0?.018:k%8?.0068:.011,k===0?'#ff9072':k%8?'#71afd9':'#a0d6fe',k%2?0:.49+.48*((k*37)%61)/61));
  const sideCam={yaw:0,pitch:0,distance:13,fov:24,target:[D/2,H/2,0]};
  const oblique={yaw:-34,pitch:14,distance:13.6,fov:30.5,target:[D*.65,0,0]};
  const facing={yaw:-90,pitch:0,distance:D,fov:97,target:axis};
  const panel=(cam,amount,showEye=true,interactive=true)=>view3d('view',530,22,1050,856,{
    label:'Sight lines around the antisolar axis',camera:cam,interactive,
    objects:[
      range(count).map(k=>{
        const rotation=[amount*360*k/count,0,0];
        return [mesh3d('rim'+k,sector,{rotation,color:'#ffffff',scale:[1,1,.004+.996*amount]}),
          mesh3d('sight'+k,rayMeshes[k],{rotation,color:'#ffffff'})];
      }),
      showEye&&sphere3d('observer',eye,.088,{color:sun}),
      showEye&&range(12).map(j=>rod3d('axis'+j,[D*(j+.15)/12,0,0],[D*(j+.75)/12,0,0],.012,{color:ice})),
      showEye&&sphere3d('opposite',axis,.052,{color:blue})
    ]
  });
  const side=panel(sideCam,0,true,false),cone=panel(oblique,1),front=panel(facing,1,false,false);
  // Compute registration rather than guessing the screen coordinates of a 3D mark.
  const eye2=project3d(side,eye),rim2=project3d(side,rim),ax2=project3d(side,axis);
  const ringCenter=project3d(front,axis);
  const fEye=(ringCenter[1]-project3d(front,rim)[1])/tan(red.a);
  assert(abs(Math.atan2(eye2[1]-rim2[1],rim2[0]-eye2[0])-red.a)<1e-10);
  const dotDrop={center:rim2,R:16};
  const leftTitle=(v,o={})=>T('cone-heading',78,252,v,67,ink,
    {weight:790,tracking:-2.3,maxWidth:501,lineHeight:79,...o});
  const leftBody=(v,o={})=>T('cone-explain',82,464,v,31,quiet,
    {maxWidth:491,lineHeight:47,...o});
  const axisTitle=tr('Where does the\nred come from?','빨간빛은 어디서\n올까요?');
  const eyeCue=[
    leftTitle(axisTitle),
    leftBody(tr('With the Sun behind you, look\n42° away from its opposite point.\nA drop there sends red light\nback to your eye.',
      '태양을 등지고 태양의 정반대쪽에서\n약 42° 떨어진 곳을 바라보세요.\n그곳의 물방울에서 빨간빛이\n눈으로 들어옵니다.'))
  ];
  const profile=[P('split0',[[651,rim2[1]],rim2,rim2,rim2,eye2],coral,4.8),
    L('white-in',[651,rim2[1]],rim2,sun,5.3),
    L('eye-axis',eye2,ax2,blue,2.4,{dash:'9 9'})
  ];
  const singleDrop=[
    eyeCue,drop(dotDrop),profile,
    glint('incoming-direction',[651,rim2[1]],rim2,.48,gold),
    glint('leaving-direction',rim2,eye2,.49,coral),
    spark('prism-light',rim2,1.05),
    P('observer-arc',arc(eye2,148,-red.a,0),coral,3.6),
    T('red-max',...polar(eye2,238,-red.a/2),fixed(red.a),40,coral,{...mid,weight:770}),
    dot('your-eye',eye2,12,sun),O('eye-ring',eye2,21,gold,2.5),
    dot('anti',ax2,7,blue),
    T('eye-caption',eye2[0],eye2[1]+59,tr('Your eye','눈'),27,ink,{...mid,weight:690}),
    T('anti-caption',ax2[0],ax2[1]+59,tr('Opposite the Sun','태양의 정반대쪽'),27,blue,{...mid,weight:680}),
    T('sun-caption',652,rim2[1]-43,tr('Sunlight','햇빛'),28,gold,{weight:720})
  ];
  const spinTitle=tr('One angle,\nmany drops','같은 각도에 놓인\n수많은 물방울');
  const spinText=[
    leftTitle(spinTitle),
    leftBody(tr('Rotate that sight line around\nthe axis opposite the Sun.\nIt sweeps out a cone.',
      '태양의 정반대 방향을 축으로\n시선을 한 바퀴 돌리면\n원뿔이 그려집니다.')),
    T('cone-tip',82,637,tr('Your eye is at the tip.','눈은 원뿔의 꼭짓점에 있습니다.'),30,gold,{weight:720,maxWidth:484})];
  const faceText=[
    leftTitle(tr('Look down\nthe axis','축을 따라\n바라보면')),
    leftBody(tr('From the tip of the cone,\nthe directions form a circle.\nRed lies on the outside.\nViolet lies on the inside.',
      '원뿔의 꼭짓점에서 보면\n이 방향들이 원을 이룹니다.\n빨강은 바깥쪽에,\n보라는 안쪽에 보입니다.'))];
  const eyeView=bow(ringCenter,fEye);
  const nearEye={...oblique,yaw:-76,pitch:4,distance:8.8,fov:48,target:[D*.7,0,0]};
  const finale=chapter('cone',tr('A cone of sight lines','시선이 이루는 원뿔'),[
    // Isolate the red ray while it is still inside the familiar drop.
    // The very same ray then shrinks to a sight line at the observer.
    step(singleDrop,2700,{beats:[{at:.27,nodes:[
      top(tr('Follow the red ray','빨간빛을 따라가 봅시다')),rule,
      drop(lens),beamGlow[0],coloredRays[0],sunlight,exitFlash,
      redKey,axes(true),colorCurves[0],maxima[0]
    ]}],timeline:{tracks:[
      {target:['hue0','index0','spectral-curve0','spectral-halo0','spectral-stop0','color-turn0','color-pointer0'],
        to:455,label:'Release the graph'},
      {target:['eye-axis','your-eye','eye-ring','anti','eye-caption','anti-caption'],from:950,to:1510,label:'Find the eye'},
      {target:['observer-arc','red-max'],from:465,to:1850,label:'Transfer the measured angle'},
      {target:'cone-explain',from:1270,label:'Read the sight line'}
    ]},expect:[{target:'red-max',equals:42.4},{target:'red-max',at:.27,equals:42.4},
      {target:'split0',at:.27,anchor:'end',equals:colors[0].q.eye},
      {target:'split0',anchor:'end',equals:eye2}]}),
    step([cone,spinText],3250,{beats:[
      {at:.23,nodes:[{...side,delay:0,span:.58},eyeCue,profile]},
      {at:.46,ease:'in',nodes:[panel({...oblique,yaw:-14,pitch:8},.18),spinText]}
    ]}),
    step([faceText,{...front,opacity:0},eyeView.flat(Infinity).map(n=>({...n,delay:0,span:.84}))],3500,{beats:[
      {at:.39,ease:'in',nodes:[panel(nearEye,1,false,false),spinText]},
      {at:.79,ease:'out',nodes:[front,faceText]},
    ]}),
    step([landscape,radiusLine(),
      T('sky-title',80,226,tr('Why 42°?','왜 42°일까?'),95,coverInk,{weight:800,tracking:-3.4,maxWidth:529}),
      T('sky-copy',85,401,tr('Light crowds into that angle.\nThe ground hides the rest\nof the circle.',
        '그 각도에 빛이 모이고,\n땅에 가려지지 않은 부분만\n무지개로 보입니다.'),34,coverSmall,
        {lineHeight:48,maxWidth:499,weight:610})],2650,{beats:[
      {at:.4,nodes:[group('dawn',sky,{delay:0}),bow([1070,491],388/tan(red.a)),group('hills',terrain,{delay:0})]},
      {at:.75,nodes:landscape}
    ],expect:[{target:'sky-radius-label',equals:42}]})
  ]);
  return {title:tr('Why 42°? The primary rainbow','무지개는 왜 42°에 생길까?'),
    lang:'en',languages:['en','ko'],appearance,scenes:[opening,watch,turning,compare,finale]};
}
