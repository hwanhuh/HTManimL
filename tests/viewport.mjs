import test from 'node:test';
import {openGallery} from './gallery-fixture.mjs';
import assert from 'node:assert/strict';
import {normalize} from '../skills/htmaniml/scripts/lib/compile.mjs';
import {bundle} from '../skills/htmaniml/scripts/lib/bundle.mjs';
import {math,text,circle,link,polyline,numberText} from '../skills/htmaniml/scripts/lib/shapes.mjs';
import {box3d,view3d} from '../skills/htmaniml/scripts/lib/space.mjs';

// Inspect the composited page. Reading the source canvas or checking DOM
// bounds alone misses WebKit's transformed foreignObject canvas bug.
async function visibleRed(page){
  const img=(await page.screenshot({scale:'css'})).toString('base64');
  return page.evaluate(async img=>{
    const png=new Image();
    png.src='data:image/png;base64,'+img;
    await png.decode();
    const canvas=document.createElement('canvas');
    canvas.width=png.width;canvas.height=png.height;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(png,0,0);
    const b=document.querySelector('#stage').getBoundingClientRect();
    const [x,y]=[Math.round(b.left+b.width*.72),Math.round(b.top+b.height*.48)];
    const [r,g,blue]=ctx.getImageData(x,y,1,1).data;
    return r>100&&r>g*2&&r>blue*2;
  },img);
}
export function runViewportTests(engine,options={}){
  test(engine.name()+' paints the first logo and jellyfish above the intro backdrop',async t=>{
    const b=await engine.launch(options);
    t.after(()=>b.close());
    const p=await b.newPage({viewport:{width:960,height:600},colorScheme:'light',reducedMotion:'no-preference'});
    await openGallery(p);
    // Model a separately composited grid. Child z-index cannot escape it.
    await p.addStyleTag({content:'#intro{isolation:isolate}'});
    for(const ms of [600,4400]){
      await p.waitForFunction(t=>Number(document.querySelector('.playhead').value)>=t,ms);
      assert.ok(await p.locator('html[data-launch]').count());
      const image=await p.screenshot({clip:{x:210,y:130,width:540,height:340}});
      const [white,blue]=await p.evaluate(async data=>{
        const img=new Image();
        img.src='data:image/png;base64,'+data;
        await img.decode();
        const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
        ctx.drawImage(img,0,0,160,100);
        const pixels=ctx.getImageData(0,0,160,100).data;
        let white=0,blue=0;
        for(let i=0;i<pixels.length;i+=4){
          if(Math.min(pixels[i],pixels[i+1],pixels[i+2])>200)white++;
          if(pixels[i+2]>120&&pixels[i+2]-pixels[i]>50)blue++;
        }
        return [white,blue];
      },image.toString('base64'));
      if(ms===600)assert.ok(white>200&&white<10000,'missing logo, white pixels: '+white);
      else assert.ok(blue>200,'missing jellyfish, blue pixels: '+blue);
    }
    await p.mouse.click(480,300);
    assert.equal(await p.locator('html[data-launch]').count(),0);
    assert.ok(await p.locator('.copy-install').isEnabled());
  });

  test(engine.name()+' keeps projected text, connectors and unchanged equations continuous',async t=>{
    const b=await engine.launch(options);
    t.after(()=>b.close());
    const p=await b.newPage({viewport:{width:1600,height:959},reducedMotion:'reduce'});
    const steps=[false,true].map(i=>({
      title:i?'The answer is 12':'What changes?',
      ...(i?{timeline:{tracks:[{target:'@title',from:1200,to:1800}]}}:{}),
      nodes:[
        math('eq',i?1240:210,360,'E=mc^2+a^2+b^2',{size:56,align:i?'end':'start'}),
        math('cap',800,640,'E=mc^2+a^2+b^2',{size:56,align:'middle',...(i?{maxWidth:180}:{})}),
        circle('dot',1470,360,20),link('arrow','eq','dot',{gap:0}),
        polyline('path',[[500,300],[500,700]],{draw:i?1:0}),
        text('follower',0,0,'Focal point',{follow:'path',size:52,align:i?'end':'start'}),
        numberText('reading',400,750,i?128:256,{prefix:'Memory ',suffix:' bytes',size:48,align:'middle',...(i?{maxWidth:200}:{})}),
        circle('source',600,300,24,{angle:90,pivot:[600,500]}),
        i&&circle('copy',1300,500,40,{enterFrom:'source'})
      ]
    }));
    await p.setContent(await bundle(normalize({title:'Layout',ease:'linear',duration:1800,scenes:[{title:'Layout',steps}]})));
    const [before,after,begin,end]=await p.evaluate(()=>{
      motionDeck.go(0,1);
      const el=id=>document.querySelector('[data-id="'+id+'"]');
      return [.49999,.50001,.00001,1].map(t=>{
        motionDeck.seek(t);
        const positions=[+el('eq').getAttribute('x'),+el('cap').getAttribute('width'),
          +el('arrow').getAttribute('d').split(' ')[1],el('follower').getBoundingClientRect().left,
          el('reading').getBoundingClientRect().width];
        return {positions,copy:+el('copy').getAttribute('cx'),spoken:document.querySelector('#announcer').textContent};
      });
    });
    for(const [i,x] of before.positions.entries())assert.ok(Math.abs(x-after.positions[i])<1,'jump at '+i);
    assert.ok(Math.abs(begin.copy-800)<.1);
    assert.doesNotMatch(before.spoken,/answer/);
    assert.match(end.spoken,/answer/);
    assert.ok(before.positions[1]>180&&before.positions[1]<begin.positions[1]);
  });
  test(engine.name()+' centers ordinary SVG text on the authored baseline',async t=>{
    const b=await engine.launch(options);
    t.after(()=>b.close());
    const p=await b.newPage({viewport:{width:1600,height:959}});
    const nodes=[text('label',800,450,'HEIGHT',{align:'middle',size:64,fill:'#ff0000'})];
    await p.setContent(await bundle(normalize({title:'Alignment',scenes:[{title:'Y',bare:true,steps:[{nodes}]}]})));
    const img=await p.locator('#stage').screenshot();
    const delta=await p.evaluate(async data=>{
      const image=new Image();
      image.src='data:image/png;base64,'+data;
      await image.decode();
      const c=document.createElement('canvas');
      c.width=image.width;c.height=image.height;
      const ctx=c.getContext('2d');
      ctx.drawImage(image,0,0);
      const pixels=ctx.getImageData(0,0,c.width,c.height).data;
      let top=c.height,bottom=-1;
      for(let i=0;i<pixels.length;i+=4)if(pixels[i]>180&&pixels[i+1]<70&&pixels[i+2]<70){
        const y=Math.floor(i/(4*c.width));
        top=Math.min(top,y);bottom=Math.max(bottom,y);
      }
      return bottom<0?Infinity:Math.abs((top+bottom)/2-c.height/2);
    },img.toString('base64'));
    assert.ok(delta<8,'Text center offset '+delta+'px');
  });
  test(engine.name()+' composited 3D, software recovery and subscript matching',async t=>{
    const steps=['x_1+x_2','x_2+x_1','x_1+x_2'].map((s,i)=>({nodes:[
      view3d('window',752,132,800,600,{interactive:true,camera:{yaw:0,pitch:0},
        objects:[box3d('subject',[0,0,0],2,{color:'#ff0000'})]}),
      math('term',155,450,s,{size:72,morph:i!==2}),
      math('number',155,635,i?'e^6':'e^1',{size:64,morph:'outline'})
    ]}));
    const html=await bundle(normalize({title:'Viewport',scenes:[{title:'Swap',bare:true,steps}]}));
    const b=await engine.launch(options);
    t.after(()=>b.close());
    for(const drop of [false,true]){
      const p=await b.newPage({reducedMotion:'reduce'});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      if(drop)await p.evaluate(()=>{
        const original=CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
          if(source instanceof HTMLCanvasElement)return;
          return original.call(this,source,...args);
        };
      });
      await p.setContent(html);
      if(drop)assert.equal(await p.locator('#stage canvas').getAttribute('data-renderer'),'canvas2d');
      for(const [width,height] of [[1100,720],[390,844],[844,390]]){
        await p.setViewportSize({width,height});
        await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        assert.ok(await visibleRed(p),'3D missing at '+width+' × '+height+', dropped copy = '+drop);
      }
      await p.evaluate(()=>{motionDeck.go(0,1);motionDeck.seek(.5)});
      const outline=p.locator('[data-id="number"] [data-outline]');
      assert.equal(await outline.count(),1);
      const middle=await outline.getAttribute('d');
      assert.equal(middle.split('M').length,3,'the inner contour of 6 must appear');
      const mapping=await p.locator('[data-id="term"] [data-match]').evaluateAll(nodes=>nodes.map(n=>n.dataset.match).sort());
      assert.deepEqual(mapping,['0-3','1-4','2-2','3-0','4-1']);
      const position=()=>p.locator('[data-match="0-3"]').getAttribute('transform');
      const mid=await position();
      await p.evaluate(()=>motionDeck.seek(.81));
      assert.notEqual(await position(),mid);
      assert.notEqual(await outline.getAttribute('d'),middle);
      await p.evaluate(()=>motionDeck.seek(.5));
      assert.equal(await position(),mid);
      await p.evaluate(()=>{motionDeck.go(0,2);motionDeck.seek(.5)});
      assert.equal(await p.locator('[data-match]').count(),0);
      assert.deepEqual(errors,[]);
      await p.close();
    }
  });
}
