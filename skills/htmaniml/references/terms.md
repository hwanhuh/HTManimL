# Track a term inside one equation

Two copies of the same symbol can refer to different inputs. Give each occurrence a local name with `\term{name}{TeX}` inside a stand-alone `math` node. Reuse the formula ID and the names in the next pose. MathJax still lays out the whole expression, including fractions and scripts. Unmarked parts keep the usual automatic matching.

Try the [four-step example](recipes/named-terms.mjs). A single input feeds two readers. As the two copies of `x_1` exchange places, the green marker and both wires follow their respective terms.

```js
const first = math('sum',800,350,tex`2\term{input}{x_1}`,{size:90,align:'middle'});
const split = math('sum',800,350,tex`\term{a}{x_1}+\term{b}{x_1}`,{
  size:90,align:'middle',termFrom:{a:'input',b:'input'}
});
const swap = math('sum',800,350,tex`\term{b}{x_1}+\term{a}{x_1}`,{
  size:90,align:'middle'
});
const collect = math('sum',800,350,tex`2\term{input}{x_1}`,{
  size:90,align:'middle',termFrom:{input:['a','b']}
});
const steps = [first,split,swap,collect].map(formula=>({duration:2000,nodes:[formula]}));
```

## Line up a derivation

In the [square-area example](recipes/derivation.mjs), two different strips each supply an \(x\). The original square and completed equations stay in view while the two copies meet in the coefficient \(2x\). A final substitution checks all four areas.

```js
const rows = [
  math('definition',0,0,tex`A(x)\term{eq}{=}(x+1)^2`,{size:54}),
  math('expanded',0,0,tex`A(x)\term{eq}{=}x^2+2x+1`,{size:54})
];
const work = alignTerms('work', rows, {x:760,y:320,gap:64});
```

`alignTerms` takes an ordered array of unplaced `math` marks. Give each row its own ID and mark the relation with `\term{eq}{=}`. To use other names, set `term:'relation'` or supply one name per row with `term:['equals','implies']`. The helper sets each row's coordinates, preserving typography, styling, timing and term references.

The result is a [2D frame](layout.md). Its local origin sets the relation column and the first formula's vertical anchor. In this example the measured centers of both equals signs lie at x=760. The first formula sits at y=320. The second starts 64 units below the first formula's ink. The default gap is 32. Append rows at later stops to keep the earlier lines still. To place just one relation, use `alignTo(formula,760,'centerX',{term:'eq'})` in the parent's coordinates.

## Choose the correspondence

- On the arriving formula, each key in `termFrom` names a destination. A string refers to a source in the preceding pose of the same formula. Use an array to merge several sources. A beat counts as a pose. A name omitted from the map follows its previous occurrence automatically. To keep `a` and make another copy called `b`, use only `termFrom:{b:'a'}`.
- Give each name exactly one printed occurrence per formula. Names start with a letter or underscore and may also contain digits, periods and hyphens. Keep the same set of names in all languages. Mark the whole unit, for example `\term{score}{QK^\top}`. Names cannot nest. A visible subexpression may contain ordinary nested TeX braces.
- Use `\textcolor{#147963}{\term{a}{x_1}}` to give the tracked term a stable colour. To change a printed body, for example `+5` to `e^5`, the player moves its centre, briefly dims it and switches the notation. Extra copies fade as they converge. See the [softmax shift](../examples/shift.mjs) for a denominator merge. Check the intermediate algebra visually.
- A cut, a dissolve or `morph:false` has no term correspondence. Do not attach `termFrom` to these transitions. Use ordinary TeX for inline prose.

## Bring numerators into one fraction

Run the [fraction example](../examples/fractions.mjs). At the first stop the answer already has its fraction bar and denominator. Each source numerator arrives on its own curve. The arrows end 14 stage units from the moving ink. The demo checks this gap at seven moments.

Use the same TeX at both stops. `hiddenTerms` reserves space for named groups without printing them. The compiled formula and its MathJax layout are shared. Keeping the formula’s position, size and alignment fixed also keeps its bar and denominator fixed.

```js
const sum = tex`\frac{\term{a}{A}\term{join}{+}\term{b}{B}}{\term{den}{d}}`;
const result = opts => math('result',800,644,sum,{size:112,align:'middle',...opts});
const inputs = [
  math('left',420,340,tex`\frac{\term{num}{A}}{d}`,{size:96,align:'middle'}),
  math('right',1180,340,tex`\frac{\term{num}{B}}{d}`,{size:96,align:'middle'})
];
const track = {target:'result',channel:'terms'};
const steps = [
  {nodes:[...inputs,result({hiddenTerms:['a','join','b']})]},
  {duration:3000,nodes:[...inputs,result({termFrom:{
    a:{math:'left',term:'num'}, b:{math:'right',term:'num'}
  }})],timeline:{tracks:[
    {...track,terms:'a',via:[692,280],to:1160},
    {...track,terms:'join',from:880,to:1420},
    {...track,terms:'b',via:[908,280],from:1420,to:2580}
  ]}}
];
```

- A source such as `{math:'left',term:'num'}` selects a visible term in the immediately preceding pose. The formula ID distinguishes two occurrences even if both print the same symbol and have the same local name. You can mix these references and local names in a merge. Both formulas must share camera space.
- Keep the source in its own formula to send a copy. Remove the source formula or hide the source term in the arriving pose to move the original. For several outgoing branches the first uses the original and additional branches are copies. A continuing local occurrence takes priority. A new formula can receive an existing term on its first appearance.
- Select one destination name or an ordered list on the `terms` channel. For instance, `{...track,terms:['a','b'],to:1000,stagger:1200}` moves the first term over 0–1000 ms and the second over 1200–2200 ms. [Timeline cues, easing and keys](timing.md) work on these tracks. Merged sources share the destination clock. Other terms inherit formula timing.
- `via:[x,y]` is a quadratic Bézier control point in 1600 × 900 stage coordinates before the stage camera. The path joins measured ink centres in the two poses. A term can wait at its starting position or finish early while its formula moves. Use a separate row for each different curve. A newly revealed group with no source, such as the plus sign above, fades in on its track and has no path.

## Turn one term during a move

```js
const carry = {target:'parts', channel:'terms', duration:1040};
const timeline = {
  cues:{first:80, second:'first+710'},
  tracks:[
    {...carry, terms:'a', from:'first',  swing:-16, via:[780,345]},
    {...carry, terms:'b', from:'second', swing: 16, via:[895,545]}
  ]
};
```

`swing` turns the selected term by the given number of clockwise degrees at half progress on its own track. It returns to the formula's orientation at the end. Both ends need visible ink. A track hold at progress .5 holds the full turn. The turn normally happens around the moving ink center. Add `pivot:[800,450]` to turn its path and orientation together about that point in stage coordinates before the camera. Give two terms the same pivot and timing to rotate them together. Pins, links and fitted outlines follow the turn.

The square-area recipe waits for the colored copies before introducing the rest of each new line. Review can flag these partial formulas as `math-dropout`. Check that the preceding equation stays readable and that each incoming sign appears only when the operands arrive.

## Connect a drawing

The following marks belong to the same pose as `split` or `swap`. Set `sourceTerm` or `targetTerm` on a link to place its port on the measured term. To mark the centre, use `pin` on a circle, label or another formula. The pin overrides the supplied coordinates. Its optional offset is in stage units before the stage camera moves.

```js
const marks = [
  circle('reader',520,650,60,{fill:'$surface'}),
  link('wire','sum','reader',{
    sourceTerm:'a',sourceSide:'bottom',targetSide:'top',gap:12,arrow:true
  }),
  circle('marker',0,0,7,{
    pin:{math:'sum',term:'a'},offset:[0,-64],fill:'$accent'
  })
];
```

Each endpoint must exist in its pose. When a term splits, merges or travels to another formula, keep the link or marker ID. Change its formula ID and term name together to follow the desired branch. Camera space and dependency-cycle checks apply to term bindings too.

To route a wire around a label, set `bend` and `bendAt` on the link. The fraction runs between the adjusted ports, including any gaps.

- `{bend:'x', bendAt:.3}` goes horizontally, then vertically at 30% of the x distance, then horizontally to the target.
- `{bend:'y', bendAt:.3}` goes vertically, then horizontally at 30% of the y distance, then vertically to the target.

## Inspect an exported deck

Use T to scrub the arrival. In the browser console, `console.table(motionDeck.terms)` returns a fresh row for each currently drawn named term, with `math`, `id`, `fromMath`, `from`, `to`, `copy`, `opacity`, centre `x` and `y`, `width` and `height`. Bounds are in 1600 × 900 stage units after camera transforms. During a merge, two rows can share the destination ID. Use `fromMath` and `from` to identify the source. For a travelling copy, `copy` is true. At a stop the three correspondence fields are null and `copy` is false. Hidden groups and copies at zero opacity are omitted. The SVG groups carry `data-term-id` and, during motion, `data-term-from-math`, `data-term-from`, `data-term-to` and `data-term-copy` when present.

For the [swap example](recipes/named-terms.mjs), try `motionDeck.go(0,2)` and `motionDeck.seek(.5)`. The two copies should share an x coordinate and pass on different sides of the plus sign. Scrub back to the split and check that both wires still end at the right reader.
