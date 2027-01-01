const finite = Number.isFinite,
  pair = (p) => Array.isArray(p) && p.length === 2 && p.every(finite);
const fail = (where, msg) => {
  throw new Error(`${where}: ${msg}`);
};
function localizedText(value, langs, where) {
  if (typeof value === 'number' && finite(value)) return String(value);
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && langs.every((l) => typeof value[l] === 'string')) return value;
  fail(where, 'expected a string or all translations (' + langs.join(', ') + ')');
}
function color(value, theme, where) {
  if (typeof value === 'string' && value.startsWith('$')) {
    if (!Object.hasOwn(theme, value.slice(1)))
      fail(
        where,
        'unknown theme token ' + value + ' (define it in theme or use a built-in token such as $accent)',
      );
    value = theme[value.slice(1)];
  }
  if (value === 'none' || /^#[a-f0-9]{6}$/i.test(value)) return value;
  if (/^#[a-f0-9]{3}$/i.test(value)) return value.replace(/([a-f0-9])/gi, '$1$1');
  fail(where, 'use a theme token, #rgb, #rrggbb or "none", got ' + String(value));
}
export { finite, pair, fail, localizedText, color };
