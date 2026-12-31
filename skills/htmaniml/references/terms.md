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

## Choose the correspondence

- On the arriving formula, each key in `termFrom` names a destination. Its value names one or more sources in the preceding pose of the same formula. A beat counts as a pose. A name omitted from the map follows its previous occurrence automatically. To keep `a` and make another copy called `b`, use only `termFrom:{b:'a'}`.
- Give each name exactly one printed occurrence per formula. Names start with a letter or underscore and may also contain digits, periods and hyphens. Keep the same set of names in all languages. Mark the whole unit, for example `\term{score}{QK^\top}`. Names cannot nest. A visible subexpression may contain ordinary nested TeX braces.
- Use `\textcolor{#147963}{\term{a}{x_1}}` to give the tracked term a stable colour. To change a printed body, for example `+5` to `e^5`, the player moves its centre, briefly dims it and switches the notation. Extra copies fade as they converge. See the [softmax shift](../examples/shift.mjs) for a denominator merge. Check the intermediate algebra visually.
- All terms share their formula's timing. For independent timing or a hand-drawn path, use separate `math` nodes. A cut, a dissolve or `morph:false` has no term correspondence. Do not attach `termFrom` to these transitions. Use ordinary TeX for inline prose.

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

Each endpoint must exist in its pose. When a term splits or merges, keep the link or marker ID and change its referenced name along the desired branch. Camera space and dependency-cycle checks apply to term bindings too.

To route a wire around a label, set `bend` and `bendAt` on the link. The fraction runs between the adjusted ports, including any gaps.

- `{bend:'x', bendAt:.3}` goes horizontally, then vertically at 30% of the x distance, then horizontally to the target.
- `{bend:'y', bendAt:.3}` goes vertically, then horizontally at 30% of the y distance, then vertically to the target.

## Inspect an exported deck

Use T to scrub the arrival. In the browser console, `console.table(motionDeck.terms)` returns a fresh row for each currently drawn named term, with `math`, `id`, `from`, `to`, `opacity`, centre `x` and `y`, `width` and `height`. Bounds are in 1600 × 900 stage units after camera transforms. During a merge, two rows can share the destination ID. At a stop the two correspondence fields are null. The SVG groups carry `data-term-id` and, during motion, `data-term-from` and `data-term-to` when present.

For the example, try `motionDeck.go(0,2)` and `motionDeck.seek(.5)`. The two copies should share an x coordinate and pass on different sides of the plus sign. Scrub back to the split and check that both wires still end at the right reader.
