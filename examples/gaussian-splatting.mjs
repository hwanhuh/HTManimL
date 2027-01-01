// A forward pass through Hwan Heo's "A Comprehensive Analysis of Gaussian
// Splatting Rasterization" (2024). The small camera, scene, colors and
// point samples are worked examples. render.mjs generates the jellyfish.
import {readFileSync} from 'node:fs';
const file = name => new URL('./gaussian-splatting/'+name,import.meta.url);
const tr = (en,ko) => ({en,ko});
const seq = n => Array.from({length:n},(_,i)=>i);
const {sin,cos,PI,sqrt,exp,ceil,round,abs,hypot}=Math;
const check=(ok,why)=>{if(!ok)throw Error(why)};
const near=(x,y)=>abs(x-y)<1e-8;
const turn=Math.atan2(3,4),tau=PI*2;
const transpose=m=>m[0].map((_,j)=>m.map(row=>row[j]));
const mul=(a,b)=>a.map(r=>transpose(b).map(c=>r.reduce((s,v,i)=>s+v*c[i],0)));
const diag=a=>a.map((v,i)=>a.map((_,j)=>i===j?v:0));
const fix=x=>x.toFixed(3);

// Coordinates are camera-aligned. x points right, y down, z forward.
// The display's right-handed 3D viewport flips y and z together.
const f=40,Z=4, blur=.3, mean=[31,31],delta=[4,-3],sample=mean.map((v,i)=>v+delta[i]);
const S=[sqrt(.3032),sqrt(.037),.28], u=cos(turn),v=sin(turn),h=sqrt(.75);
const R=mul([[u,v,0],[-v,u,0],[0,0,1]],[[h,0,-.5],[0,1,0],[.5,0,h]]);
const RS=mul(R,diag(S)),sigma=mul(RS,transpose(RS));
const J=[[f/Z,0,0],[0,f/Z,0]],projected=mul(mul(J,sigma),transpose(J));
const [[a,b],[,d]]=projected.map((row,i)=>row.map((x,j)=>x+(i===j?blur:0)));
const det=a*d-b*b, Q=[[d/det,-b/det],[-b/det,a/det]];
const l1=(a+d+hypot(a-d,2*b))/2,l2=a+d-l1,axis=[sqrt(l1),sqrt(l2)];
const radius=ceil(3*axis[0]-1e-10),raw=axis.map(r=>sqrt(r*r-blur));
const distance2=p=>mul(mul([p],Q),transpose([p]))[0][0];
const g=p=>exp(-distance2(p)/2),other=[3,4],alpha=.8*g(delta);
check(near(l1,25)&&near(l2,4)&&near(distance2(delta),1)&&near(distance2(other),6.25),'Camera or conic changed');
check(near(a,17.44)&&near(b,-10.08)&&near(d,11.56)&&near(det,100),'Covariance changed');
const rgb=['#2ecacb','#ff7357','#9674f4','#0b1d38'];
const objects=[
  {id:'A',z:4,o:alpha,xy:mean,r:radius},
  {id:'B',z:6,o:.6,xy:sample,r:3},
  {id:'C',z:8,o:.4,xy:sample,r:3}
];
// A square in pixel coordinates bounds the truncated support. The example
// uses half-open tile intervals and row-major indexing, starting at zero.
const candidates=({xy:[x,y],r})=>seq(16).filter(k=>{
  const X=k%4*16,Y=Math.floor(k/4)*16;
  return x+r>X&&x-r<X+16&&y+r>Y&&y-r<Y+16;
});
const target=Math.floor(sample[0]/16)+4*Math.floor(sample[1]/16);
const entries=[0,2,1].flatMap(i=>candidates(objects[i]).map(tile=>({tile,i,...objects[i],uid:objects[i].id+tile})));
const sorted=[...entries].sort((a,b)=>a.tile-b.tile||a.z-b.z);
const visible=sorted.filter(e=>e.tile===target);
check(entries.map(e=>e.tile).join()==='5,6,9,10,6,6'&&visible.map(x=>x.id).join('')==='ABC','Tile ranges changed');
function blend(order){
  let t=1;
  const shares=order.map(e=>{const w=t*e.o;t*=1-e.o;return w});
  shares.push(t);
  const colors=[...order.map(e=>rgb[e.i]),rgb[3]];
  const hex='#'+seq(3).map(j=>round(shares.reduce((s,w,i)=>s+w*parseInt(colors[i].slice(1+j*2,3+j*2),16),0)).toString(16).padStart(2,'0')).join('');
  check(near(shares.reduce((s,w)=>s+w,0),1),'Energy budget');
  return {shares,hex};
}
const result=blend(visible),reverse=blend([...visible].reverse());

export default function({text,numberText,math,tex,line,polyline,circle,rect,image,expr,
  view3d,surface3d,sphere3d,project3d,rod3d}){
  const ink='$ink',muted='$muted',guide='$line',paper='$bg',surface='$surface',blue='$accent',coral='$accent2';
  const violet='#7252bd',sea='#35b7c9',sky='#84dded',hot='#ff795d',rail='#819db3';
  const appearance={
    '$bg':['#f7f9fb','#091726'],'$ink':['#102d47','#edf7ff'],'$muted':['#486277','#aac1d5'],
    '$line':['#c9d9e4','#304961'],'$surface':['#e7f0f6','#142b40'],
    '$accent':['#00788e','#61dce6'],'$accent2':['#ba4828','#ff9477'],
    [violet]:['#7050b2','#b9a4ff'], [sea]:['#1999b4','#35cfe0'],[sky]:['#73d2e5','#92e5f9'],
    [hot]:['#ee6440','#ff8964'],[rail]:['#7b9bb2','#6489a8']
  };
  const mid={align:'middle'},mono={font:'mono'},strong={weight:760},late={delay:.58};
  const T=(id,x,y,t,size=28,fill=ink,o={})=>text(id,x,y,t,{fill,size,weight:550,...o});
  const label=(id,x,y,t,fill=muted,o={})=>T(id,x,y,t,22,fill,{weight:660,tracking:1.1,...o});
  const M=(id,x,y,t,size=38,fill=ink,o={})=>math(id,x,y,t,{size,fill,...o});
  const L=(id,p,q,c=guide,w=2,o={})=>line(id,...p,...q,{stroke:c,strokeWidth:w,...o});
  const P=(id,pts,c=blue,w=3,o={})=>polyline(id,pts,{stroke:c,strokeWidth:w,...o});
  const C=(id,p,r,c,o={})=>circle(id,...p,r,{fill:c,...o});
  const box=(id,x,y,w,h,c,o={})=>rect(id,x,y,w,h,{fill:c,...o});
  const ring=(id,p,r,c,o={})=>C(id,p,r,'none',{stroke:c,strokeWidth:2.5,...o});
  const marker=(id,p,c=coral,o={})=>C(id,p,10,c,{stroke:paper,strokeWidth:3,...o});
  const sub=(n,en,ko)=>tr('0'+n+'   /   '+en,'0'+n+'   /   '+ko);
  const stop=(nodes,caption,duration=1370,o={})=>({nodes,caption,duration,captionAt:.62,...o});
  const dissolve=reason=>({transition:'dissolve',transitionReason:reason});
  const H=(en,ko)=>({title:tr(en,ko)});
  const art=(i,x,y,w,o={})=>image('slab'+i,x,y,w,w,file('current-'+i+'.png'),{
    alt:tr('Jellyfish, depth layer '+(3-i),'해파리의 '+(3-i)+'번째 깊이 층'),...o});
  const cover=(end=false)=>[
    seq(3).map(i=>art(i,682,12,876)),
    label('by',92,95,end?tr('PROCEDURAL RENDER','절차적 렌더링'):tr('COMPUTER GRAPHICS','컴퓨터 그래픽스'),blue,{tracking:2.2}),
    T('display',85,316,end?tr('90,476\nsplats','가우시안\n90,476개'):tr('Gaussian\nsplatting','가우시안\n스플래팅'),110,ink,
      {tracking:-4.5,lineHeight:131,maxWidth:660,weight:800}),
    L('rule',[94,509],[186,509],hot,6),
    T('lead',92,608,end?tr('Each pixel blends the splats\nthat reach it, front to back.','각 픽셀에 닿는 가우시안을\n앞에서부터 차례로 합성합니다.'):
      tr('How does a pixel get its color\nfrom a cloud of Gaussians?','가우시안이 모이면 한 픽셀의 색은\n어떻게 정해질까요?'),35,muted,{lineHeight:52,maxWidth:665}),
    T('credit',94,794,end?tr('Jellyfish   /   Orthographic view','해파리   /   직교 투영'):tr('Hwan Heo   /   3D Gaussian rasterization','Hwan Heo   /   3D 가우시안 래스터화'),23,muted)
  ];
  const intro={id:'jellyfish',bare:true,title:tr('Gaussian splatting','가우시안 스플래팅'),steps:[{nodes:cover()}]};

  // The surface is a 2σ level set. Its three principal sections are
  // parameterized in local coordinates, then scaled and rotated together.
  const center=[0,0,-Z],pinhole=[0,0,0];
  const pose=stage=>{
    const scale=(stage===0?[.35,.35,.35]:S).map(x=>2*x);
    const rotation=stage<2?[0,0,0]:[0,30,turn*180/PI];
    const geometry={scale,rotation,position:center};
    return [sphere3d('ellipsoid',center,1,{...geometry,color:sea,grid:12}),
      seq(3).map(i=>surface3d('section'+i,(u,v)=>{
        const p=[0,0,0];p[i]=.017*sin(tau*v);
        p[(i+1)%3]=(1.004+.017*cos(tau*v))*cos(tau*u);
        p[(i+2)%3]=(1.004+.017*cos(tau*v))*sin(tau*u);return p;
      },{uSteps:64,vSteps:6,...geometry,color:[hot,sky,'#ffe1a3'][i]}))];
  };
  const frame=(id,p,q,w=.009,c=rail)=>rod3d(id,p,q,w,{color:c});
  const rim=(t,z=-1)=>{
    const x=2*raw[0]*cos(t)/f,y=2*raw[1]*sin(t)/f;
    return [(u*x-v*y)*-z,(v*x+u*y)*-z,z];
  };
  const sheet=()=>[
    seq(9).map(i=>frame('vert'+i,[(i-4)/8,-.375,-1],[(i-4)/8,.375,-1],i%8?.0012:.004)),
    seq(7).map(i=>frame('hor'+i,[-.5,(i-3)/8,-1],[.5,(i-3)/8,-1],i%6?.0012:.004)),
    surface3d('screenRim',(s,t)=>{
      const [x,y,z]=rim(tau*s);return [x+.004*cos(tau*t)*cos(tau*s+turn),y+.004*cos(tau*t)*sin(tau*s+turn),z+.004*sin(tau*t)];
    },{color:hot,uSteps:80,vSteps:6}),sphere3d('center', [0,0,-1],.01,{color:hot})];
  const cameraA={target:center,yaw:26,pitch:17,fov:34,distance:3.37};
  const cameraB={target:[0,0,-2.42],yaw:-65,pitch:18,fov:35,distance:6.65};
  const cameraC={target:[0,0,-2],yaw:0,pitch:0,distance:2,fov:360/PI*Math.atan(620/1440)};
  const rig=(stage,cam,mode=0,rayScale=1)=>view3d('studio',66,176,840,620,{
    label:'3D Gaussian',interactive:true,
    camera:cam,objects:[mode<3&&pose(stage),mode>0&&sheet(),
      mode===1&&[sphere3d('aperture',pinhole,.058,{color:hot}),
        seq(8).map(i=>frame('ray'+i,pinhole,rim(i*tau/8,-4),.0057*rayScale,i%2?rail:hot)),
        frame('opticalAxis',pinhole,center,.006*rayScale,blue)]]});
  const primitive=k=>[
    rig(k,cameraA),
    label('level',946,258,tr('EQUAL DENSITY','밀도가 같은 표면'),blue),
    M('kernel',946,345,tex`G(x)=e^{-\frac12(x-\mu)^\top\Sigma^{-1}(x-\mu)}`,36,ink,{maxWidth:568}),
    L('divider',[946,439],[1498,439]),
    label('meaning',946,502,[tr('SAME SCALE ON EACH AXIS','세 축의 크기가 같을 때'),tr('THREE AXIS SCALES','세 축의 크기'),tr('ROTATED COVARIANCE','회전한 공분산')][k],muted),
    M('covariance',946,591,[tex`\Sigma=s^2 I`,tex`\Sigma=S S^\top`,tex`\Sigma=R S S^\top R^\top`][k],47,blue),
    M('scales',946,692,k===0?tex`s=0.35`:tex`S\approx\operatorname{diag}(0.551,0.192,0.280)`,30,muted,{maxWidth:570,morph:false})
  ];
  const volume={id:'gaussian',eyebrow:sub(1,'3D GAUSSIAN','3차원 가우시안'),title:tr('What shape is one Gaussian?','가우시안 하나는 어떤 모양일까요?'),steps:[
    stop(primitive(0),tr('Start with a sphere. Every point on this surface has the same density, two standard deviations from the center.',
      '구의 표면은 중심에서 표준편차의 두 배만큼 떨어져 있습니다. 표면 위의 밀도는 모두 같습니다.'),1430,
      dissolve('Isolate a single 3D Gaussian in a separate, numerical camera example.')),
    stop(primitive(1),tr('Scale each axis independently. A wider axis lets the density fall off more slowly.',
      '축마다 크기를 따로 정합니다. 축이 길수록 그 방향으로 밀도가 천천히 줄어듭니다.'),1580,H('Three scales stretch the sphere','세 축의 크기에 따라 구가 늘어납니다')),
    stop(primitive(2),tr('Rotate the whole ellipsoid. The covariance stores both the axis lengths and their directions.',
      '타원체를 회전합니다. 공분산에는 각 축의 길이와 방향이 모두 담깁니다.'),1610,H('Rotation sets the direction','회전으로 방향을 정합니다'))
  ]};
  const sensor=rig(2,cameraC,3),origin=project3d(sensor,[0,0,-1]);
  const unit=project3d(sensor,[1/f,0,-1])[0]-origin[0];
  check(near(unit,18)&&near(origin[0],486)&&near(origin[1],486),'Projection registration');
  const point=(p,k,[x,y])=>[p[0]+k*x,p[1]+k*y];
  const ellipse=(p,k,[s,t],r)=>seq(65).map(j=>{
    const x=s*r*cos(j*tau/64),y=t*r*sin(j*tau/64);
    return point(p,k,[u*x+v*y,-v*x+u*y]);
  });
  // Equal-opacity shells compose to exp(-q/2) at each sampled radius.
  const field=(p,k,axes=axis,peak=.8)=>seq(32).map(j=>{
    const r=(32-j)*.10, outer=j?peak*exp(-.5*(r+.05)**2):0, inner=peak*exp(-.5*(r-.05)**2);
    return P('field'+j,ellipse(p,k,axes,r),'none',0,{fill:sea,opacity:(inner-outer)/(1-outer)});
  });
  const contours=(p,k,axes=axis)=>[1,2,3].map(r=>P('contour'+r,ellipse(p,k,axes,r),r===2?coral:blue,r===2?3:2,{opacity:r===3?.55:.9}));
  const graph=(p,k,count=8)=>[
    seq(2*count+1).map(i=>L('gx'+(i-count),point(p,k,[i-count,-count]),point(p,k,[i-count,count]),guide,1.2)),
    seq(2*count+1).map(i=>L('gy'+(i-count),point(p,k,[-count,i-count]),point(p,k,[count,i-count]),guide,1.2))];
  const sensorGrid=()=>[seq(9).map(i=>L('sgx'+i,[126+i*90,216],[126+i*90,756])),
    seq(7).map(i=>L('sgy'+i,[126,216+i*90],[846,216+i*90]))];
  const projection=k=>[
    k===0?rig(2,cameraB,1):k===1?sensor:[sensorGrid(),field(origin,unit,k===2?raw:axis),contours(origin,unit,k===2?raw:axis)],
    marker('mean',origin,coral,k<2?{pin:{view:'studio',point:[0,0,-1]}}:{}),
    label('cameraInfo',942,250,k<2?tr('PINHOLE CAMERA','핀홀 카메라'):tr('IMAGE COVARIANCE','영상 평면의 공분산'),blue),
    k<2?[
      M('pinhole',942,330,tex`\pi(x,y,z)=c+f\left(\frac{x}{z},\frac{y}{z}\right)`,38),
      M('focal',942,412,tex`f=40\,\mathrm{px},\quad c=(31,31)\,\mathrm{px}`,30,muted),
      M('center3d',942,470,tex`\mu=(0,0,4)`,30,muted),
      L('camline',[942,510],[1490,510]),
      // Keep the derivative visible as its numerical value arrives.
      M('jac',942,618,tex`J=\left.\frac{\partial\pi}{\partial(x,y,z)}\right|_{\mu}`,k?32:38,blue),
      k===1&&M('jacValue',1183,618,tex`=\begin{bmatrix}10&0&0\\0&10&0\end{bmatrix}`,36,blue),
      T('camdesc',942,726,k?tr('10 pixels per scene unit','공간에서 1만큼 이동하면 10픽셀'):tr('Local slope at the center','중심에서 구한 국소 기울기'),25,muted)
    ]:[
      M('imageCov',942,k===2?355:331,k===2?tex`\Sigma'=J\Sigma J^\top`:tex`V=J\Sigma J^\top+0.3I`,43,blue),
      M('matrix',942,k===2?535:460,k===2
        ?tex`\begin{bmatrix}\term{xx}{17.14}&-10.08\\-10.08&\term{yy}{11.26}\end{bmatrix}`
        :tex`\begin{bmatrix}\term{xx}{17.44}&-10.08\\-10.08&\term{yy}{11.56}\end{bmatrix}`,39),
      M('variance',942,k===2?696:579,tex`\lambda(\Sigma')=(24.7,\,3.7)`,33,muted),
      k===3&&[
        M('longAxis',942,665,tex`\sigma_1=\sqrt{24.7+0.3}=5\,\mathrm{px}`,31,ink),
        M('shortAxis',942,738,tex`\sigma_2=\sqrt{3.7+0.3}=2\,\mathrm{px}`,31,ink)
      ]
    ]
  ];
  const front=[sensor,sensorGrid(),P('contour2',ellipse(origin,unit,raw,2),coral,3),marker('mean',origin)];
  // Thin the rays at fixed endpoints before the eye moves to the sensor.
  const pin=(camera,mode,rayScale=1)=>[rig(2,camera,mode,rayScale),
    marker('mean',origin,coral,{pin:{view:'studio',point:[0,0,-1]}}),...projection(0).slice(2)];
  const camera={id:'camera',eyebrow:sub(2,'PERSPECTIVE PROJECTION','원근 투영'),title:tr('How big is the image of this Gaussian?','화면에 얼마나 크게 보일까요?'),steps:[
    stop(projection(0),tr('The camera looks along the center line. We approximate perspective using its slope at the Gaussian’s center.',
      '카메라의 광축 위에 중심을 놓습니다. 중심에서 구한 기울기로 원근 투영을 근사합니다.'),2210,{beats:[{at:.72,nodes:pin(cameraB,1,.001)}],captionAt:.78}),
    stop(projection(1),tr('Look through the pinhole. At depth 4, the local scale is 40 divided by 4.',
      '핀홀을 통해 봅니다. 깊이가 4이므로 국소 배율은 40을 4로 나눈 값입니다.'),2380,
      {...H('Look through the camera','카메라 시점에서 봅니다'),beats:[
        {at:.16,nodes:pin(cameraB,1,.001),title:tr('How big is the image of this Gaussian?','화면에 얼마나 크게 보일까요?')},
        {at:.60,nodes:pin({target:[0,0,-1.23],yaw:-33,pitch:12,fov:30,distance:2.95},3)}]}),
    stop(projection(2),tr('The orange contour remains at two standard deviations. The camera axes already match the scene axes.',
      '주황색 선은 여전히 표준편차 두 배에 해당합니다. 여기서는 카메라와 장면의 좌표축이 같습니다.'),1640,
      {...H('The ellipse keeps the projected spread','투영한 분산이 타원의 크기를 정합니다'),beats:[{at:.3,nodes:[front,...projection(1).slice(2)]}]}),
    stop(projection(3),tr('Adding 0.3 to each diagonal keeps the inverse stable. The standard deviations are now 5 and 2 pixels.',
      '역행렬을 안정적으로 구하도록 대각 원소에 0.3씩 더합니다. 표준편차는 각각 5픽셀과 2픽셀입니다.'),2050,{
        ...H('Give even a thin splat some width','얇은 가우시안에도 폭을 더합니다'),
        timeline:{tracks:[
          {target:['imageCov','matrix','variance'],to:880,label:'Regularize the diagonal'},
          {target:'longAxis',from:620,to:1280,label:'Major axis'},
          {target:'shortAxis',from:980,to:1610,label:'Minor axis'}
        ]},captionAt:.8,expect:[{target:'longAxis',contains:'=5'},{target:'shortAxis',contains:'=2'}]
      })
  ]};

  // Rotate the short-axis displacement in image coordinates. The diagram
  // and readings use the same unrounded offset throughout the quarter-turn.
  const px=26,hub=[460,477],A=point(hub,px,other);
  const c=expr.cos('theta'),s=expr.sin('theta');
  const derive={
    dx:expr.sub(expr.mul(other[0],c),expr.mul(other[1],s)),
    dy:expr.add(expr.mul(other[0],s),expr.mul(other[1],c)),
    tip:expr.add(hub,expr.mul(px,['dx','dy'])),
    q:expr.add(expr.mul(Q[0][0],'dx','dx'),expr.mul(2*Q[0][1],'dx','dy'),expr.mul(Q[1][1],'dy','dy')),
    G:expr.exp(expr.mul(-.5,'q')),alphaA:expr.mul(.8,'G')
  };
  const gain=(g(delta)/g(other)).toFixed(1);
  const reading=(id,x,y,fill,opts={})=>numberText(id,x,y,0,{
    ...mono,weight:560,size:32,precision:2,fill,bind:{number:id},...opts
  });
  const footprint=()=>[graph(hub,px,11),field(hub,px),contours(hub,px),marker('mean',hub,ink)];
  const qform=()=>[label('conicName',909,242,tr('INVERSE COVARIANCE','공분산의 역행렬'),blue),
    M('conic',909,335,tex`Q=V^{-1}=\frac1{100}\begin{bmatrix}11.56&10.08\\10.08&17.44\end{bmatrix}`,34,ink,{maxWidth:600})];
  const compass=k=>[
    footprint(),ring('compass',hub,5*px,muted,{dash:'5 8',strokeWidth:1.8}),
    k>=2&&ring('old',A,9,rail,{dash:'4 3'}),
    k>0&&[L('arm',hub,A,ink,3,{bind:{to:'tip'}}),marker('sample',A,hot,{bind:{position:'tip'}})],
    qform(),
    L('split',[909,442],[1495,442]),
    M('offset',909,503,tex`\Delta=p-\pi(\mu)`,37),
    M('distance',909,580,tex`q=\Delta^\top Q\Delta`,41),
    M('response',909,657,tex`G(p)=e^{-q/2}`,37,blue),
    k>0&&[
      [ink,ink,blue,k===3&&coral].map((fill,i)=>fill&&M('approx'+i,1148,503+77*i,tex`\approx`,35,fill)),
      reading('dx',1198,503,ink,{prefix:'(',suffix:','}),
      reading('dy',1436,503,ink,{align:'end',suffix:')'}),
      reading('q',1198,580,ink),reading('G',1198,657,blue,{precision:3}),
      k===3?[M('alpha',909,734,tex`\alpha_A=0.8\,G(p)`,36,coral),reading('alphaA',1198,734,coral,{precision:3})]:
        [box('responseTrack',909,712,540,14,guide,{rx:7}),box('responseFill',909,712,0,14,blue,{rx:7,bind:{w:expr.mul(540,'G')}})]
    ]
  ];
  // Independently check the polar position and distance in the eigenbasis.
  // The two axis contributions to q are (5 cos θ / 2)² and (5 sin θ / 5)².
  const sweepAt=[0,.16,.4,.64,.8,1],angleAt=t=>-PI/2*Math.min(1,t/.8);
  const dxAt=t=>5*cos(Math.atan2(4,3)+angleAt(t)),dyAt=t=>5*sin(Math.atan2(4,3)+angleAt(t));
  const qAt=t=>1+5.25*cos(angleAt(t))**2,GAt=t=>exp(-qAt(t)/2);
  const weighting={id:'conic',derive,eyebrow:sub(3,'PIXEL WEIGHT','픽셀 가중치'),title:tr('Do all pixels on this circle get the same weight?','원 위의 픽셀은 가중치가 모두 같을까요?'),steps:[
    stop(compass(0),tr('The inverse covariance, or conic, measures squared distance in units set by the ellipse.',
      '공분산의 역행렬인 코닉은 타원의 축을 기준으로 거리의 제곱을 구합니다.'),1630,{params:{theta:0}}),
    stop(compass(1),tr('Five pixels along the short axis is 2.5 standard deviations. Only 4.4% of the peak remains.',
      '짧은 축으로 5픽셀은 표준편차의 2.5배입니다. 최댓값의 4.4%만 남습니다.'),1440,
      {...H('Five pixels from the center','중심에서 5픽셀'),params:{theta:0}}),
    stop(compass(2),tr('On the long axis, five pixels is one standard deviation. The weight rises from 4.4% to 60.7%.',
      '긴 축으로 5픽셀은 표준편차와 같습니다. 가중치는 4.4%에서 60.7%로 늘어납니다.'),2500,{
        ...H(`Five pixels from the center, ${gain}× the weight`,`중심에서 5픽셀, 가중치는 ${gain}배`),params:{theta:-PI/2},
        timeline:{tracks:[
          {target:'old',to:430,label:'Short-axis reference'},
          {target:'@param.theta',to:2000,ease:'linear',label:'Quarter-turn'},
          {target:'@title',from:1600,label:'Compare the weights'}
        ]},captionAt:.8,
        expect:[
          {target:'arm',anchor:'end',at:sweepAt,distanceTo:'sample',equals:0},
          {target:'sample',at:sweepAt,equals:t=>[460+26*dxAt(t),477+26*dyAt(t)]},
          {target:'dx',at:sweepAt,equals:dxAt,tolerance:.005},
          {target:'dy',at:sweepAt,equals:dyAt,tolerance:.005},
          {target:'q',at:sweepAt,equals:qAt,tolerance:.005},
          {target:'G',at:sweepAt,equals:GAt,tolerance:.0005},
          {target:'responseFill',anchor:'right',at:sweepAt,equals:t=>[909+540*GAt(t),719]}
        ]
      }),
    stop(compass(3),tr('Splat A has peak opacity 0.8. At our pixel it covers about 48.5% of the available light.',
      '가우시안 A의 최대 불투명도는 0.8입니다. 이 픽셀에서는 약 48.5%를 차지합니다.'),1410,
      {...H('Multiply by the learned opacity','학습한 불투명도를 곱합니다'),params:{theta:-PI/2},
        expect:[{target:'alphaA',equals:alpha,tolerance:.0005}]})
  ]};

  // 64 × 64 pixel example. Markers are large enough for projection,
  // while the cell boundaries and three-sigma box are drawn to scale.
  const tileSize=144,k0=tileSize/16,top=[133,192];
  const at=xy=>point(top,k0,xy),mu=at(mean);
  const corner=i=>[top[0]+tileSize*(i%4),top[1]+tileSize*Math.floor(i/4)];
  const tileCenter=i=>corner(i).map(x=>x+tileSize/2);
  const shade=[blue,coral,violet];
  const identifier=(id,pos,i,o={})=>[
    C('tag'+id,pos,21,shade[i],o),T('symbol'+id,...pos,objects[i].id,24,paper,{...strong,...mid,...o})
  ];
  const grid=k=>[
    seq(16).map(i=>{
      const [x,y]=corner(i),active=k>0&&candidates(objects[0]).includes(i);
      return [box('tile'+i,x,y,144,144,active?sea:surface,{opacity:active?(i===6&&k>=2?.24:.13):.58}),
        T('index'+i,x+14,y+(i>=8?101:21),String(i),19,active?blue:muted,{...mono,weight:610})];
    }),
    seq(5).map(i=>[L('tx'+i,corner(i*4),point(corner(i*4),1,[576,0])),L('ty'+i,point(top,144,[i,0]),point(top,144,[i,4]))]),
    field(mu,k0),contours(mu,k0),
    k>0&&box('bound',mu[0]-radius*k0,mu[1]-radius*k0,2*radius*k0,2*radius*k0,'none',{stroke:blue,strokeWidth:3,dash:'8 5'}),
    k>1&&box('target',...corner(6),144,144,'none',{stroke:coral,strokeWidth:4}),
    marker('mean',mu,ink),marker('sample',at(sample),hot),
    k>1&&candidates(objects[0]).map(t=>identifier('A'+t,tileCenter(t),0,{enterFrom:'mean'}))
  ];
  const grids=k=>[
    grid(k),label('tileHeading',850,252,[tr('IMAGE SIZE','영상 크기'),tr('BOUNDING RADIUS','경계 반경'),tr('SPLAT REFERENCES','가우시안 참조'),tr('TILE 6','타일 6')][k],blue),
    k===0?[
      M('imageSize',850,343,tex`64\times64\;\mathrm{px}`,52),M('tileSize',850,452,tex`16\times16\;\mathrm{px}\;/\;\mathrm{tile}`,37,muted),
      L('tileRule',[850,524],[1470,524]),M('muPixel',850,603,tex`\pi(\mu_A)=(31,31)`,35),M('pixel',850,702,tex`p=(35,28)\;\in\;\mathrm{tile}\;6`,38,coral)
    ]:k===1?[
      M('radius',850,364,tex`r=\left\lceil3\sqrt{\lambda_{\max}(V)}\right\rceil`,43),
      M('radiusValue',850,489,tex`=\lceil3\cdot5\rceil=15\,\mathrm{px}`,42,blue),
      L('tileRule',[850,567],[1470,567]),T('bounds',850,665,tr('The square spans tiles\n5, 6, 9 and 10.','경계 상자가 타일 5, 6, 9, 10과\n겹칩니다.'),34,ink,{lineHeight:52})
    ]:k===2?[
      M('multiplicity',850,364,tex`A\longrightarrow\{5,6,9,10\}`,44,blue),
      L('tileRule',[850,470],[1470,470]),T('records',850,557,tr('One Gaussian, four records','가우시안 하나에 레코드 네 개'),35,ink,strong),
      T('reference',850,658,tr('Each record points back to A.','각 레코드는 같은 A를 가리킵니다.'),28,muted)
    ]:[
      [0,2,1].map((i,j)=>[identifier(i?objects[i].id+target:'list0',[875,356+j*111],i),M('depth'+i,936,356+j*111,tex`z=${objects[i].z}\quad\alpha_{${objects[i].id}}${i?'=':tex`\approx`}${fix(objects[i].o)}`,36,ink)]),
      T('BC',850,710,tr('B and C are centered on our pixel.','B와 C의 중심은 이 픽셀에 있습니다.'),28,muted)
    ]
  ];
  const tiles={id:'tiles',eyebrow:sub(4,'TILE BINNING','타일 분류'),title:tr('Which splats should this pixel test?','이 픽셀은 어떤 가우시안을 검사할까요?'),steps:[
    stop(grids(0),tr('Zoom out to a 64-pixel square. The orange pixel belongs to tile 6, just across the boundary from A’s center.',
      '한 변이 64픽셀인 화면입니다. 주황색 픽셀은 A의 중심에서 경계를 하나 넘은 타일 6에 있습니다.'),2050),
    stop(grids(1),tr('Use three times the largest standard deviation to bound the search. The Gaussian still has a faint tail outside.',
      '가장 큰 표준편차의 세 배로 탐색 범위를 제한합니다. 바깥에도 희미한 꼬리는 남습니다.'),1340,H('A square limits the search','정사각형으로 탐색 범위를 좁힙니다')),
    stop(grids(2),tr('Write A’s ID once for each tile touched by the box. These four records share one set of parameters.',
      '경계 상자가 겹치는 타일마다 A의 ID를 기록합니다. 네 레코드가 한 벌의 매개변수를 공유합니다.'),1460,H('Duplicate references across tiles','타일마다 참조를 하나씩 만듭니다')),
    stop(grids(3),tr('Add two small splats whose bounds fit inside tile 6. Now there are six records in all.',
      '경계 상자가 타일 6 안에 들어가는 작은 가우시안 두 개를 추가합니다. 레코드는 모두 여섯 개입니다.'),1570,H('Three splats reach tile 6','타일 6에는 가우시안 세 개가 닿습니다'))
  ]};

  // Each record moves intact. Split the lanes before the horizontal
  // permutation so that none of the six keys crosses a neighboring label.
  const rowX=j=>215+j*234, keyY=455;
  const key=(e,x,y,opacity=1)=>[
    box('card'+e.uid,x-99,y-62,198,124,surface,{rx:9,stroke:guide,opacity}),
    L('bar'+e.uid,[x-3,y-40],[x-3,y+40],guide,2,{opacity}),
    T('tileKey'+e.uid,x-50,y,String(e.tile).padStart(2,'0'),37,ink,{...mono,...mid,opacity}),
    T('depthKey'+e.uid,x+45,y,String(e.z),37,shade[e.i],{...mono,...mid,opacity}),
    identifier(e.uid,[x,y-68],e.i,{opacity})
  ];
  const positions=(e,phase)=>{
    const i=entries.indexOf(e),j=sorted.indexOf(e);
    const lane=(e.id==='B'?-1:e.id==='C'?1:0);
    return [rowX(phase<2?i:j),keyY+([1,2].includes(phase)?lane*177:0)];
  };
  const bracket=(first,last,y)=>P('range',[
    [first-94,y],[first-94,y+22],[last+94,y+22],[last+94,y]
  ],coral,3);
  const keys=phase=>[
    entries.map(e=>key(e,...positions(e,phase),phase===4&&e.tile!==6?.19:1)),
    (phase===0||phase>=3)&&[
      label('keyInfo',800,236,tr('TILE ID     /     CENTER DEPTH','타일 ID     /     중심 깊이'),muted,mid),
      phase===0?[M('keyFormula',800,650,tex`K=(\mathrm{tileID}\ll32)\;|\;\mathrm{bits}(z)`,40,ink,mid),
        T('bits',800,743,tr('High 32 bits for the tile, low 32 for positive depth','상위 32비트는 타일 번호, 하위 32비트는 양수인 깊이'),24,muted,mid)]:
        [bracket(rowX(1),rowX(3),546),
          T('rangeText',(rowX(1)+rowX(3))/2,631,tr('Tile 6','타일 6'),30,coral,{...mid,...strong}),
          phase===4&&T('work',800,735,tr('One block shares the list across 256 pixel threads.','한 블록의 픽셀 스레드 256개가 이 목록을 공유합니다.'),30,ink,mid)]
    ]
  ];
  // Preserve all six badges while the spatial locations become a buffer.
  const pack=entries.map((e,i)=>identifier(e.uid,[rowX(i),keyY-68],e.i));
  const anchors=grids(3).flat(Infinity).filter(n=>n&&entries.some(e=>n.id==='tag'+e.uid||n.id==='symbol'+e.uid));
  const order={id:'keys',eyebrow:sub(5,'RADIX SORT','기수 정렬'),title:tr('A single key stores tile and depth','타일과 깊이를 키 하나에 담습니다'),steps:[
    stop(keys(0),tr('Each pair shows the tile number and depth in decimal. The GPU packs them into one 64-bit key.',
      '각 쌍은 타일 번호와 깊이를 십진수로 보여 줍니다. GPU는 두 값을 64비트 키 하나에 담습니다.'),2410,
      {beats:[{at:.17,nodes:anchors},{at:.67,nodes:pack}],captionAt:.79}),
    stop(keys(3),tr('A global radix sort groups matching tiles, then orders their splats from near to far.',
      '전체 키를 기수 정렬하면 같은 타일이 모이고 그 안에서는 가까운 순서로 정렬됩니다.'),2900,
      {...H('Sort by tile, then by depth','타일 번호순으로 모으고 깊이순으로 정렬합니다'),beats:[{at:.26,nodes:keys(1)},{at:.71,nodes:keys(2)}],captionAt:.81}),
    stop(keys(4),tr('Tile 6 reads one contiguous range. Its pixels share the order, but each computes its own weights.',
      '타일 6은 연속된 구간 하나를 읽습니다. 픽셀마다 순서는 같아도 가중치는 다르게 계산합니다.'),1150,H('One sorted range per tile','타일마다 정렬된 구간 하나를 읽습니다'))
  ]};

  // One conserved unit of light. A share and everything to its right
  // travel on one linear baseline. No term is rounded before blending.
  const total=W=>W.reduce((s,w)=>s+w,0), X=100,W=1390;
  const active=(j,n)=>n===0?1:j<n?1:.45;
  const count=(id,x,y,value,fill,size=31,opts={})=>numberText(id,x,y,value,{size,fill,weight:680,precision:3,...opts});
  const bars=(n,y=604)=>{
    const shares=result.shares.map((w,j)=>j<n?w:0),t=1-total(shares.slice(0,3));
    return [
      box('budget',X,y,W,82,surface,{rx:4,stroke:guide}),
      shares.map((w,j)=>box('share'+j,X+W*total(shares.slice(0,j)),y,w*W,82,rgb[j],{opacity:w?1:0})),
      count('transmittance',X+W,y-52,t,ink,36,{prefix:'T = ',align:'end'}),
      label('light',X,y-51,n===4?tr('BACKGROUND SHARE','배경의 몫'):tr('TRANSMITTANCE','투과율'),muted),
      shares.map((w,j)=>w&&T('shareLabel'+j,X+W*(total(shares.slice(0,j))+w/2),y+41,(100*w).toFixed(1)+'%',23,
        j===3?'#ffffff':'#07182c',{...strong,...mid,delay:.63})).filter(Boolean)
    ];
  };
  // The same bracket that selected the contiguous range now selects the
  // current record. It stays attached to the cards, away from the light scale.
  const cardX=j=>245+j*260;
  const selected=n=>[
    visible.map((e,j)=>key(e,cardX(j),339,active(j,n))),
    bracket(cardX(n?n-1:0),cardX(n?n-1:visible.length-1),494)
  ];
  const accumulation=n=>[
    selected(n),
    visible.map((e,j)=>[
      M('ao'+e.id,cardX(j),465,tex`\alpha_{${e.id}}${e.i?'=':tex`\approx`}${fix(e.o)}`,29,shade[e.i],{...mid,opacity:active(j,n)})
    ]),
    label('blendTitle',983,236,tr('FRONT TO BACK','앞에서 뒤로'),blue),
    M('ruleWeight',983,317,tex`w_i=T_i\,\alpha_i`,39),
    M('ruleT',983,406,tex`T_{i+1}=T_i(1-\alpha_i)`,36),
    n>0&&M('now'+n,983,485,tex`w_{${visible[n-1].id}}\approx${fix(result.shares[n-1])}`,33,shade[n-1],late),
    bars(n)
  ];
  const selectedKeys=visible.map(e=>key(e,...positions(e,4)));
  function allocate(j,duration){
    const start=470,land=duration-450;
    const left=total(result.shares.slice(0,j)),w=result.shares[j];
    const sample=[.25,.58,.87].map(t=>(start+t*(land-start))/duration);
    const covered=t=>left+w*(duration*t-start)/(land-start);
    return {captionAt:land/duration,timeline:{tracks:[
      {target:'range',to:start,label:'Select the next splat'},
      {target:['share'+j,'transmittance'],from:start,to:land,ease:'linear',label:'Spend remaining light'},
      {target:'share'+j,channel:'opacity',from:start,to:start+90},
      {target:['now'+(j+1),'shareLabel'+j],from:land,to:'end'},
      ...(j?[{target:'now'+j,to:260}]:[])
    ]},expect:[
      {target:'range',anchor:'start',at:sample,equals:[cardX(j)-94,494]},
      {target:'share'+j,anchor:'right',at:sample,equals:t=>[X+W*covered(t),645]},
      {target:'transmittance',at:sample,equals:t=>1-covered(t),tolerance:.00051},
      {target:'shareLabel'+j,at:(land-50)/duration,visible:false}
    ]};
  }
  const swatch=(other=false)=>[
    box(other?'otherResult':'answer',1056,other?512:232,427,170,other?reverse.hex:result.hex,{rx:10}),
    T(other?'otherHex':'finalHex',1269,other?597:317,(other?reverse.hex:result.hex).toUpperCase(),39,
      '#07182c',{...mid,...mono,...strong})
  ];
  const correct=label('correct',100,247,tr('FRONT TO BACK','앞에서 뒤로'),blue);
  const finished=()=>[
    correct,M('plus',100,333,tex`C=\sum_i w_i\,c_i+T_{\rm end}\,c_{\rm bg}`,40),
    swatch(),bars(4)
  ];
  // The top bar is the actual forward pass. The counterfactual gets its
  // own empty track, and spends the same unit of light in reverse order.
  const span=885,backwards=[...visible].reverse();
  const allocations=(back,k=4)=>{
    const y=back?585:305,order=back?backwards:visible;
    const weights=(back?reverse:result).shares;
    return [
      box(back?'reverseBudget':'budget',X,y,span,82,surface,{rx:4,stroke:guide}),
      weights.map((w,j)=>{
        const x=X+span*total(weights.slice(0,j)),id=back?'rev':'share',i=order[j]?.i??3;
        return [
          box(id+j,x,y,j<k?span*w:0,82,rgb[i],{opacity:j<k?1:0}),
          j<k&&T(id+'Label'+j,x+span*w/2,y+41,(100*w).toFixed(1)+'%',23,
            i===3?'#ffffff':'#07182c',{...strong,...mid,...(back?late:{})})
        ];
      })
    ];
  };
  const compare=(k,done=false)=>[
    correct,swatch(),allocations(false),
    M('goodOrder',985,247,tex`A\rightarrow B\rightarrow C\rightarrow \mathrm{bg}`,28,ink,{align:'end'}),
    k>=0&&[
      L('comparisonLine',[100,460],[1480,460]),
      label('wrong',100,527,tr('REVERSED ORDER','순서를 뒤집으면'),coral),
      M('badOrder',985,527,tex`C\rightarrow B\rightarrow A\rightarrow \mathrm{bg}`,28,ink,{align:'end'}),
      allocations(true,k)
    ],
    done&&[swatch(true),T('unchanged',100,739,tr('Same background share, different pixel color',
      '배경의 몫은 같지만 픽셀의 색은 다릅니다.'),29,muted)]
  ];
  const compositing={id:'blend',eyebrow:sub(6,'ALPHA COMPOSITING','알파 합성'),title:tr('How much light is left?','빛이 얼마나 남았을까요?'),steps:[
    stop(accumulation(0),tr('Begin with transmittance 1. Each splat takes its opacity times the fraction still available.',
      '처음 투과율은 1입니다. 각 가우시안은 남은 비율에 자신의 불투명도를 곱한 만큼 기여합니다.'),2030,{
        beats:[
          {at:.16,nodes:[selectedKeys,bracket(rowX(1),rowX(3),546)]},
          {at:.58,nodes:selected(0)}
        ],captionAt:.76,expect:[{target:'transmittance',at:.55,visible:false},{target:'transmittance',equals:1}]
      }),
    stop(accumulation(1),tr('A takes 48.5% of the total. Just over half is still available for everything behind it.',
      'A가 전체의 48.5%를 차지합니다. 뒤쪽에 있는 가우시안에는 절반 조금 넘게 남습니다.'),1500,{...H('A takes the first share','A가 먼저 빛의 일부를 차지합니다'),...allocate(0,1500)}),
    stop(accumulation(2),tr('B is 60% opaque, but it gets only 60% of what A left. That is 30.9% of the total.',
      'B의 불투명도는 60%입니다. A가 남긴 몫의 60%이므로 전체의 30.9%입니다.'),1610,{...H('B takes 60% of the remainder','B는 남은 몫의 60%를 차지합니다'),...allocate(1,1610)}),
    stop(accumulation(3),tr('C takes 40% of the remaining light. The background still contributes 12.4%.',
      'C는 남은 빛의 40%를 차지합니다. 배경의 몫은 여전히 12.4%입니다.'),1500,{...H('C gets a smaller share','C의 몫은 더 작습니다'),...allocate(2,1500)}),
    stop(finished(),tr('Add the background to get the pixel color. If C went first, would its share still be 8.2%?',
      '배경까지 더하면 픽셀의 색이 나옵니다. C가 먼저라면 여전히 8.2%를 차지할까요?'),1750,{
        ...H('All four contributions make one color','네 가지 기여분을 합쳐 색 하나를 얻습니다'),
        timeline:{tracks:[
          {target:'share3',to:650,label:'Fill the background share'},
          {target:'shareLabel3',from:650,to:960},
          {target:['answer','finalHex'],from:960,to:1450,stagger:200}
        ]},captionAt:.8,expect:[{target:'finalHex',after:'shareLabel3',equals:result.hex.toUpperCase()}]
      }),
    stop(compare(4,true),tr('C now takes 40% of the whole pixel. The same 12.4% reaches the background, but the pixel changes color.',
      '이제 C가 전체의 40%를 차지합니다. 배경에 남는 몫은 12.4%로 같아도 픽셀의 색은 달라집니다.'),4150,{
      ...H('What if we reverse the order?','깊이 순서를 뒤집으면?'),captionAt:.91,
      beats:[
        {at:.09,nodes:[correct,swatch(),bars(4).filter(n=>!['transmittance','light'].includes(n.id))]},
        {at:.32,nodes:compare(-1)},{at:.43,nodes:compare(0)},
        ...[.59,.7,.8,.88].map((at,i)=>({at,nodes:compare(i+1)}))
      ],expect:[
        {target:'revLabel0',at:.59,equals:'40.0%'},
        {target:'rev0',anchor:'right',at:[.59,.8,1],equals:[X+span*.4,626]},
        {target:'rev3',anchor:'left',equals:[X+span*(1-.6*.4*(1-.8*exp(-.5))),626]},
        {target:'revLabel3',equals:'12.4%'},{target:'shareLabel3',equals:'12.4%'},
        {target:'otherHex',at:.88,visible:false},{target:'otherHex',after:'revLabel3',equals:reverse.hex.toUpperCase()},
        {target:'@caption',after:'revLabel3'}
      ]})
  ]};
  const layers=()=>[
    seq(3).map(i=>[art(i,105+(2-i)*478,201,452),label('slabLabel'+i,331+(2-i)*478,715,
      [tr('FAR','원경'),tr('MIDDLE','중경'),tr('NEAR','근경')][i],i===2?coral:blue,mid)])
  ];
  const outro={id:'layers',eyebrow:sub(7,'RENDERING','렌더링'),title:tr('The same rule across an image','영상의 모든 픽셀에 같은 원리를 적용합니다'),steps:[
    stop(layers(),tr('This procedural jellyfish is split into three depth ranges. Each range was rendered from Gaussian footprints.',
      '수식으로 만든 해파리를 깊이에 따라 세 구간으로 나눴습니다. 각 구간은 가우시안을 투영해 렌더링했습니다.'),1600,
      dissolve('Replace the three-splat teaching example with independent rendered depth slices of the original jellyfish.')),
    {nodes:cover(true),bare:true,duration:2860,beats:[{at:.61,bare:true,nodes:seq(3).map(i=>art(i,410,60,780))}]}
  ]};
  return {
    title:tr('Gaussian splatting','가우시안 스플래팅'),lang:'en',languages:['en','ko'],appearance,
    theme:{font:'"Splat KR", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'},
    fonts:[{family:'Splat KR',weight:[100,900],src:file('SplatKR.ttf'),license:readFileSync(file('OFL.txt'),'utf8')}],
    scenes:[intro,volume,camera,weighting,tiles,order,compositing,outro]
  };
}
