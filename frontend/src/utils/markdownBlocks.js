/**
 * Parser for the small Markdown subset used in video summaries: headings, lists (with indented
 * sub-items), tables, quotes, rules, **bold** and *italic*. It returns plain data, never HTML.
 */

const HEADING = /^#{1,6}\s+(.*)$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const BULLET = /^(\s*)[-*•]\s+(.*)$/;
const NUMBERED = /^(\s*)(\d+)[.)]\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
const TABLE_ROW = /^\s*\|(.*?)\|?\s*$/;
const TABLE_DIVIDER = /^\s*\|?[\s:|-]*-[\s:|-]*\|?\s*$/;

/** @returns {{ text: string, style: 'plain' | 'bold' | 'italic' }[]} */
export function parseInline(text) {
  const parts = [];
  const pattern = /\*\*(.+?)\*\*|\*(?![\s*])([^*]+?)(?<!\s)\*/g;
  let last = 0;
  for (const match of String(text).matchAll(pattern)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index), style: 'plain' });
    parts.push(match[1] != null ? { text: match[1], style: 'bold' } : { text: match[2], style: 'italic' });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), style: 'plain' });
  return parts;
}

export function parseMarkdownBlocks(source) {
  const blocks = [];
  // A blank line ends a paragraph, quote or table, but not a list: items are often spaced out.
  let afterBlank = false;

  function open(type, create) {
    const last = blocks[blocks.length - 1];
    if (last?.type === type && (!afterBlank || type === 'list')) return last;
    const block = create();
    blocks.push(block);
    return block;
  }

  for (const line of String(source || '').split(/\r?\n/)) {
    if (!line.trim()) {
      afterBlank = true;
      continue;
    }
    const heading = line.match(HEADING);
    const numbered = line.match(NUMBERED);
    const bullet = line.match(BULLET);
    const quote = line.match(QUOTE);
    const tableRow = line.match(TABLE_ROW);

    if (RULE.test(line)) {
      blocks.push({ type: 'rule' });
    } else if (heading) {
      blocks.push({ type: 'heading', text: heading[1] });
    } else if (numbered || bullet) {
      const [, indent] = numbered || bullet;
      open('list', () => ({ type: 'list', items: [] })).items.push({
        marker: numbered ? `${numbered[2]}.` : '•',
        nested: indent.length >= 2,
        text: numbered ? numbered[3] : bullet[2],
      });
    } else if (tableRow) {
      const table = open('table', () => ({ type: 'table', header: null, rows: [] }));
      if (TABLE_DIVIDER.test(line)) {
        if (!table.header) table.header = table.rows.pop() ?? null;
      } else {
        table.rows.push(tableRow[1].split('|').map((cell) => cell.trim()));
      }
    } else if (quote) {
      open('quote', () => ({ type: 'quote', lines: [] })).lines.push(quote[1]);
    } else {
      open('paragraph', () => ({ type: 'paragraph', lines: [] })).lines.push(line.trim());
    }
    afterBlank = false;
  }
  return blocks;
}
