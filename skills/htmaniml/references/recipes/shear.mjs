// A shear is affine in the travel parameter. Interpolating two packed
// buffers therefore gives the exact path of each sample, up to float32.
export default ({view3d,points3d,vectors3d,rod3d,sphere3d,text,numberText,line,expr})=>{
  const {add,sub,mul,hypot,y}=expr;
  const bottom=[1,-1,1],top=[1,1,1];
  const derive={
    shift:['s',0,0],aim:mul(.5,'shift'),corner:add(top,'shift'),foot:add(bottom,'shift'),
    height:sub(y('corner'),y('foot')),edge:hypot('height','s'),volume:mul(4,'height')
  };
  const frame=[];
  const rim=[[-1,-1],[1,-1],[1,1],[-1,1]];
  for(const [i,[x,z]] of rim.entries()){
    const [u,v]=rim[(i+1)%4];
    for(const h of [-1,1]){
      const a=[x,h,z],b=[u,h,v];
      frame.push(rod3d('rim'+h+'/'+i,a,b,.014,{color:'$muted',
        ...(h>0?{bind:{from:add(a,'shift'),to:add(b,'shift')}}:{})}));
    }
    if(i!==2)frame.push(rod3d('side'+i,[x,-1,z],[x,1,z],.014,
      {color:'$muted',bind:{to:add([x,1,z],'shift')}}));
  }
  const points=Array.from({length:7**3},(_,i)=>[(i%7)/3-1,Math.floor(i/7)%7/3-1,Math.floor(i/49)/3-1]);
  const origins=Array.from({length:6},(_,i)=>[-1,(i+1)/3-1,1.02]);
  const note=(id,h,value,fill)=>text(id,1050,h,value,{size:28,weight:620,fill});
  const reading=(id,h,fill)=>numberText(id,1050,h,0,{size:58,weight:700,precision:2,fill,bind:{number:id}});
  function pose(s,measure=false){
    const shear=([x,y,z])=>[x+(y+1)*s/2,y,z];
    return {params:{s},nodes:[
      view3d('solid',60,214,930,565,{interactive:true,label:'A cube made of seven sliding layers',
        camera:{yaw:measure?0:26,pitch:measure?0:18,distance:measure?5.8:6.6,fov:36,bind:{target:'aim'}},
        objects:[
          points3d('layers',points.map(shear),{size:4.5,color:'$muted'}),
          vectors3d('travel',origins,origins.map(shear),{width:3.8,color:'$accent'}),
          frame,
          rod3d('edge',bottom,top,.026,{color:'$accent2',bind:{to:'corner'}}),
          sphere3d('corner',top,.066,{color:'$accent2',bind:{position:'corner'}}),
          measure&&rod3d('height',bottom,top,.022,{color:'$accent',bind:{from:'foot',to:'corner'}}),
          measure&&rod3d('extension',bottom,[2,-1,1],.01,{color:'$accent',bind:{to:'foot'}})
        ]}),
      note('edgeLabel',285,'Side edge','$accent2'),reading('edge',350,'$accent2'),
      note('heightLabel',438,'Vertical height','$accent'),reading('height',503,'$accent'),
      line('rule',1050,575,1460,575,{stroke:'$line',strokeWidth:2}),
      measure&&note('volumeLabel',635,'Base area × height','$ink'),
      measure&&numberText('volume',1050,702,0,{prefix:'4 × 2 = ',size:54,weight:700,bind:{number:'volume'}})
    ]};
  }
  return {title:'Shearing a cube',appearance:'auto',scenes:[{
    title:'Does a leaning cube keep its volume?',derive,
    subtitle:'Slide each horizontal layer in proportion to its height.',
    steps:[
      {...pose(0),caption:'All twelve edges start at length 2.'},
      {...pose(1.5),duration:2600,ease:'linear',caption:'The side edge gets longer. What happens to the height?',
        expect:[{target:'edge',at:[.2,.5,.8,1],equals:t=>Math.sqrt(4+2.25*t*t),tolerance:.005},
          {target:'height',at:[.2,.5,.8,1],equals:2}]},
      {...pose(1.5,true),duration:1800,captionAt:.75,
        caption:'The base still covers 4 square units. The height stays at 2, so the volume stays at 8 cubic units.',
        expect:[{target:'volume',contains:'4 × 2 = 8'},{target:'edge',equals:2.5}]}
    ]
  }]};
};
