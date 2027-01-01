import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {readDeck} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';

const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b);
test('the expanding SVG arc, point, tangent, label and trace agree on direct and reversed seeks',async t=>{
  const folder=await mkdtemp(join(tmpdir(),'htmaniml-curve-'));
  t.after(()=>rm(folder,{recursive:true,force:true}));
  const file=join(folder,'curves.html');
  const data=await readDeck('skills/htmaniml/references/recipes/curves.mjs');
  await writeFile(file,await bundle(data));
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(pathToFileURL(file).href+'#scene=1&step=2&at=0.5');
  const {direct,frames,reverse,branches}=await page.evaluate(async()=>{
    await window.motionDeckReady;
    const get=id=>document.querySelector('[data-id="'+id+'"]');
    const attrs=(id,...names)=>names.map(k=>+get(id).getAttribute(k));
    const at=(id,p)=>{
      const obj=get(id),{x,y}=obj.getPointAtLength(p*obj.getTotalLength());
      return [x,y];
    };
    function frame(t){
      if(t!==undefined)motionDeck.seek(t);
      const d=get('arc').getAttribute('d');
      return {t:motionDeck.progress,arc:d.slice(d.indexOf('A')+1).trim().split(/\s+/).map(Number),
        dot:attrs('rim-marker','cx','cy'),line:attrs('rim-tangent','x1','y1','x2','y2'),
        spoke:attrs('spoke','x2','y2'),label:['x','y'].map(k=>+get('label').firstElementChild.getAttribute(k)),trace:at('rim-trace',1),
        onArc:at('arc',motionDeck.values.degrees/180),reading:+get('radius').textContent};
    }
    const direct=frame();
    const times=[0,.06,.125,.25,.311,.499,.5,.501,.785,.875,.93,1];
    const frames=times.map(frame),reverse=times.reverse().map(frame);
    motionDeck.go(1,0);
    const branches=[0,1].map(i=>Array.from(get('inverse-'+i).points,p=>p.x));
    return {direct,frames,reverse,branches};
  });
  assert.deepEqual(errors,[]);
  assert.deepEqual(direct,frames.find(f=>f.t===.5));
  assert.deepEqual(direct.arc,[90,90,0,0,1,90,0]);
  assert.deepEqual(reverse,frames.slice().reverse());
  for(const {t,arc,dot:[x,y],line:[a,b,c,d],spoke,label,trace,onArc,reading} of frames){
    const r=60+60*t,angle=(25+130*Math.max(0,Math.min(1,(t-.125)/.75)))*Math.PI/180;
    close(arc[0],r);close(arc[1],r);close(arc[5],r);close(reading,r,.051);
    close(x,-r*Math.cos(angle));close(y,-r*Math.sin(angle));
    close((a+c)/2,x);close((b+d)/2,y);
    close((c-a)*x+(d-b)*y,0);close(Math.hypot(c-a,d-b),78);
    close(label[0],x*(1+14/r));close(label[1],y*(1+14/r));
    assert.deepEqual(spoke,[x,y]);
    close(trace[0],x,.0001);close(trace[1],y,.0001);
    close(onArc[0],x,.05);close(onArc[1],y,.05);
  }
  assert.ok(Math.max(...branches[0])<735&&Math.min(...branches[1])>735);
});
