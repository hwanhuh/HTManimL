// One click. The radius changes first, then the caption explains the result.
export default ({circle, line, math, numberText, expr}) => {
  const title = 'Double the radius. What happens to the area?';
  const nodes = [
    circle('disk', 440, 490, 130, {fill:'$surface', stroke:'$accent', strokeWidth:5, bind:{r:'pixels'}}),
    circle('start', 440, 490, 130, {fill:'none', stroke:'$muted', dash:'6 8', strokeWidth:2}),
    line('radius', 440, 490, 570, 490, {stroke:'$accent2', strokeWidth:5, bind:{x2:expr.add(440,'pixels')}}),
    circle('center', 440, 490, 7, {fill:'$ink'}),
    math('rule', 1100, 310, 'A = \\pi r^2', {size:66, align:'middle'}),
    math('length', 1110, 485, 'r / r_0 =', {size:48, align:'end'}),
    numberText('scale', 1140, 485, 1, {size:56, precision:2, fill:'$accent2', bind:{number:'r'}}),
    math('ratio', 1110, 610, 'A / A_0 =', {size:48, align:'end'}),
    numberText('area', 1140, 610, 1, {size:56, precision:2, fill:'$accent', bind:{number:'ratio'}})
  ];
  return {title, appearance:'auto', scenes:[{
    title, subtitle:'The dashed circle marks the original size.',
    derive:{pixels:expr.mul(130,'r'), ratio:expr.mul('r','r')},
    steps:[
      {nodes, params:{r:1}},
      {nodes, params:{r:2}, duration:2000,
        timeline:{tracks:[{target:'@param.r', to:1600, ease:'linear'}]},
        caption:'Twice the radius gives four times the area.', captionAt:.8,
        expect:[
          {target:'radius', anchor:'end', at:.4, equals:[635,490], tolerance:.1},
          {target:'area', at:.4, equals:2.25, tolerance:.005},
          {target:'area', at:1, equals:4, tolerance:.005}
        ]}
    ]
  }]};
};
