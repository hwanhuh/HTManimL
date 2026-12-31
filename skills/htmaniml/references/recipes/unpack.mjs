// Reindex occupied cells, preserving one box per actual sample.
export default ({box3d,view3d,math,tex})=>{
  const L=(en,ko)=>({en,ko});
  const title=L('How many tokens are in this volume?','이 공간에서 토큰은 몇 개일까?');
  const rows=['00100','01110','11111','10101','10001'];
  const cells=rows.flatMap((row,j)=>[...row].flatMap((v,i)=>v==='1'?[[i,j]]:[]));
  const color=i=>i===6?'#ee963e':'#198d85';
  const N=cells.length,space=.64;
  function view(phase){
    const objects=cells.map(([i,j],k)=>{
      // Separate each row along x first. Only then collapse its height.
      const x=phase===0?i-2:(k-(N-1)/2)*space;
      const y=phase===2?0:(2-j)*(phase===0?1:.92);
      const z=phase===0 ? .3*Math.cos(i):0;
      return box3d('voxel-'+k,[x,y,z],phase===0 ? .88:[.57,.66,.57],{color:color(k)});
    });
    return view3d('cloud',135,228,1330,490,{objects,interactive:true,
      camera:{distance:7.9,yaw:phase===0?-24:0,pitch:phase===0?18:0,fov:42},
      label:'Occupied cells in row-major order'});
  }
  const question=L('One occupied cell gives one token. Follow the orange cell.','활성 셀 하나가 토큰 하나입니다. 주황색 셀을 따라가세요.');
  const answer=L('Each cell still has its own slot. Only its coordinates changed.','모든 셀이 한 칸씩 차지합니다. 좌표만 달라졌습니다.');
  return {title,lang:'en',languages:['en','ko'],appearance:'auto',scenes:[{
    title,eyebrow:'SPARSE GRIDS    /    TOKENIZATION',subtitle:question,
    steps:[{nodes:[view(0)]},{duration:3000,beats:[{at:.58,nodes:[view(1)]}],
      nodes:[view(2),math('count',800,667,tex`N=${N}`,{size:51,align:'middle'})],
      timeline:{tracks:[{target:'cloud',channel:'objects',to:870,label:'Close the rows'},
        {target:'count',from:885,to:1230,label:'Count the tokens'}]},caption:answer,captionAt:.91}]
  }]};
};
