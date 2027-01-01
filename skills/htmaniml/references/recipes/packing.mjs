// Eight example words from Faster Inference, Fewer Bytes, slide 27.
// The dictionary is shared. Code 111 selects the next high byte in the
// escape stream. All byte labels are hexadecimal and all codes are binary.
export default ({rect,text})=>{
  const words=[0x3c80,0xbc10,0x4100,0x3d40,0x3ca0,0x4020,0xbc00,0x3b60];
  const book=[0x3c,0xbc,0x3d,0xbd,0x3b,0xbb,0x3e],escapes=[];
  const rows=words.map((word,i)=>{
    const high=word>>8,low=word&255,k=book.indexOf(high);
    const rank=k<0?escapes.push(high)-1:-1;
    return {high,low,i,rank,code:k<0?7:k};
  });
  let cursor=0;
  for(const {i,low,code} of rows){
    const high=code===7?escapes[cursor++]:book[code];
    if(((high<<8)|low)!==words[i])throw Error('Literal order changed');
  }
  const hex=v=>v.toString(16).padStart(2,'0').toUpperCase();
  const bytes=rows.length,counts=[3*bytes,8*escapes.length,8*bytes];
  const bits=counts.reduce((a,b)=>a+b,0);
  const left=355,slot=136,unit=slot/8;
  const color=['$accent','$accent2','$muted'],ys=[306,476,646];
  const label=(id,x,y,s,fill,size=28)=>text(id,x,y,s,{size,fill,align:'middle',weight:660});
  function pose(k){
    const coded=k>=1,drop=k>=2,gather=k>=3,pack=k>=4;
    const pitch=pack?3*unit:slot;
    const chip=(id,i,lane,w,value,c)=>[
      rect(id,left+i*w+3,ys[lane]-36,w-6,72,{fill:c,opacity:.15,rx:7}),
      label(id+'-v',left+(i+.5)*w,ys[lane],value,c,w<slot?20:32)
    ];
    return [
      label('high',192,ys[0],drop?'Codes':coded?'Codes + misses':'High bytes',color[0]),
      drop&&label('esc',192,ys[1],'Escapes',color[1]),
      label('low',192,ys[2],'Low bytes',color[2]),
      rows.map(({i,high,low,code,rank})=>{
        const miss=rank>=0,binary=code.toString(2).padStart(3,'0');
        return [
          chip('low'+i,i,2,slot,hex(low),color[2]),
          miss&&rect('address'+i,left+i*pitch+3,ys[0]-36,pitch-6,72,{fill:'none',stroke:color[1],strokeWidth:3,rx:7}),
          miss?chip('literal'+i,gather?rank:i,drop?1:0,slot,hex(high),color[1]):
            chip('entry'+i,i,0,pitch,coded?binary:hex(high),color[0]),
          miss&&drop&&chip('tag'+i,i,0,pitch,binary,color[1])
        ];
      }),
      pack&&counts.map((n,i)=>label('bits'+i,left+n*unit+68,ys[i],n+' bits',color[i],24))
    ];
  }
  const codeMarks=rows.flatMap(({i,rank})=>{
    const key=(rank<0?'entry':'tag')+i;
    return [key,key+'-v',...(rank<0?[]:['address'+i])];
  });
  return {title:'Where do the two missing bytes go?',appearance:'auto',scenes:[
    {title:'Which high bytes are missing from the codebook?',subtitle:'The seven common values are 3C, BC, 3D, BD, 3B, BB and 3E.',
      steps:[{nodes:pose(0)},{nodes:pose(1),duration:1550,caption:'The two orange bytes still need a place to go.'}]},
    {title:'What does 111 stand for?',subtitle:'Read each code in order. A 111 consumes the next orange byte.',steps:[
      {nodes:pose(3),duration:2650,beats:[{at:.54,nodes:pose(2),timeline:{tracks:[
        {target:['literal2','literal2-v','literal5','literal5-v'],to:880},
        {target:['tag2','tag2-v','tag5','tag5-v'],from:510,to:1170}]} }],
        timeline:{tracks:[{target:['literal2','literal2-v'],to:920},{target:['literal5','literal5-v'],from:145,to:1110}]},
        captionAt:.9,caption:'41 comes before 40 because it appeared first.',
        expect:[{target:'literal2-v',at:[.3,.54,.8,1],equals:'41'},{target:'tag5-v',equals:'111'}]},
      {nodes:pose(4),duration:2350,timeline:{tracks:[
        {target:['bits0','bits1','bits2'],from:1450,to:1810,stagger:80},
        {target:codeMarks,to:1420}]},
        captionAt:.87,caption:counts.join(' + ')+' = '+bits+' bits. The payload uses '+bits/8+' bytes, excluding shared metadata.',
        expect:counts.map((n,i)=>({target:'bits'+i,equals:n+' bits'}))},
      {nodes:pose(0),duration:3950,beats:[{at:.28,nodes:pose(3)},{at:.55,nodes:pose(2)},{at:.79,nodes:pose(1)}],
        captionAt:.9,caption:'Each high byte rejoins its original low byte.'}
    ]}
  ]};
};
