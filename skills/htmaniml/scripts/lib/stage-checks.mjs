// Executed inside Playwright. Use the same visible boxes for captures and
// denser label probes. Probes do not read back canvas pixels or save images.
export function inspectStage({i,j,t,subjects,duration,scanLabels}){
  const api=window.motionDeck;
  api.go(i,j);
  if(!duration){
    if(t!==1)api.seek(t);
    if(api.sceneIndex!==i||api.stepIndex!==j||api.progress!==t)throw Error('Unexpected playback position');
    return inspect(false);
  }
  const count=Math.min(240,Math.ceil(duration/40));
  const spans=[],active=new Map();
  for(let k=0;k<=count;k++){
    api.seek(k/count);
    const hits=new Set(inspect(true));
    for(const name of active.keys())if(!hits.has(name))active.delete(name);
    for(const name of hits){
      if(!active.has(name)){
        const span={name,start:k,end:k};
        active.set(name,span);
        spans.push(span);
      }
      active.get(name).end=k;
    }
  }
  return spans.filter(({start,end})=>(end-start)*duration/count>=140)
    .map(({name,start,end})=>({name,from:start/count,to:end/count,at:Math.floor((start+end)/2)/count}));

  // A hand or other thick line drawn over a label can obscure one digit.
  // Check individual character cores in the stroke's own coordinates. The
  // bounding box alone would flag everything inside a diagonal's rectangle.
  function obscures(line,box,text,visible){
    if(box.right<visible.left||box.left>visible.right||box.bottom<visible.top||box.top>visible.bottom)return false;
    const m=text.getScreenCTM(),inverse=line.getScreenCTM().inverse();
    let previous=0;
    for(let k=0;k<text.getNumberOfChars();k++){
      if(!text.textContent[k]?.trim()){previous=0;continue}
      const r=text.getExtentOfChar(k);
      let hits=0;
      for(let u=0;u<7;u++)for(let v=0;v<7;v++){
        // Stratify each axis into 49 positions while keeping one probe in
        // each of the 7×7 cells. Aligned rows can miss most of a horizontal
        // stroke when a fallback font changes the glyph height by a pixel.
        const x=(u+((2*v)%7+.5)/7)/7;
        const y=(v+((3*u)%7+.5)/7)/7;
        const p=new DOMPoint(r.x+r.width*x,r.y+r.height*(.15+.7*y)).matrixTransform(m);
        if(p.x<visible.left||p.x>visible.right||p.y<visible.top||p.y>visible.bottom||
           p.x<box.left||p.x>box.right||p.y<box.top||p.y>box.bottom)continue;
        if(line.isPointInStroke(p.matrixTransform(inverse))&&++hits+previous>=11)return true;
      }
      // A centered stroke can straddle two adjacent digits.
      previous=hits;
    }
    return false;
  }

  function inspect(labelsOnly){
    const root=document.getElementById('stage'),stage=root.getBoundingClientRect();
    const clip=root._visibleBox??((el,box)=>box);
    const warnings=[], labels=[];
    let visible=0,content=0,extent=0;
    const empty=new Set();
    const alpha=el=>+(el.style.opacity||el.getAttribute('opacity')||'1')*
      +(el.closest('.dissolve-layer')?.dataset.weight??1);
    if(!labelsOnly)for(const canvas of document.querySelectorAll('#stage canvas')){
      const parent=canvas.parentNode;
      if(alpha(parent)<.45||!clip(parent,parent.getBoundingClientRect()))continue;
      const thumb=document.createElement('canvas');
      thumb.width=96;thumb.height=64;
      const ctx=thumb.getContext('2d');
      ctx.drawImage(canvas,0,0,96,64);
      const pixels=ctx.getImageData(0,0,96,64).data;
      if(!pixels.some((v,i)=>i%4===3&&v>0)){
        empty.add(parent);warnings.push('empty 3D view: '+parent.dataset.id);
      }
      if(canvas.dataset.renderer!=='webgl2')warnings.push('software 3D fallback: '+parent.dataset.id);
    }
    const overlaps=(a,b)=>{
      const dx=Math.min(a.right,b.right)-Math.max(a.left,b.left);
      const dy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
      return dx>3&&dy>4&&dx*dy>Math.min(a.width*a.height,b.width*b.height)*.08;
    };
    for(const el of document.querySelectorAll('#stage [data-id]')){
      const isLabel=el.localName==='text'||el.hasAttribute('data-inline')||el.hasAttribute('data-formula');
      const line=(scanLabels||labelsOnly)&&el.localName==='line'&&alpha(el)>.83;
      if((labelsOnly&&!isLabel&&!line)||alpha(el)<.45||empty.has(el))continue;
      const name=el.dataset.id, bounds=el.getBoundingClientRect();
      const stroke=el.getAttribute('stroke');
      const pad=stroke&&stroke!=='none'?+el.getAttribute('stroke-width')*Math.hypot(el.getScreenCTM().a,el.getScreenCTM().b)/2:0;
      if(!pad&&el.localName!=='image'&&(el.getAttribute('fill')==='none'||el.localName==='line'))continue;
      const box=clip(el,new DOMRect(bounds.x-pad,bounds.y-pad,bounds.width+2*pad,bounds.height+2*pad));
      if(!box)continue;
      if(!labelsOnly){
        const w=Math.min(stage.right,box.right)-Math.max(stage.left,box.left);
        const h=Math.min(stage.bottom,box.bottom)-Math.max(stage.top,box.top);
        if(w>0&&h>0){
          visible++;
          if(subjects.includes(name)){content++;extent+=Math.hypot(w,h)}
        }
        if(box.x<stage.x-1||box.y<stage.y-1||box.right>stage.right+1||box.bottom>stage.bottom+1)
          warnings.push('past edge: '+name);
      }
      if(line&&pad){
        for(const [id,,text,visibleBox] of labels)
          if(text.localName==='text'&&obscures(el,box,text,visibleBox))
            warnings.push('label covered: '+id+' by line '+name);
      }
      if(isLabel){
        // A flying term and its fraction can bracket another label.
        // Test the visible groups, including operators and rules, so
        // the empty space between them does not count as ink.
        const pieces=el.dataset.formula==='transition'&&el.querySelector('[data-term-id]')
          ?[...el.children].filter(mark=>alpha(mark)*alpha(el)>=.45).map(mark=>clip(mark,mark.getBoundingClientRect())).filter(Boolean)
          :[box];
        for(const [id,previous] of labels)
          if(pieces.some(a=>previous.some(b=>overlaps(a,b))))warnings.push('check text overlap: '+id+' / '+name);
        labels.push([name,pieces,el,box]);
      }
    }
    if(labelsOnly)return warnings;
    if(!visible)warnings.push('empty frame');
    else if(t<1&&!content&&subjects.length)warnings.push('no visible subject');
    else if(i&&j===0&&t<1&&content&&extent<stage.width*.045)warnings.push('only small marks visible');
    return warnings;
  }
}
