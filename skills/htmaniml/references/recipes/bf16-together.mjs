// Use the same data, duration and final image as the staged study.
// Compare the last transition with bf16.mjs and scrub both at 32%.
import makeStudy from './bf16.mjs';

export default api=>{
  const deck=makeStudy(api);
  const finish=deck.scenes.find(s=>s.id==='entropy').steps.at(-1);
  finish.timeline={tracks:[
    {target:['$countsE','$countsF'],to:200,label:'Highlight both distributions'},
    {target:['evalE','evalF'],from:200,to:2020,label:'Show both substitutions'}
  ]};
  // The two results now arrive together. Keep the value and caption checks.
  finish.expect=[
    {target:'definition',at:.5,contains:api.tex`\sum_v`},
    {target:'evalE',contains:api.tex`\approx0.81`},
    {target:'evalF',contains:'=3'},
    {target:'@caption',after:'evalF'}
  ];
  return deck;
};
