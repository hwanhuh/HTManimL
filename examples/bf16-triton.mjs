// A worked version of Hwan Heo's Faster Inference, Fewer Bytes, slides 25–30.
// The eight-word excerpt and codebook follow the talk. The surrounding words
// form a teaching tensor. The CPU reference below runs when building the deck.
import {readFileSync} from 'node:fs';
const asset=name=>new URL('./'+name,import.meta.url);
const tr=(en,ko)=>({en,ko});
const row=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const bits=(x,n)=>x.toString(2).padStart(n,'0');
const hex=x=>x.toString(16).padStart(2,'0').toUpperCase();
const K=[0x3C,0xBC,0x3D,0xBD,0x3B,0xBB,0x3E], N=256;
const excerpt=[0x3C80,0xBC10,0x4100,0x3D40,0x3CA0,0x4020,0xBC00,0x3B60];
const extra=new Map([[260,0xc1],[307,0x42],[421,0x39],[671,0xbe]]);
const words=row(3*N,i=>excerpt[i]??(((extra.get(i)??K[i%7])<<8)|(i*37&255)));
const len=words.length, codes=new Uint8Array(len*3/8),low=[],escapes=[],offsets=[];
const count=Array(256).fill(0);
words.forEach((w,i)=>{
  if(i%N===0)offsets.push(escapes.length);
  const high=w>>>8, idx=K.indexOf(high), code=idx<0?7:idx;
  count[high]++;
  if(idx<0)escapes.push(high);
  low.push(w&255);
  // Codes occupy consecutive 3-bit slots. This illustration packs LSB first.
  const start=i*3, byte=start>>>3,shift=start&7;
  codes[byte]|=code<<shift;
  if(shift>5)codes[byte+1]|=code>>>(8-shift);
});
const codeAt=i=>((codes[i*3>>>3]|(codes[(i*3>>>3)+1]??0)<<8)>>>((i*3)&7))&7;
const blockSizes=offsets.map((o,i)=>(offsets[i+1]??escapes.length)-o);
const mockDecode=b=>{
  // One Triton program can obtain the exclusive ranks with a prefix sum.
  // Sequential reference implementation of that block-local indexing.
  let rank=0;
  return row(N,lane=>{
    const i=b*N+lane,code=codeAt(i);
    const high=code===7?escapes[offsets[b]+rank++]:K[code];
    return (high<<8)|low[i];
  });
};
const restored=offsets.flatMap((_,b)=>mockDecode(b));
const sampleCodes=excerpt.map((_,i)=>codeAt(i));
const hits=sampleCodes.map((c,i)=>c===7?i:-1).filter(i=>i>=0);
const codeBits=sampleCodes.length*3, escapeBits=hits.length*8, lowBits=excerpt.length*8;
const sampleBits=codeBits+escapeBits+lowBits, sampleBytes=sampleBits/8;
if(restored.some((w,i)=>w!==words[i])||K.some(v=>count[v]<count.slice().sort((a,b)=>b-a)[6])||
  sampleCodes.join()!=='0,1,7,2,0,7,1,4'||offsets.join()!=='0,2,5'||blockSizes.join()!=='2,3,1'||sampleBytes!==13)
  throw Error('K7 byte stream, lookup or block index mismatch');

export default function({rect,line,polyline,text,math,tex,circle,bridge}){
  const ink='$ink',muted='$muted',paper='$bg',edge='$line',panel='$surface';
  const jade='$accent',amber='$accent2',blue='#3d74b5',soft='#e3f5f0',warm='#fff1e4',sky='#e7f0fd';
  const appearance={'$accent':['#057b64','#69e1be'],'$accent2':['#ae4f0b','#ffb072'],
    [blue]:['#285da4','#95bfff'],[soft]:['#e3f5f0','#143d36'],[warm]:['#fff1e4','#442a1f'],[sky]:['#e7f0fd','#1e314d']};
  const mid={align:'middle'};
  const txt=(id,x,y,v,size=27,fill=ink,opt={})=>text(id,x,y,v,{...mid,size,fill,weight:610,...opt});
  const label=(id,x,y,v,c=muted,sz=24)=>txt(id,x,y,v,sz,c,{weight:690,tracking:.35});
  const mono=(id,x,y,v,size=31,c=ink)=>txt(id,x,y,v,size,c,{font:'mono',weight:640});
  const box=(id,x,y,w,h,fill=panel,stroke='none',more={})=>
    rect(id,x-w/2,y-h/2,w,h,{rx:11,fill,stroke,strokeWidth:2,...more});
  const chip=(id,x,y,w,h,v,col=ink,bg=panel,sz=30,stroke='none')=>[
    box(id,x,y,w,h,bg,stroke),mono(id+'-v',x,y,v,sz,col)];
  const eq=(id,x,y,v,sz=42,c=ink)=>math(id,x,y,v,{...mid,size:sz,fill:c});
  const arrow=(id,a,b,c=muted,more={})=>polyline(id,[a,b],{stroke:c,fill:'none',strokeWidth:3,arrow:true,...more});
  const phase=(at,nodes)=>({at,nodes});
  const pack=tr('LOSSLESS BF16','BF16 무손실 압축');
  const decode=tr('TRITON DECODE','Triton 복원');
  const bitPos=i=>800+(i-7.5)*82;
  const x=i=>409+141*i;
  const byte=(i,c)=>c===0?hex(words[i]>>8):hex(low[i]);
  const byteRow=(which,y,i)=>chip((which?'lo':'hi')+i,x(i),y,118,68,byte(i,which),
    which?blue:jade,which?sky:soft,33);
  function bitStrip(cut,y=424,h=100,size=44){
    const binary=bits(words[0],16);
    return row(16,i=>{
      const cx=bitPos(i)+(cut?(i<8?-34:34):0);
      const c=cut?(i<8?jade:blue):i===0?amber:i<9?jade:blue;
      const bg=c===amber?warm:c===jade?soft:sky;
      return [box('bit'+i,cx,y,71,h,bg,i===8?c:'none',{rx:9}),
        mono('bit-v'+i,cx,y,binary[i],size,c)];
    });
  }
  function split(mode){
    const cut=mode>0;
    return [
      label('word-title',800,274,tr('One BF16 weight','BF16 가중치 하나'),ink,32),
      bitStrip(cut),
      !cut&&[label('sign',bitPos(0),532,tr('Sign','부호'),amber),
        label('expo',(bitPos(1)+bitPos(8))/2,532,tr('8 exponent bits','지수 8비트'),jade,29),
        label('frac',bitPos(12),532,tr('7 fraction bits','소수부 7비트'),blue,29),
        eq('field-equation',800,679,tex`1+8+7=16`,49)],
      cut&&[label('high-name',438,531,tr('High byte','상위 바이트'),jade,30),
        label('low-name',1162,531,tr('Low byte','하위 바이트'),blue,30),
        chip('hi0',438,647,134,78,'3C',jade,soft,40),chip('lo0',1162,647,134,78,'80',blue,sky,40),
        line('seam',800,331,800,543,{stroke:muted,strokeWidth:2,dash:'7 8'})]
    ];
  }
  // First preserve the column order. Only the high bytes can change tracks.
  const table=(match=false)=>[
    label('key-name',194,650,tr('Codebook','코드북'),muted),
    row(8,i=>[chip('key'+i,x(i),626,112,54,i===7?'ESC':hex(K[i]),i===7?amber:jade,i===7?warm:soft,27),
      mono('key-bin'+i,x(i),697,bits(i,3),28,i===7?amber:ink)]),
    match&&hits.map(i=>box('match'+i,x(i),345,119,68,'none',amber))
  ];
  function arrayView(s){
    const matched=s===2;
    return [
      row(8,i=>[mono('index'+i,x(i),261,String(i),22,muted),
        matched&&hits.includes(i)?chip('hi'+i,x(i),345,118,68,byte(i,0),amber,warm,33):byteRow(0,345,i),
        byteRow(1,449,i)]),
      label('row-high',194,345,tr('High byte','상위 바이트'),jade,26),
      label('row-low',194,449,tr('Low byte','하위 바이트'),blue,26),
      s===0?eq('raw',800,652,tex`8\times 16=128\ \mathrm{bits}`,44):table(matched)
    ];
  }
  // Use the same chip for each common byte and its replacement code.
  // A miss keeps its identity on the lower row. Its outline stays behind
  // to become the sentinel. Only the packed pose has a common bit scale.
  function streams(s){
    const tally=s===2,back=s>=3,done=s===4,lookup=s===-1;
    const codeY=313,literalY=463,lowY=608,unit=17,left=350;
    const packed=(i,n)=>left+(i+.5)*n*unit;
    const exX=j=>tally?packed(j,8):back||s===0?x(hits[j]):x(j);
    const width=n=>tally?unit*n-3:118;

    return [
      row(8,i=>{
        const miss=hits.includes(i),tag=miss?'tag'+i:'hi'+i;
        const cx=tally?packed(i,3):x(i);
        return [
          !tally&&mono('index'+i,x(i),done?261:244,String(i),22,muted),
          !done&&!(lookup&&miss)&&chip(tag,cx,codeY,width(3),68,bits(sampleCodes[i],3),
            miss?amber:jade,miss?warm:soft,tally?21:30),
          chip('lo'+i,tally?packed(i,8):x(i),done?449:lowY,width(8),68,byte(i,1),blue,sky,33),
          (done||lookup&&miss)&&chip('hi'+i,x(i),done?345:codeY,118,68,byte(i,0),miss?amber:jade,miss?warm:soft,33)];
      }),
      label('row-low',194,done?449:lowY,tr('Low byte','하위 바이트'),blue,26),
      label('row-high',194,done?345:codeY,done||lookup?tr('High byte','상위 바이트'):tr('3-bit code','3비트 코드'),jade,26),
      !done&&!lookup&&label('row-esc',194,literalY,tr('Escapes','예외 바이트'),amber,26),
      !done&&hits.map((i,j)=>[
        !back&&box('match'+i,tally?packed(i,3):x(i),codeY,width(3),68,'none',amber),
        back&&arrow('return'+j,[x(i),414],[x(i),365],amber),
        !lookup&&chip('hi'+i,exX(j),literalY,width(8),68,hex(escapes[j]),amber,warm,33)]),
      tally&&[
        mono('code-size',884,codeY,codeBits+' bits',27,jade),
        mono('esc-size',734,literalY,escapeBits+' bits',27,amber),
        mono('low-size',1506,lowY,lowBits+' bits',23,blue)],
      s===1&&label('esc-note',932,463,tr('First miss, first byte.','예외는 원래 순서대로 저장합니다.'),muted,27),
      tally&&[eq('payload',800,737,tex`\underbrace{${sampleCodes.length}\times 3}_{${codeBits}}+\underbrace{${hits.length}\times 8}_{${escapeBits}}+\underbrace{${excerpt.length}\times 8}_{${lowBits}}=${sampleBits}\ \mathrm{bits}`,39),
        chip('total',1314,463,260,65,sampleBytes+' / '+excerpt.length*2+' B',ink,panel,30,edge)],
      back&&!done&&label('return-note',800,737,tr('111 reads the next escape. Every other code indexes the codebook.','111은 다음 예외를 읽고, 나머지 코드는 코드북을 참조합니다.'),muted,27),
      done&&[row(8,i=>mono('decoded'+i,x(i),594,hex(restored[i]),27,ink)),
        label('word-bytes',194,594,'BF16',muted,27),
        label('equality',800,726,tr('All 128 bits match the input.','원래의 128비트와 모두 일치합니다.'),jade,33)]
    ];
  }

  // The three examples have identical fixed-size streams but variable escapes.
  const bx=b=>342+458*b;
  const escX=(b,j)=>bx(b)+(j-(blockSizes[b]-1)/2)*86;
  const packedX=i=>800+(i-(escapes.length-1)/2)*132;
  const escapeId=k=>k<hits.length?'hi'+hits[k]:'escape'+k;
  const bn=(b,y)=>label('block'+b,bx(b),y,tr('Block '+b,'블록 '+b),ink,30);
  const denseIds=['denseA','denseB','denseC'];
  const tile=(b,cx,cy,w=376,h=73,active=false,filled=true)=>[
    box(denseIds[b],cx,cy,w,h,filled?active?soft:sky:'none',filled?active?jade:blue:edge,{dash:filled?undefined:'7 8'}),
    filled&&txt(denseIds[b]+'-v',cx,cy,'256 BF16',w>300?30:24,active?jade:blue,{font:'mono'})];
  function blocks(s){
    const gathered=s===1||s===2, indexed=s>=2, unpack=s>=3,output=s===4;
    return [
      row(3,b=>[bn(b,270),
        chip('code-block'+b,bx(b),351,376,49,tr('Codes   96 B','코드   96 B'),jade,soft,24),
        chip('low-block'+b,bx(b),411,376,49,tr('Low    256 B','하위   256 B'),blue,sky,24),
        !unpack&&label('miss'+b,bx(b),479,tr(blockSizes[b]+' escape'+(b===2?'':'s'),'예외 '+blockSizes[b]+'개'),amber,25),
        indexed&&mono('offset'+b,bx(b),unpack?478:544,'offset = '+offsets[b],27,amber),
        s===2&&arrow('start-'+b,[bx(b),574],[packedX(offsets[b]),640],amber),
        unpack&&arrow('consume'+b,[bx(b),626],[bx(b),678],jade,{draw:output?1:0}),
        unpack&&tile(b,bx(b),730,376,73,false,output)]),
      row(3,b=>row(blockSizes[b],j=>{
        const k=offsets[b]+j,px=gathered?packedX(k):escX(b,j),py=gathered?682:unpack?561:586;
        const id=escapeId(k);
        return [chip(id,px,py,gathered?115:76,60,hex(escapes[k]),amber,warm,28,
          indexed&&j===0?amber:'none'),
          s>0&&mono('absolute'+k,px,py+51,String(k),22,s===1&&b===2?amber:muted)];
      })),
      s===0&&label('half',800,735,tr('Count from zero. Where does block 2 start?', '0부터 세면 블록 2는 몇 번에서 시작할까요?'),muted,28),
      // Count the two preceding spans before identifying the next address.
      s===1&&[row(2,b=>{
        const a=packedX(offsets[b])-57,z=packedX(offsets[b+1]-1)+57;
        return [polyline('span'+b,[[a,635],[a,619],[z,619],[z,635]],{stroke:amber,strokeWidth:3,fill:'none'}),
          mono('span-count'+b,(a+z)/2,592,blockSizes[b]+' B',24,amber)];
      }),box('target-offset',packedX(offsets[2]),682,115,60,'none',amber),
        eq('starts',800,536,tex`o_2=${blockSizes[0]}+${blockSizes[1]}=${offsets[2]}`,41,amber)]
    ];
  }
  const layerY=k=>363+k*126;
  function pipeline(layer,state){
    const working=state===1||state===2, ready=state===2;
    const y=layerY(layer);
    // A compressed source remains resident while only its temporary copy moves.
    const labelAt=(id,x,v)=>label(id,x,254,v,muted,25);
    return [
      labelAt('resident',296,tr('Packed on GPU','GPU 상주 압축본')),
      labelAt('triton',788,tr('Triton programs','Triton 프로그램')),
      labelAt('scratch',1280,tr('One BF16 buffer','BF16 버퍼 하나')),
      row(3,k=>[box('linear'+k,296,layerY(k),362,89,k===layer&&state!==5?soft:panel,k===layer&&state!==5?jade:edge),
        txt('linear-name'+k,296,layerY(k),'Linear '+(k+1)+'   ·   K7',30,k===layer&&state!==5?jade:muted),
        box('worker-bg'+k,788,layerY(k),302,89,working?soft:panel,working?jade:edge),
        label('block'+k,788,layerY(k),tr('Block '+k,'블록 '+k),working?jade:muted,28),
        tile(k,1280,layerY(k),340,89,ready,ready||state===3)]),
      box('buffer',1280,489,384,390,'none',edge,{rx:22}),
      row(3,k=>[
        polyline('fan'+k,[[482,y],[546,y],[574,layerY(k)],[625,layerY(k)]],{stroke:jade,strokeWidth:3,
          arrow:true,draw:working?1:0,fill:'none'}),
        arrow('consume'+k,[949,layerY(k)],[1093,layerY(k)],blue,{draw:ready?1:0})]),
      working&&state===1&&row(3,k=>circle('cursor'+k,0,0,7,{follow:'fan'+k,fill:jade})),
      state===3&&[arrow('gemm-in',[1280,692],[1280,719],jade),chip('gemm',1280,756,340,59,'GEMM',jade,soft,28)],
      (state===0||state===4)&&txt('status',788,740,state===0?
        tr('The buffer starts empty.','복원 버퍼는 비어 있습니다.'):
        tr('The next layer can reuse this space.','다음 층이 이 공간을 다시 쓸 수 있습니다.'),27,muted),
      ready&&eq('check-buffer',765,738,tex`3\times 256\times 2=1536\ \mathrm{B}`,36),
      state===5&&eq('peak',800,740,tex`B_{\mathrm{scratch}}=\max_{\ell}\,|W_{\ell}|_{\mathrm{bytes}}=1536\ \mathrm{B}`,39,jade),
      state===3&&eq('multiply',665,738,tex`Y=XW_{${layer+1}}^{\mathsf T}`,42)
    ];
  }
  const sliding=(target,from,to,stagger,label)=>({target,from,to:to-(Array.isArray(target)?target.length-1:0)*stagger,stagger,label});
  const lag=(tracks)=>({tracks});
  // Carry the original 16 bits above their two decoded bytes. The
  // remaining columns fill in as the strip gives way to the indices.
  const firstColumn=bridge({nodes:split(1)},{nodes:arrayView(0)},{
    duration:2100,beats:[{at:.52,nodes:bitStrip(true,257,54,29),
      take:['row-high','row-low','hi0','hi0-v','lo0','lo0-v'],
      timeline:lag([{target:['high-name','low-name','word-title','seam'],to:275},
        {target:['hi0','hi0-v','lo0','lo0-v'],label:'Stack the first two bytes'}])}],
    timeline:lag([
      ...row(7,j=>({target:['hi','lo'].flatMap(prefix=>[prefix+(j+1),prefix+(j+1)+'-v']),
        from:35+j*65,to:430+j*65,label:'Read the next word'})),
      sliding(row(8,i=>'index'+i),395,940,38,'Index the eight words')])
  });
  // Keep the eight reconstructed words below their two exception bytes
  // until the fixed-size streams are legible. Then gather both exceptions
  // into block 0 before revealing the variable lengths of the other blocks.
  const sharedBytes=hits.flatMap(i=>['hi'+i,'hi'+i+'-v']);
  const fixedStreams=prefix=>row(3,b=>[prefix+b,prefix+b+'-v']).flat();
  const threeBlocks=bridge({nodes:streams(4)},{nodes:blocks(0)},{
    duration:2300,beats:[{at:.5,
      keep:['word-bytes','equality',...row(8,i=>'decoded'+i)],
      take:[...row(3,b=>'block'+b),...fixedStreams('code-block'),...fixedStreams('low-block')],
      nodes:hits.map(i=>[
        line('word-link'+i,x(i),542,x(i),571,{stroke:amber,strokeWidth:2.5}),
        chip('hi'+i,x(i),508,96,60,byte(i,0),amber,warm,30)]),
      timeline:lag([
        {target:sharedBytes,from:235,to:825,label:'Keep the two exceptions'},
        {target:row(3,i=>'block'+i),from:335,to:790},
        {target:fixedStreams('code-block'),from:675,to:1040},
        {target:fixedStreams('low-block'),from:755,to:1150}])}],
    timeline:lag([{target:hits.map(i=>'word-link'+i),to:155},
      {target:sharedBytes,from:120,to:870,label:'Gather the first two exceptions'}])
  });
  const sumCheck=[{target:'hi2-v',equals:'41'},{target:'hi5-v',equals:'40'}];
  const pCaption=tr('K7 codes the seven most frequent high bytes in the tensor. Which columns need ESC?',
    '텐서 전체에서 가장 자주 나오는 상위 바이트 일곱 개입니다. 어떤 열이 예외일까요?');
  return {title:tr('Lossless BF16 on the GPU','GPU에서 BF16 무손실 압축 풀기'),
    languages:['en','ko'],lang:'en',appearance,
    theme:{font:'"K7 KR", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'},
    fonts:[{family:'K7 KR',src:asset('k7-ko.ttf'),weight:[100,900],license:readFileSync(asset('OFL.txt'),'utf8')}],
    scenes:[
      {id:'bytes',eyebrow:pack,title:tr('Which eight bits can we compress?','어느 여덟 비트를 압축할까?'),
        subtitle:tr('The exponent spans both bytes. Watch its last bit.','지수는 두 바이트에 걸쳐 있습니다. 마지막 지수 비트를 따라가 보세요.'),
        steps:[
          {nodes:split(0),caption:tr('A BF16 number stores a sign, an exponent and a fraction.','BF16은 부호, 지수, 소수부를 담습니다.'),
            expect:[{target:'bit-v8',equals:'1'}]},
          {duration:2050,nodes:split(1),
            timeline:lag([
              {target:row(16,i=>['bit'+i,'bit-v'+i]).flat(),to:1110,label:'Split between bits seven and eight'},
              {target:['seam','high-name','low-name'],from:520,to:1190},
              sliding(['hi0','lo0','hi0-v','lo0-v'],1050,1820,0,'Read both bytes')]),captionAt:.84,
            caption:tr('The low byte keeps that last exponent bit and all seven fraction bits.','마지막 지수 비트와 소수부 7비트는 모두 하위 바이트에 남깁니다.'),
            expect:[{target:'hi0-v',equals:'3C'},{target:'lo0-v',equals:'80'}]}]},
      {id:'lookup',eyebrow:pack,title:tr('A 3-bit code for each common high byte','자주 나오는 일곱 값을 3비트에 담기'),
        subtitle:tr('Read each column as one BF16 word. The byte values are hexadecimal.','한 열이 BF16 가중치 하나입니다. 바이트는 16진수로 표시합니다.'),
        steps:[
          {...firstColumn,caption:tr('These eight weights start with 3C80. Which high bytes repeat?','첫 열은 방금 본 값입니다. 어떤 상위 바이트가 반복되나요?'),
            expect:[...sumCheck,{target:'bit-v8',at:.42,equals:'1'},{target:'row-low',at:.52}]},
          {duration:1800,nodes:arrayView(1),caption:pCaption,captionAt:.74,
            timeline:lag([sliding(row(8,i=>'key-bin'+i),280,1670,98,'Assign a code')])},
          {duration:1350,nodes:arrayView(2),captionAt:.74,
            timeline:lag(hits.map((i,k)=>({target:['match'+i,'hi'+i,'hi'+i+'-v'],from:k*345,to:530+k*345,label:'Find the missing entry'}))),
            caption:tr('41 and 40 have no entry. Reserve 111 for these exceptions.','41과 40은 코드북에 없습니다. 111을 이런 예외에 배정합니다.'),
            expect:[{target:'key-bin7',equals:'111'},...sumCheck]}]},
      {id:'streams',eyebrow:pack,title:tr('What does a codebook miss cost?','코드북에 없는 값은 얼마나 비쌀까?'),
        subtitle:tr('Keep every low byte. Store the original high byte only when the code is 111.','하위 바이트는 모두 보관합니다. 코드가 111일 때만 원래 상위 바이트를 따로 저장합니다.'),
        steps:[
          {duration:3800,nodes:streams(1),captionAt:.86,
            beats:[
              {at:.38,nodes:streams(-1),timeline:lag([
                ...row(8,i=>i).filter(i=>!hits.includes(i)).map((i,k)=>({
                  target:'hi'+i+'-v',from:230+95*k,to:760+95*k,label:'Replace a common byte'}))
              ])},
              {at:.68,nodes:streams(0),timeline:lag([
                ...hits.flatMap((i,k)=>[
                  {target:['hi'+i,'hi'+i+'-v'],from:95*k,to:740+95*k,label:'Keep the literal'},
                  {target:['tag'+i,'tag'+i+'-v'],from:365+95*k,to:920+95*k,label:'Leave 111 in its column'}])
              ])}],
            timeline:lag([
              ...hits.map((i,k)=>({target:['hi'+i,'hi'+i+'-v'],from:k*145,to:865+k*145,label:'Compact in encounter order'})),
              sliding('esc-note',885,1190,0,'Read the order')]),
            caption:tr('Eight 3-bit codes and two extra bytes. With the low bytes, will this fit in 16 bytes?', '3비트 코드 8개와 예외 2바이트입니다. 하위 바이트를 합해도 16바이트보다 작을까요?'),
            expect:[...sumCheck,{target:'tag2-v',equals:'111'},{target:'tag5-v',equals:'111'}]},
          {duration:2900,nodes:streams(2),captionAt:.89,
            timeline:lag([
              ...row(8,i=>{
                const key=hits.includes(i)?'tag'+i:'hi'+i;
                return {target:[key,key+'-v',...(hits.includes(i)?['match'+i]:[])],from:90,to:1590,label:'Pack three bits per code'};
              }),
              ...hits.map(i=>({target:['hi'+i,'hi'+i+'-v'],from:220,to:1590,label:'Keep both escapes'})),
              ...row(8,i=>({target:['lo'+i,'lo'+i+'-v'],from:360,to:1590,label:'Keep eight bits per low byte'})),
              {target:['code-size','esc-size','low-size'],from:1590,to:1880,stagger:80,label:'Read lengths at a common scale'},
              {target:'payload',from:2040,to:2300,label:'Count the payload'},
              {target:['total','total-v'],from:2300,to:2580,label:'Compare with sixteen bytes'}
            ]),
            caption:tr('The payload takes 13 bytes instead of 16. This excludes the shared codebook and block offsets.',
              '이 여덟 값의 데이터는 16바이트에서 13바이트로 줄었습니다. 공통 코드북과 블록 오프셋은 제외한 값입니다.'),
            expect:[{target:'total-v',equals:'13 / 16 B',after:'payload'},{target:'payload',contains:'104',after:'low-size'},
              {target:'code-size',equals:'24 bits'},{target:'esc-size',equals:'16 bits'},{target:'low-size',equals:'64 bits'}]},
          {duration:2990,nodes:streams(3),captionAt:.86,
            beats:[{at:.49,nodes:streams(1),timeline:lag([
              {target:['payload','total','total-v','code-size','esc-size','low-size'],to:310,label:'Clear the bit scale'},
              {target:'esc-note',from:1070,to:1440}])}],
            timeline:lag([
              ...hits.map((i,k)=>({target:['hi'+i,'hi'+i+'-v'],from:0,to:800+k*90,label:'Return the literal to its column'})),
              sliding(['return0','return1'],825,1500,300,'Follow each escape'),
              {target:'return-note',from:1080,to:1470}]),
            expect:[{target:'hi2',at:.49,equals:[409,463]},{target:'hi5',at:.49,equals:[550,463]},
              {target:'hi2',equals:[691,463]},{target:'hi5',equals:[1114,463]},{target:'return1',after:'return0'}],
            caption:tr('The first 111 takes 41. The next takes 40.','첫 번째 111이 41을 가져가고, 다음 111이 40을 가져갑니다.')},
          {duration:2180,nodes:streams(4),captionAt:.89,
            timeline:lag([
              {target:hits.flatMap((i,j)=>['tag'+i,'tag'+i+'-v','return'+j]),to:280,label:'Release both escape codes'},
              {target:row(8,i=>['hi'+i,'hi'+i+'-v','lo'+i,'lo'+i+'-v']).flat(),from:195,to:1020,label:'Rejoin high and low bytes'},
              {target:['row-high','row-low'],from:195,to:1020},
              sliding(row(8,i=>'decoded'+i),950,1600,48,'Reassemble the words'),
              {target:'equality',from:1620,to:1940,label:'Verify all 128 bits'}]),
            caption:tr('Every high byte rejoins its original low byte. The first word is 3C80 again.','모든 상위 바이트가 원래 하위 바이트와 만납니다. 첫 값은 다시 3C80입니다.'),
            expect:[{target:'hi2',equals:[691,345]},{target:'lo5',equals:[1114,449]},{target:'decoded0',equals:'3C80'},{target:'decoded2',equals:'4100'},{target:'decoded5',equals:'4020'},
              {target:'equality',at:.65,visible:false},{target:'equality',after:'decoded7'},{target:'@caption',after:'equality'}]}]},
      {id:'parallel',eyebrow:decode,title:tr('Can block 2 start without blocks 0 and 1?','블록 2가 앞 블록을 기다리지 않으려면?'),
        subtitle:tr('Each 111 code reads one orange byte. The layer has three blocks of 256 weights.',
          '111 코드마다 주황색 바이트 하나를 읽습니다. 가중치 256개씩 세 블록을 복원합니다.'),
        steps:[
          {...threeBlocks,caption:tr('Codes and low bytes have fixed sizes. The orange stream has no fixed stride.',
            '코드와 하위 바이트의 크기는 고정입니다. 주황색 예외 스트림만 블록마다 길이가 다릅니다.'),
            expect:[...sumCheck,{target:'decoded2',at:.5,equals:'4100'},{target:'decoded5',at:.5,equals:'4020'},
              {target:'block0',at:.5},{target:'code-block0-v',at:.5}]},
          {duration:2650,nodes:blocks(1),captionAt:.87,
            timeline:lag([
              {target:'half',to:270},
              {target:escapes.flatMap((_,k)=>[escapeId(k),escapeId(k)+'-v']),to:1060,label:'Gather escapes in block order'},
              ...row(2,b=>({target:['span'+b,'span-count'+b,...row(blockSizes[b],j=>'absolute'+(offsets[b]+j))],
                from:1080+300*b,to:1420+300*b,label:'Count block '+b})),
              sliding('starts',1740,2060,0,'Add the two lengths'),
              {target:['target-offset','absolute'+offsets[2]],from:2060,to:2330,label:'The next free address'}]),
            caption:tr('Blocks 0 and 1 use five escapes. Block 2 needs byte number 5, counting from zero.','앞의 두 블록이 예외 다섯 개를 씁니다. 0부터 세면 블록 2는 인덱스 5에서 시작합니다.'),
            expect:[{target:'starts',contains:'2+3=5',after:'span-count1'},{target:'absolute5',at:.69,visible:false},
              {target:'absolute5',equals:'5',after:'starts'},{target:'@caption',after:'absolute5'}]},
          {duration:2000,nodes:blocks(2),captionAt:.85,
            timeline:lag([{target:['starts','span0','span1','span-count0','span-count1','target-offset'],to:320},
              {target:row(3,b=>'offset'+b),from:345,to:870,stagger:100},
              sliding(row(3,i=>'start-'+i),900,1850,160,'Store each starting address')]),
            caption:tr('Save these three offsets when packing. No program needs to scan an earlier block.','압축할 때 시작 위치를 기록하면 복원할 때 앞 블록을 훑지 않아도 됩니다.'),
            expect:offsets.map((o,b)=>({target:'offset'+b,equals:'offset = '+o}))},
          {duration:1900,nodes:blocks(3),captionAt:.8,
            timeline:lag([{target:row(3,b=>'start-'+b),to:310},
              {target:escapes.flatMap((_,k)=>[escapeId(k),escapeId(k)+'-v','absolute'+k]),from:315,to:1510,label:'Read disjoint slices'}]),
            caption:tr('Each Triton program starts at its own offset and counts 111 codes locally.',
            '각 Triton 프로그램은 자기 오프셋에서 출발해 블록 안의 111만 셉니다.')},
          {duration:1800,nodes:blocks(4),captionAt:.87,
            timeline:lag([
              {target:row(3,b=>'consume'+b),channel:'draw',to:775,label:'Decode in parallel'},
              sliding(denseIds.flatMap(id=>[id,id+'-v']),770,1470,0,'Restore all three blocks')]),
            caption:tr('Each program reconstructs 256 BF16 weights. The layer is ready for a matrix multiply.',
              '각 프로그램이 BF16 가중치 256개를 복원합니다. 이제 이 층의 행렬 곱을 계산할 수 있습니다.'),
            expect:denseIds.map((id,b)=>({target:id+'-v',equals:'256 BF16',afterDraw:'consume'+b}))}]},
      {id:'inference',eyebrow:decode,title:tr('How many layers have to be dense at once?','몇 개 층을 동시에 복원해야 할까?'),
        subtitle:tr('Three equal-sized Linear layers. Keep every packed copy on the GPU.','같은 크기의 선형층 세 개입니다. 압축한 가중치는 모두 GPU에 둡니다.'),
        steps:[
          // First give each decoded block its final height, then slide
          // it into the shared buffer. No block passes through another.
          {duration:3100,nodes:pipeline(0,2),captionAt:.88,
            beats:[{at:.43,nodes:row(3,b=>tile(b,bx(b),layerY(b),340,89,true)),
              timeline:lag([{target:denseIds.flatMap(id=>[id,id+'-v']),from:310,to:1280,label:'Keep the three decoded blocks'}])}],
            timeline:lag([
              {target:denseIds.flatMap(id=>[id,id+'-v']),to:910,label:'Stack the blocks in one buffer'},
              {target:['buffer','scratch'],from:475,to:1040},
              {target:row(3,b=>['worker-bg'+b,'block'+b,'fan'+b,'consume'+b]).flat(),from:850,to:1290},
              {target:'check-buffer',from:1300,to:1640,label:'Count three decoded blocks'}]),
            caption:tr('The three blocks we just decoded fill one temporary weight buffer.','방금 복원한 세 블록이 임시 가중치 버퍼 하나를 채웁니다.'),
            expect:[{target:'check-buffer',contains:'1536',after:'buffer'},{target:'check-buffer',at:.72,visible:false},
              ...denseIds.map((target,b)=>({target,at:.43,equals:[342+458*b,363+126*b]})),
              ...denseIds.map((target,b)=>({target,at:.78,equals:[1280,363+126*b]}))]},
          {duration:1550,nodes:pipeline(0,3),captionAt:.85,
            caption:tr('GEMM reads the first layer’s restored weights. The compressed copy stays in place.','행렬 곱에 첫 번째 층의 복원본을 씁니다. 압축본은 제자리에 남습니다.')},
          {duration:1600,nodes:pipeline(1,4),caption:tr('Once that multiply finishes, release the first layer’s dense weights.','행렬 곱이 끝나면 첫 번째 층의 복원본을 비울 수 있습니다.')},
          {duration:2950,beats:[phase(.44,pipeline(1,1))],nodes:pipeline(1,2),captionAt:.84,
            caption:tr('Triton decodes the second layer into the same space.','Triton이 같은 공간에 두 번째 층을 복원합니다.')},
          {duration:4500,beats:[phase(.29,pipeline(1,3)),phase(.53,pipeline(2,4)),phase(.76,pipeline(2,1))],
            nodes:pipeline(2,2),captionAt:.88,caption:tr('Three packed layers share one dense weight buffer. Activations and workspace are separate.',
              '압축한 세 층이 복원 버퍼 하나를 공유합니다. 활성값과 작업 공간은 별도입니다.'),
            expect:[{target:'linear-name2',equals:'Linear 3   ·   K7'},{target:'check-buffer',contains:'1536'}]},
          {duration:2900,beats:[phase(.49,pipeline(2,3))],nodes:pipeline(2,5),captionAt:.88,
            caption:tr('With one layer at a time, the largest decoded layer determines the buffer size.',
              '한 층씩 복원할 때는 가장 큰 층의 가중치에 맞춰 버퍼 크기를 정합니다.'),
            expect:[{target:'peak',contains:'1536'}]}]}
    ]};
}
