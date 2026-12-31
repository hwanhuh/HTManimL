// This build-only entry point is bundled into the standalone skill.
import {mathjax} from '@mathjax/src/mjs/mathjax.js';
import {liteAdaptor} from '@mathjax/src/mjs/adaptors/liteAdaptor.js';
import {RegisterHTMLHandler} from '@mathjax/src/mjs/handlers/html.js';
import {TeX} from '@mathjax/src/mjs/input/tex.js';
import {SVG} from '@mathjax/src/mjs/output/svg.js';
import {MathJaxTexFont} from '@mathjax/mathjax-tex-font/mjs/svg.js';
import '@mathjax/src/mjs/input/tex/ams/AmsConfiguration.js';
import '@mathjax/src/mjs/input/tex/newcommand/NewcommandConfiguration.js';
import '@mathjax/src/mjs/input/tex/color/ColorConfiguration.js';
import '@mathjax/src/mjs/input/tex/boldsymbol/BoldsymbolConfiguration.js';
import '@mathjax/src/mjs/input/tex/mathtools/MathtoolsConfiguration.js';

const adaptor=liteAdaptor();
RegisterHTMLHandler(adaptor);
export function typeset(input, display=true) {
  const tex=new TeX({packages:['base','ams','newcommand','color','boldsymbol','mathtools'],
    formatError:(_,err)=>{throw new Error(err.message)}});
  // The player positions a complete formula as one SVG. Browser line breaks
  // would split inline math into sibling SVGs at operators such as + and =.
  const svg=new SVG({fontData:MathJaxTexFont,fontCache:'none',linebreaks:{inline:false}});
  const doc=mathjax.document('',{InputJax:tex,OutputJax:svg});
  const container=doc.convert(input,{display,em:16,ex:8,containerWidth:1600});
  const roots=adaptor.childNodes(container).filter(node=>node.kind==='svg');
  if(roots.length!==1)throw Error('Expected one complete SVG formula, got '+roots.length);
  const [root]=roots;
  return root;
}
