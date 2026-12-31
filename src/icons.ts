/**
 * The interface's own small painted icons. Words are written with a plain symbol where an icon goes
 * ("🏁 Go!"); these helpers show our picture there instead. The pictures are all in one sheet,
 * `ui/icons.webp`, painted by `tools/menu-art/icons.mjs` in the order of `ICONS`.
 *
 * What people out in the town say keeps its emoji (`drive/chatter.ts`): show that with `textContent`.
 */

/** Each icon's name and the symbols it stands in for, in the sheet's order: along each row, then down. */
export const ICONS = {
  taxi: '🚕', hatchback: '🚗', pickup: '🛻', tractor: '🚜', bus: '🚌', stop: '🚏', building: '🏛', shop: '📍',
  student: '🎒', farmer: '🧑‍🌾', professor: '👩‍🏫', grandma: '👵', football: '🏈', cyclist: '🚴', puppy: '🐶', walking: '🚶',
  dizzy: '😵', cross: '😠', laughing: '😂', covering: '🙉', wave: '👋', hail: '🙋', talking: '💬', frisbee: '🥏',
  tree: '🌳', flag: '🏁', controller: '🎮', dust: '💨', trophy: '🏆', party: '🎉', bolt: '⚡', suitcase: '🧳',
  jump: '🛫', smash: '💥', alarm: '⏰', hourglass: '⌛', stopwatch: '⏱', sound: '🔊', muted: '🔇', bell: '🔔',
  snow: '❄', rain: '☂🌧', cloud: '☁', fog: '≋', moon: '☾', sun: '☀', star: '★', emptyStar: '☆',
  cheese: '🧀', sofa: '🛋', parcel: '📦', wheat: '🌾', smile: '😊', books: '📚', lentil: '🟡', cook: '🧑‍🍳',
} as const;

export type IconName = keyof typeof ICONS;

/** How many icons sit side by side in the sheet. */
export const ICON_COLUMNS = 8;

const NAMES = Object.keys(ICONS) as IconName[];
/** Symbols made of several joined characters (a farmer) stay whole; any other entry is one icon per character. */
const nameOf = new Map<string, IconName>(NAMES.flatMap((name) => {
  const symbols: string = ICONS[name];
  return (symbols.includes('\u200d') ? [symbols] : [...symbols]).map((symbol) => [symbol, name] as const);
}));
/** Any of the symbols, with the invisible "show as a picture" mark that sometimes follows. */
const SYMBOL = new RegExp(`(${[...nameOf.keys()].sort((a, b) => b.length - a.length).join('|')})\\uFE0F?`, 'u');

export type WordPart = string | { icon: IconName };

/** Splits words into plain text and icons, in order. Symbols we have no icon for stay in the text. */
export function iconParts(words: string): WordPart[] {
  return words.split(SYMBOL).flatMap((part, i): WordPart[] => (i % 2 ? [{ icon: nameOf.get(part)! }] : part ? [part] : []));
}

/** Where an icon is in the sheet. */
export function iconPlace(name: IconName): { column: number; row: number } {
  const at = NAMES.indexOf(name);
  return { column: at % ICON_COLUMNS, row: Math.floor(at / ICON_COLUMNS) };
}

/** One icon as tall as the words around it. It's decoration: screen readers skip it. */
function iconElement(name: IconName): HTMLElement {
  const { column, row } = iconPlace(name);
  const el = document.createElement('i');
  el.className = 'icon';
  el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--column', String(column));
  el.style.setProperty('--row', String(row));
  return el;
}

/** Words ready to add to the page, as text and icons. Safe for names from the map data: nothing is read as HTML. */
export function iconNodes(words: string): (string | HTMLElement)[] {
  return iconParts(words).map((part) => (typeof part === 'string' ? part : iconElement(part.icon)));
}

const shown = new WeakMap<Element, string>();

/**
 * Like setting `textContent`, with icons. Does nothing while the words stay the same, so it can be called
 * every frame; an element written this way should always be written this way.
 */
export function setIconText(el: Element, words: string): void {
  if (shown.get(el) === words) return;
  shown.set(el, words);
  el.replaceChildren(...iconNodes(words));
}

/** Swaps the symbols already in part of the page (made from a fixed template) for icons. */
export function paintIcons(root: Element): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  for (const text of texts) if (SYMBOL.test(text.data)) text.replaceWith(...iconNodes(text.data));
}
