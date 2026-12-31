// The presentation and gallery share this deterministic 3D scene.
// Coordinates are in the original 1120-unit orthographic camera.
export function splatField(add){
  const {cos,sin,PI,exp,round,sqrt,abs,pow,max,min,floor,ceil}=Math;
  const N=1120,T=2*PI;
  let seed=3054;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const rand=()=>2*rnd()-1, norm=()=>rand()+rand()+rand();
  const mix=(a,b,t)=>a.map((x,i)=>x*(1-t)+b[i]*t);
  const ice=[185,247,249], sky=[35,182,221], deep=[17,58,140], purple=[119,81,220],
    gold=[255,181,95], red=[250,72,73], white=[255,248,226], reef=[254,111,74];
  function transform([x,y,z]){
    const b=.31, c=.38, v=y*cos(b)+z*sin(b);
    return [665+x*cos(c)-v*sin(c),388+x*sin(c)+v*cos(c),z*cos(b)-y*sin(b)];
  }
  function emit(pos,col,alpha,r,s=r,dir=0){
    let [x,y,z]=transform(pos);
    const angle=dir+.38, c=cos(angle),b=sin(angle);
    if(x<6||y<6||x>N-6||y>N-6)return;
    add(x,y,z,col,alpha,r,s,c,b);
  }
  function stream(pos,steps,sty){
    for(let i=0;i<steps;i++){
      const t=i/steps,a=pos(t),b=pos(t+.0001),angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      sty(t,a,angle);
    }
  }
  const cap=(u,t)=>{
    const k=sin(u*PI/2), scallops=cos(16*t+.65*sin(t*4));
    const r=(291+5*sin(5*t)+6*cos(8*t)+6*scallops)*k;
    return [r*cos(t),-240*cos(u*PI/2)+7*scallops*k**8+5*sin(t*3),r*sin(t)];
  };
  // The bell is thin, with an irregular stippled surface and sixteen ribs.
  for(let i=0;i<21000;i++){
    const t=rnd()*T,u=pow(rnd(),.68),p=cap(u,t);
    const k=sin(u*PI/2),f=k*sin(t)*cos(.31)-cos(u*PI/2)*sin(.31);
    const stripe=(.5+.5*cos(16*t+.65*sin(t*4)))**6;
    let rgb=mix(deep,sky,.42+.38*cos(t*2+u*4)+.2*stripe);
    rgb=mix(rgb,purple,.4*(1-cos(t+u))*.5);
    rgb=mix(rgb,ice,min(1,.82*exp(-abs(f)*9)+.23*stripe+.27*pow(1-u,3)));
    const s=2+rnd()*7;
    emit(p,rgb,.055+.1*rnd(),s*1.6,s,t+PI/2);
    if(rnd()<.22)emit(p,mix(rgb,ice,.68),.23+rnd()*.45,rnd()*1.6+.55);
  }
  for(let i=0;i<16;i++)for(let j=-1;j<2;j++){
    const t=i*T/16+.018*j-.03*sin(i*T/4);
    stream(u=>cap(u,t+.08*sin(u*4+t)),195,(u,p,d)=>{
      emit(p,mix(ice,sky,u),.16,3.4,1.1,d);
      if(rnd()<.22)emit(p,ice,.65,.7+1.3*rnd());
    });
  }
  // A bright double rim, with luminous dots on its scalloped edge.
  for(let j=0;j<8;j++)stream(u=>cap(1-.004*j+.011*sin(u*T*32+j*.18),u*T),1350,(u,p,d)=>{
    const v=.5+.5*sin(u*T*8+j*.25);
    emit(p,j<3?mix(reef,gold,v):mix(purple,sky,v),.26,3.7,1.9,d);
    if(rnd()<.12)emit(p,white,.83,1.1+rnd()*2);
  });
  // The warm central stomach and four petal-like structures.
  for(let i=0;i<4800;i++){
    const a=T*rnd(),u=rnd(),r=(43+116*(.5+.5*cos(4*a))**.7)*sqrt(u);
    emit([r*cos(a),-76*(1-u)-8+norm()*10,r*sin(a)],mix(red,gold,rnd()),.18,5+rnd()*7,3+rnd()*5,a);
  }
  // Voluminous ruffled arms spiral under the bell.
  for(let j=0;j<9;j++){
    const a=j*T/9, length=340+195*rnd(), phase=T*rnd(), rr=30+rnd()*95;
    const arm=t=>[rr*cos(a+2.6*t)+44*sin(7*t+phase)*t-86*t*t,length*t-18,
      rr*sin(a+2.6*t)+39*cos(6*t+phase)];
    for(let i=0;i<1800;i++){
      const t=rnd(),s=rnd(),p=arm(t),d=25*t+phase+2.5*sin(15*t+phase);
      const width=(1.25-t)*s*(26+17*cos(59*t+phase));
      p[0]+=width*cos(d)+norm()*3;p[2]+=width*sin(d)+norm()*3;p[1]+=width*sin(d*3)*.53;
      let col=mix(j%3?reef:purple,j%3?white:ice,s**2.3);
      emit(p,col,.12+rnd()*.22,(4+rnd()*5)*(1.15-.8*t),1+rnd()*2,d);
      if(rnd()<.08)emit(p,white,.64,.9+rnd()*1.4);
    }
  }
  // Long stinging filaments. The final arch sweeps with the current.
  for(let j=0;j<76;j++){
    const a=T*rnd(),phase=rnd()*T,length=170+500*rnd(),r=220+66*rnd();
    const col=j%4===0?gold:j%3===0?ice:j%2?sky:reef;
    const arm=t=>[r*cos(a)*(1-t*.47)+35*sin(t*10+phase)*t+100*sin(t*4.35+phase)*t-95*t*t,
      length*t-9+10*sin(t*10+phase),r*sin(a)*(1-t*.46)+48*cos(t*7+phase)];
    stream(arm,235,(u,p,d)=>{
      const s=(.3+rnd()*.93)*(1.3-u*.83);
      emit(p,col,.42,2.7,s,d);
      if(rnd()<.027)emit(p,white,.68,s*1.65);
    });
  }
  for(let j=0;j<750;j++){
    const t=T*rnd(), r=325+185*rnd();
    const p=[r*cos(t),110+r*sin(t),rand()*270], s=1+3*rnd()**4;
    emit(p,j%4?sky:reef,.16+rnd()*.45,s);
  }
}
