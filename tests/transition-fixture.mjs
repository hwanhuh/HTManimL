export default ({circle,text,numberText,math,link,rect,polyline,view3d,box3d}) => {
const a=val=>[numberText('number',300+4*val,300,val,{size:50,align:'middle'})];
const v=val=>view3d('world',400,200,800,500,{camera:{yaw:val*20},interactive:true,objects:[box3d('cube',[1,0,0],[1,1,2])]});
const pinned=()=>circle('pin',0,0,12,{fill:'$accent2',pin:{view:'world',point:'cube'}});
const num=val=>[circle('dot',400+val,500,22),numberText('n',400,300,val,{size:50,prefix:'$x = $',suffix:' units'})];
const formula=val=>[math('eq',450,500,val?'a+b+c':'a',{size:60}),circle('target',1200,500,10),link('connect','eq','target',{gap:0})];
return ({title:'test',languages:['en','ko'],appearance:'auto',ease:'linear',inlineMath:true,scenes:[
 {title:'Count',steps:[{nodes:a(0)},{nodes:a(100)}]},
 {title:'Count inline',steps:[{nodes:num(0)},{nodes:num(100)}]},
 {title:'View',steps:[{nodes:[v(0),pinned()]},{nodes:[v(1),pinned()]},{nodes:[v(2),pinned()],timeline:{tracks:[{target:'world',channel:'camera',to:700}]}}]},
 {title:'Words',steps:[{nodes:[text('phrase',400,300,'the blue fox',{matchWords:true})]},{nodes:[text('phrase',600,300,'the red fox',{matchWords:true})]}]},
 {title:'Formula',steps:[{nodes:formula(0)},{nodes:formula(1)}]},
 {title:'Bound',steps:[{nodes:[circle('dot',150,300,15),polyline('path',[[400,600],[800,600]],{draw:0}),circle('bound',0,0,20,{follow:'path'})]},
 {nodes:[circle('dot',150,300,15),polyline('path',[[400,600],[800,600]],{draw:1}),circle('bound',0,0,20,{follow:'path'}),circle('new',1200,600,20,{enterFrom:'bound'})]}]},
 {title:'Caption',steps:[{nodes:[circle('abc',100,300,20)],caption:'Initial evidence'},{nodes:[circle('abc',800,300,20)],caption:'Delayed conclusion',captionAt:.8}]}
]});
};
