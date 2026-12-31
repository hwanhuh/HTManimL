// Build with: node scripts/deck.mjs build references/recipes/edges.mjs edges.html
// A known pairing on a strip. Only the final click changes the edge masks.
export default ({view3d,mesh3d})=>{
  function pose(bend,paired=false){
    const positions=[],faces=[],cols=8;
    for(let j=0;j<=3;j++)for(let i=0;i<=cols;i++){
      const s=(i-cols/2)*.62;
      positions.push(bend?Math.sin(bend*s)/bend:s,(j-1.5)*.65,
        bend?(Math.cos(bend*s)-1)/bend:0);
      if(i&&j){
        const d=j*(cols+1)+i,a=d-cols-2;
        const loop=[a,a+1,d,d-1];
        if(paired)faces.push(loop);
        else faces.push([a,a+1,d],[a,d,d-1]);
      }
    }
    return [view3d('sheet',140,160,1320,580,{
      camera:{yaw:0,pitch:0,distance:5.25,fov:36},interactive:true,
      objects:[mesh3d('strip',{positions,faces},{
        color:'#8ed0c5',wire:'#183b44',wireWidth:3,morph:true
      })]
    })];
  }
  return {title:'Reading a mesh',appearance:'auto',scenes:[
    {title:'Which edges belong to the surface?',steps:[
      {nodes:pose(.85),caption:'The strip has 48 triangles. Follow one diagonal.'},
      {nodes:pose(0),duration:2100,beats:[.25,.5,.75].map(at=>({
        at,nodes:pose(.85*(1-at)),ease:'linear'
      })),caption:'Unrolling keeps all 48 triangles.'},
      {nodes:pose(0,true),duration:1550,caption:'Pair the two triangles in each cell. Only the 24 diagonals disappear.'}
    ]}
  ]};
};
