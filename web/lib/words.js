// Words for the page's visitors (WB-16): an effect's or a parameter's plain title, and text that holds `code` marks put into
// an element without any markup being read. Both are small and take no page, so that they can be tested on their own.

/**
 * The title a visitor sees for an effect or a parameter: its `title` when it has one (web/effects.json gives each effect
 * one), otherwise its name with the hyphens as spaces and a capital first letter, so that `colour-suppression` reads
 * "Colour suppression". The name stays what the page and the profiles identify it by.
 */
export function title(entry) {
  if (typeof entry?.title === 'string' && entry.title.trim()) return entry.title;
  const name = String(entry?.name ?? '').replace(/-/g, ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// A closed pair of backticks with something between them, and no backtick inside. A lone backtick, or an empty pair, is text.
const CODE = /`([^`]+)`/g;

/**
 * Puts `text` into `element`, replacing what it holds. The parts between a pair of backticks become `<code>` elements and
 * the rest text nodes. It is built with `createElement` and `textContent` only, never `innerHTML`, since a profile file is
 * a visitor's and its words must stay words: markup in `text` is shown as written.
 */
export function putText(element, text) {
  const parts = [];
  const source = String(text ?? '');
  let from = 0;
  for (const found of source.matchAll(CODE)) {
    if (found.index > from) parts.push(document.createTextNode(source.slice(from, found.index)));
    const code = document.createElement('code');
    code.textContent = found[1];
    parts.push(code);
    from = found.index + found[0].length;
  }
  if (from < source.length) parts.push(document.createTextNode(source.slice(from)));
  element.replaceChildren(...parts);
  return element;
}
