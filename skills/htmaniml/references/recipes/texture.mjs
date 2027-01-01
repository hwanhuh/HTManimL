// The same three dyed cells travel through two maps and their composition.
// UV row zero is the bottom of the sheet. No external images are required.
export default ({texture3d,surface3d,view3d,circle,text,math,tex})=>{
  const cells=[[2,2,'#ff7755'],[4,5,'#ffd051'],[5,3,'#9982ff']];
  const texture=texture3d(8,8,(u,v,i,j)=>
    cells.find(([a,b])=>i===a&&j===b)?.[2]??((i+j)%2?'#419790':'#c4e9dc'));
  const cols=16,rows=32,centers=[286,800,1314],cy=468;
  const labels=['Wave','Shear','Wave, then shear'];
  const formulas=[tex`x'=x+0.4\sin(\pi y)`,tex`y'=y+0.45x`,tex`y'=y+0.45x'`];
  const panels=(t,crop=false)=>centers.map((cx,k)=>{
    const id='panel'+k;
    const sheet=surface3d('sheet',(u,v)=>{
      let x=2*u-1,y=2*v-1;
      if(k!==1)x+=.4*t*Math.sin(Math.PI*y);
      if(k!==0)y+=.45*t*x;
      return [x,y,crop?.36*Math.cos(2*Math.PI*v):0];
    },{texture,morph:true,uSteps:cols,vSteps:rows,uvClip:crop?[.22,.22,.78,.78]:[0,0,1,1]});
    return [
      text('name'+k,cx,211,labels[k],{size:31,align:'middle',weight:720,fill:k===2?'$accent':'$ink'}),
      view3d(id,cx-248,cy-246,496,492,{label:labels[k],interactive:true,objects:[sheet],
        camera:{yaw:crop?26:0,pitch:crop?15:0,distance:crop?3.1:3.92,fov:45}}),
      cells.map(([i,j],s)=>{
        const u=(i+.5)/8,v=(j+.5)/8;
        const triangle=2*(v*rows*cols+u*cols);
        return circle('pin'+k+'-'+s,0,0,7,{fill:'#182e37',stroke:'#ffffff',strokeWidth:3,
          pin:{view:id,point:{object:'sheet',triangle,weights:[1,0,0]}}});
      }),
      math('rule'+k,cx,747,formulas[k],{size:32,align:'middle'})
    ];
  });
  // At the first click, verify the analytic composition independently of
  // the piecewise linear motion between the six sampled mesh intervals.
  const expect=centers.flatMap((cx,k)=>cells.map(([i,j],s)=>({
    target:'pin'+k+'-'+s,at:[0,.17,.38,.54,.79,1],tolerance:1,
    equals:t=>{
      const x=(i+.5)/4-1,y=(j+.5)/4-1;
      const wave=k===1?0:.4*Math.sin(Math.PI*y),shear=k===0?0:.45;
      const scale=246/(3.92*Math.tan(Math.PI/8));
      return [cx+scale*(x+t*wave),cy-scale*(y+shear*x*t+shear*wave*t*t)];
    }
  })));
  return {title:'Two maps on one sheet',appearance:'auto',scenes:[{
    title:'Which coordinate does the shear use?',steps:[
      {nodes:panels(0),caption:'Pick a colored square. It starts in the same place on all three sheets.'},
      {nodes:panels(1),duration:3200,ease:'linear',expect,
        beats:Array.from({length:5},(_,i)=>({at:(i+1)/6,nodes:panels((i+1)/6)})),
        caption:'On the right the shear uses the new horizontal position, so the yellow square rises farther.'},
      {nodes:panels(1,true),duration:2400,
        caption:'Cut out the same patch of fabric from each sheet. All three colored squares stay inside.'}
    ]
  }]};
};
