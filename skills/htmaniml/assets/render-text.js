function digits(n) {
  const v = n.number.toFixed(n.precision);
  return Number(v) === 0 ? (0).toFixed(n.precision) : v;
}

function setNumber(n, v, lang) {
  n.number = n.increment ? Math.round(v / n.increment) * n.increment : v;
  n.value = localized(n.prefix, lang) + digits(n) + localized(n.suffix, lang);
  return n;
}

// Measurement and painting share a width cache and the same inline run metrics.

function createTextRenderer(deck, getTerms) {
  const measure = document.createElement('canvas').getContext('2d');
  const widths = new Map();
  const fontFamily = (n) =>
    n.font === 'mono' ? deck.theme.mono : n.font === 'sans' ? deck.theme.font : n.font;
  function textWidth(n, line) {
    const font = n.weight + ' 100px ' + fontFamily(n),
      key = font + '\n' + line;
    if (!widths.has(key)) {
      if (widths.size >= 8192) widths.clear();
      measure.font = font;
      widths.set(key, measure.measureText(line).width / 100);
    }
    return widths.get(key) * n.size + Math.max(0, Array.from(line).length - 1) * n.tracking;
  }
  function formulaBox(n, lang) {
    if (n._portBox) return [n.x + n._portBox[0], n.y, ...n._portBox.slice(1)];
    const { box } = deck.formulas[n.formulas[lang]];
    const k = Math.min(n.size / 1000, (n.maxWidth ?? Infinity) / box[2]);
    const w = box[2] * k,
      h = box[3] * k;
    const x = n.x + (n.align === 'middle' ? 0 : n.align === 'start' ? w / 2 : -w / 2);
    return [x, n.y, w / 2, h / 2];
  }
  function mathShape(spec) {
    if (typeof spec === 'string') return document.createTextNode(spec);
    const [tag, values, children] = spec,
      el = element(tag);
    attrs(el, values);
    el.append(...children.map(mathShape));
    return el;
  }
  function drawMath(el, n, lang) {
    if (n._motion) return getTerms().paint(el, n, lang);
    el._tracks = null;
    const index = n.formulas[lang],
      f = deck.formulas[index];
    const [x, y, w, h] = formulaBox(n, lang);
    if (el._formula !== index) {
      el.replaceChildren(...f.parts.map(mathShape));
      el._formula = index;
      el._hidden = null;
      attrs(el, { viewBox: f.box.join(' '), overflow: 'visible', role: 'img', 'data-formula': index });
    }
    if (el._hidden !== n.hiddenTerms) {
      for (const mark of el.querySelectorAll('[data-term-id]'))
        attr(mark, 'opacity', n.hiddenTerms?.includes(mark.dataset.termId) ? 0 : null);
      el._hidden = n.hiddenTerms;
    }
    attrs(el, {
      x: x - w,
      y: y - h,
      width: w * 2,
      height: h * 2,
      color: n.fill,
      'aria-label': localized(n.value, lang),
    });
  }
  const anchor = (n, lang) => {
    if (n.type === 'math') return formulaBox(n, lang);
    if (n.type === 'circle') return [n.x, n.y, n.r, n.r];
    if (n.type === 'rect' || n.type === 'image' || n.type === 'view3d')
      return [n.x + n.w / 2, n.y + n.h / 2, n.w / 2, n.h / 2];
    if (n.type === 'text') {
      if (n.runs?.[lang]) {
        const { width, height, start } = inlineLayout(n, lang);
        return [start + width / 2, n.y, width / 2, height / 2];
      }
      const parts = localized(n.value, lang).split('\n');
      const width = Math.max(...parts.map((l) => textWidth(n, l)));
      const k = width ? Math.min(1, (n.maxWidth ?? Infinity) / width) : 1;
      const w = (width * k) / 2;
      return [
        n.x + (n.align === 'start' ? w : n.align === 'end' ? -w : 0),
        n.y,
        w,
        (n.lineHeight * k * parts.length) / 2,
      ];
    }
    if (n.type === 'line') return [(n.x1 + n.x2) / 2, (n.y1 + n.y2) / 2, 0, 0];
    if (n.type === 'polyline' || (n.type === 'link' && n.points)) return [...n.points[0], 0, 0];
    return [n.x ?? 0, n.y ?? 0, 0, 0];
  };
  function matchPhrase(a, b, lang) {
    const layout = (n) => {
      const line = localized(n.value, lang),
        words = [...line.matchAll(/\S+/gu)];
      if (line.includes('\n') || !words.length || words.length > 80) return null;
      const width = textWidth(n, line),
        k = Math.min(1, (n.maxWidth ?? Infinity) / width);
      const start = n.align === 'start' ? 0 : n.align === 'middle' ? -width / 2 : -width;
      return {
        k,
        words: words.map((m) => {
          const word = m[0];
          // Match a word across sentence endings. Keep case, internal marks
          // and operators intact (e.g. X vs x, C++, n!, 0.25).
          const key = word.replace(/(\p{L})[.,:;?…。！？、，]+$/u, '$1');
          return {
            word,
            key,
            dx: (start + (m.index ? textWidth(n, line.slice(0, m.index)) + n.tracking : 0)) * k,
          };
        }),
      };
    };
    const left = layout(a),
      right = layout(b);
    if (!left || !right) return;
    const fromWords = left.words,
      toWords = right.words;
    const matchesByOrder = commonWords(
      fromWords.map((w) => w.key),
      toWords.map((w) => w.key),
    );
    // An isolated article travelling across the title looks like a subject.
    // Keep it with its phrase, or respect an explicit matchWords request.
    const pairs = matchesByOrder.filter(([i, j], k, list) => {
      if (
        b.id !== '@title' ||
        b.matchWords === true ||
        !/^(?:a|an|the|of|to|and|The|An)$/.test(fromWords[i].key)
      )
        return true;
      const adjacent = (d) => list[k + d]?.[0] === i + d && list[k + d][1] === j + d;
      return adjacent(-1) || adjacent(1) || Math.abs(fromWords[i].dx - toWords[j].dx) < a.size;
    });
    if (!pairs.length) return;
    const used = new Set(pairs.map((p) => p[1])),
      matches = new Map(pairs);
    const spans = fromWords.flatMap((first, i) => {
      const last = toWords[matches.get(i)];
      if (!last || first.word === last.word) return [{ first, last }];
      const word = first.key,
        parts = [{ first, last, word }];
      // Only the punctuation fades. It follows the same path as its word.
      const dx = first.dx + (textWidth(a, word) + a.tracking) * left.k;
      const end = last.dx + (textWidth(b, word) + b.tracking) * right.k;
      for (const [entry, fade] of [
        [first, 'out'],
        [last, 'in'],
      ]) {
        const suffix = entry.word.slice(word.length);
        if (suffix) parts.push({ first: { dx }, last: { dx: end }, word: suffix, fade });
      }
      return parts;
    });
    toWords.forEach((last, i) => {
      if (!used.has(i)) spans.push({ last });
    });
    return { spans, from: left.k, to: right.k };
  }
  function inlineLayout(n, lang) {
    const parts = n.runs[lang].map((value) => {
      if (value === null) value = digits(n);
      if (typeof value === 'string') return { value, w: textWidth(n, value), h: n.lineHeight };
      const [, , w, h] = deck.formulas[value].box;
      return { value, w: (w * n.size) / 1000, h: (h * n.size) / 1000 };
    });
    const raw = parts.reduce((sum, p) => sum + p.w, 0),
      k = Math.min(1, (n.maxWidth ?? Infinity) / (raw || 1));
    const width = raw * k,
      height = Math.max(...parts.map((p) => p.h)) * k;
    const start = n.x - (n.align === 'middle' ? width / 2 : n.align === 'end' ? width : 0);
    return { parts, width, height, start, k };
  }
  function drawInline(el, n, lang) {
    const runs = n.runs?.[lang];
    if (!runs) {
      if (!el._plain) {
        el._runs = null;
        el._plain = element('text');
        el.replaceChildren(el._plain);
      }
      return drawText(el._plain, n, lang);
    }
    const { parts, start, k } = inlineLayout(n, lang);
    if (el._runs !== runs) {
      el._plain = null;
      el._runs = runs;
      el.replaceChildren(
        ...parts.map(({ value }) => {
          if (typeof value === 'string') {
            const label = element('text');
            label.style.whiteSpace = 'pre';
            label.textContent = value;
            return label;
          }
          const node = element('svg'),
            f = deck.formulas[value];
          attrs(node, { viewBox: f.box.join(' '), overflow: 'visible' });
          node.append(...f.parts.map(mathShape));
          return node;
        }),
      );
    }
    let x = start;
    parts.forEach(({ value, w, h }, i) => {
      const child = el.children[i];
      if (runs[i] === null && child.textContent !== value) child.textContent = value;
      if (typeof value === 'string')
        attrs(child, {
          x,
          y: n.y,
          'font-family': fontFamily(n),
          'font-size': n.size * k,
          'font-weight': Math.round(n.weight),
          'letter-spacing': n.tracking * k,
          'dominant-baseline': 'central',
        });
      else attrs(child, { x, y: n.y - (h * k) / 2, width: w * k, height: h * k, color: n.fill });
      x += w * k;
    });
  }
  function drawText(el, n, lang) {
    if (n._words) {
      const { spans, from, to } = n._words,
        t = n._phase,
        k = mix(from, to, t);
      if (el._words !== spans) {
        el._value = null;
        el._words = spans;
        el.replaceChildren(
          ...spans.map(({ first, last, word }) => {
            const s = element('tspan');
            s.textContent = word ?? (first ?? last).word;
            return s;
          }),
        );
      }
      attrs(el, {
        'font-family': fontFamily(n),
        'font-size': n.size * k,
        'font-weight': Math.round(n.weight),
        'letter-spacing': n.tracking * k,
        'dominant-baseline': 'central',
        'text-anchor': 'start',
      });
      spans.forEach(({ first, last, fade }, i) => {
        // The track has already eased t. Let the position and the type
        // scale travel together while outgoing and incoming words fade.
        const dx = first && last ? mix(first.dx, last.dx, t) : (first ?? last).dx;
        // Dim only the changing words before they obscure a passing phrase.
        const opacity =
          first && last && !fade ? 1 : Math.max(0, !last || fade === 'out' ? 1 - 2 * t : 2 * t - 1) ** 2.5;
        attrs(el.children[i], { x: n.x + dx, y: n.y, opacity });
      });
      return;
    }
    el._words = null;
    const value = localized(n.value, lang),
      lines = value.split('\n');
    if (el._value !== value) {
      if (el._value != null && el.children.length === lines.length) {
        for (let i = 0; i < lines.length; i++)
          if (el.children[i].textContent !== lines[i]) el.children[i].textContent = lines[i];
      } else {
        const spans = lines.map((line) => {
          const s = element('tspan');
          s.textContent = line;
          return s;
        });
        el.replaceChildren(...spans);
      }
      el._value = value;
    }
    const widest = n.maxWidth ? Math.max(...lines.map((line) => textWidth(n, line))) : 0;
    const k = widest > n.maxWidth ? n.maxWidth / widest : 1;
    attrs(el, {
      'font-family': fontFamily(n),
      'font-size': n.size * k,
      'font-weight': Math.round(n.weight),
      'letter-spacing': n.tracking * k,
      'dominant-baseline': 'central',
      'text-anchor': n.align,
    });
    for (let i = 0; i < lines.length; i++)
      attrs(el.children[i], { x: n.x, y: n.y + (i - (lines.length - 1) / 2) * n.lineHeight * k });
  }

  return { textWidth, formulaBox, mathShape, drawMath, drawText, drawInline, anchor, matchPhrase };
}
