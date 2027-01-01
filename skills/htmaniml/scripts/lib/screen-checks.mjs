// Executed in the review browser only. Work in viewport coordinates so
// layer transforms, actual fonts and the current 2D camera all count.
export function screenChecks({t,probe=false}){
  const root=document.getElementById('stage');
  const clip=root._visibleBox??((el,box)=>box);
  const bounds=el=>clip(el,el.getBoundingClientRect());
  const marks=()=>root.querySelectorAll('[data-id]');
  const warnings=new Set(), labels=[];
  function fraction(a,b){
    const w=Math.min(a.right,b.right)-Math.max(a.left,b.left);
    const h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
    return w>1&&h>1?w*h/(a.width*a.height):0;
  }
  const visible=n=>+(n.style.opacity||n.getAttribute('opacity')||'1')*
    +(n.closest('.dissolve-layer')?.dataset.weight??1)>.48;
  // A short bar can hide a leading digit even if most of the line is
  // visible. Read individual glyph boxes only after a broad intersection.
  function covered(label,box){
    const overlap=fraction(label.box,box);
    if(label.blocked||!overlap||overlap>.52)return !label.blocked&&overlap>.52;
    const el=label.el;
    if(!el.getNumberOfChars||!/[0-9]/.test(el.textContent))return false;
    const m=el.getScreenCTM();
    if(!m||m.b||m.c)return false;
    for(let i=0;i<el.getNumberOfChars();i++){
      if(!/[0-9]/.test(el.textContent[i]))continue;
      const r=el.getExtentOfChar(i);
      const digit=new DOMRect(m.a*r.x+m.e,m.d*r.y+m.f,m.a*r.width,m.d*r.height);
      if(!fraction(digit,box))continue;
      // Combine the covered area of disjoint slivers, counting each sample
      // once. Text bounds include ascenders and descenders around digits.
      const cells=(label.occluded??=new Map());
      if(!cells.has(i))cells.set(i,new Set());
      const seen=cells.get(i);
      for(let u=0;u<7;u++)for(let v=0;v<7;v++){
        const x=digit.left+digit.width*(u+.5)/7,y=digit.top+digit.height*(v+2)/10;
        if(x>box.left&&x<box.right&&y>box.top&&y<box.bottom)seen.add(u*7+v);
      }
      if(seen.size>=15)return true;
    }
    return false;
  }
  // SVG tspan bounds include line leading. When separate baselines
  // appear to overlap, compare ink extents in the same local coordinates.
  let meter;
  function clearLines(a,b){
    if(a.y===b.y||a.el.parentNode.getAttribute('dominant-baseline')!=='central')return false;
    meter??=document.createElement('canvas').getContext('2d');
    const extent=row=>{
      const css=getComputedStyle(row.el);
      meter.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
      const m=meter.measureText(row.el.textContent);
      return [row.y-m.actualBoundingBoxAscent,row.y+m.actualBoundingBoxDescent];
    };
    const [x,y]=extent(a),[u,v]=extent(b);
    return y<=u||v<=x;
  }
  for(const node of marks()){
    if(!visible(node))continue;
    const id=node.dataset.id, kind=node.localName;
    if(kind==='rect'&&node.getAttribute('fill')!=='none'&&+node.getAttribute('opacity')>.83&&
        !node.getAttribute('transform')?.includes('rotate')){
      // Only a later, opaque mark can conceal a previously painted label.
      const b=bounds(node);
      if(!b)continue;
      for(const label of labels)if(covered(label,b)){
        label.blocked=true;
        warnings.add('label covered: '+label.id+' by '+id);
      }
    }
    const words=kind==='text'?[...node.children].filter(visible):[];
    const math=node.getAttribute('data-formula')==='transition';
    if(kind==='text'||node.hasAttribute('data-inline')||node.hasAttribute('data-formula')){
      const boxes=words.length?words:[node];
      for(const el of boxes){
        const box=bounds(el);
        if(box)labels.push({id,el,box});
      }
    }
    if(!math&&words.length<2)continue;
    // Compare the printed terms, not the one outer SVG box. Ignore
    // naturally touching glyphs and adjacent components of the same term.
    const boxes=(math?[...node.children].filter(visible):words).map(el=>({
      box:bounds(el),key:el.getAttribute('data-match')?.split('-').map(Number),
      kind:el.localName,el,y:+el.getAttribute("y")
    })).filter(piece=>piece.box);
    for(let i=0;i<boxes.length;i++)for(let j=0;j<i;j++){
      const a=boxes[i],b=boxes[j];
      if(math){
        if(!a.key||!b.key||a.kind!=='path'||b.kind!=='path')continue;
        if((a.key[0]-b.key[0])*(a.key[1]-b.key[1])>=0)continue;
      }
      if(Math.max(fraction(a.box,b.box),fraction(b.box,a.box))>(math ? .22 : .13)&&(math||!clearLines(a,b)))
        warnings.add((math?'crossing terms: ':'overlapping words: ')+id);
    }
  }
  if(probe&&t>.0001&&t<.9999){
    // Check endpoints of paths as well as centres. Compare a narrow
    // neighbourhood rather than two arbitrary frames of a fast move.
    function points(phase){
      window.motionDeck.seek(phase);
      const map=new Map();
      for(const el of marks()){
        if(!visible(el)||!bounds(el))continue;
        const id=(el.closest('.dissolve-layer')?.dataset.layer??'')+el.dataset.id, kind=el.localName;
        if(kind==='path'&&el.getAttribute('d')?.startsWith('M ')){
          const coords=el.getAttribute('d').split(/[ L]+/).slice(1).map(Number);
          map.set(id,[...coords.slice(0,2),...coords.slice(-2)]);
        }else if(kind==='svg'){
          // A transitioning formula contains ghosts with opacity zero outside
          // its printed bounds. The viewport is also its link anchor.
          map.set(id,['x','y','width','height'].map(k=>+el.getAttribute(k)));
          for(const mark of el.querySelectorAll('[data-match]'))if(visible(mark)){
            const b=bounds(mark);
            if(b)map.set(id+' / '+mark.dataset.match,[b.x,b.y]);
          }
        }else if(['rect','circle','line','image','polyline'].includes(kind)){
          const b=el.getBoundingClientRect(),edges=[b.left,b.top,b.right,b.bottom];
          const label=el._fitLabel,first=label?.firstElementChild;
          if(first&&visible(label)){
            const box=label.getBoundingClientRect();
            const anchor=new DOMPoint(+first.getAttribute('x'),+first.getAttribute('y')).matrixTransform(label.getScreenCTM());
            edges.fit={label,value:label.textContent,offsets:[anchor.x,anchor.y,
              b.left-box.left,b.top-box.top,b.right-box.right,b.bottom-box.bottom]};
          }
          map.set(id,edges);
        }else if(kind==='text'&&el.firstElementChild){
          const first=el.firstElementChild;
          if(visible(first))map.set(id,[+first.getAttribute('x'),+first.getAttribute('y')]);
        }
      }
      return map;
    }
    try{
      const before=points(t-.00001),after=points(t+.00001);
      const jumped=(a,b)=>a.some((x,k)=>Math.abs(x-b[k])>12);
      for(const [id,left] of before){
        const right=after.get(id);
        if(!right||!jumped(left,right))continue;
        // At a categorical switch the fitted edges may change instantly.
        // The same label's anchor and its gaps must still be continuous.
        if(left.fit&&left.fit.label===right.fit?.label&&left.fit.value!==right.fit.value&&
           !jumped(left.fit.offsets,right.fit.offsets))continue;
        warnings.add('position jump: '+id);
      }
    }finally{window.motionDeck.seek(t)}
  }
  return [...warnings];
}
