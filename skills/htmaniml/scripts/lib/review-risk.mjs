// Advisory only. A short mathematical substitution can deliberately clear
// glyphs. Surface the frame so an author can inspect the remaining evidence.
export function mathRisks(){
  const risks=[];
  const opacity=n=>+(n.style.opacity||n.getAttribute('opacity')||'1');
  for(const math of document.querySelectorAll('#stage [data-formula="transition"]')){
    const clip=document.getElementById('stage')._visibleBox;
    if(opacity(math)<.5||clip&&!clip(math,math.getBoundingClientRect()))continue;
    const parts=[...math.children],live=parts.filter(child=>opacity(child)>=.45).length;
    if(parts.length>=12&&live/parts.length<.32)
      risks.push({kind:'math-dropout',target:math.dataset.id,live,total:parts.length,
        message:'Only '+live+' of '+parts.length+' formula pieces remain visible in '+math.dataset.id+
          '. Check the midpoint or keep the definition and reveal the substitution separately.'});
  }
  return risks;
}

export function reviewGaps(step){
  return (step.score?.gaps??[]).map(({start,end})=>({
    kind:'track-gap',start,end,at:(start+end)/2/step.duration,
    message:'No scheduled movement from '+Math.round(start)+' to '+Math.round(end)+
      ' ms. Check for an intentional hold or motion on a default track.'
  }));
}
