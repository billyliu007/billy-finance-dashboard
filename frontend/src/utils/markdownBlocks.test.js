// Run with: npm run test:unit --prefix frontend
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseInline, parseMarkdownBlocks } from './markdownBlocks.js';

test('parseInline splits bold and italic and leaves stray asterisks alone', () => {
  assert.deepEqual(parseInline('at **$85,815**, on *apathy*'), [
    { text: 'at ', style: 'plain' },
    { text: '$85,815', style: 'bold' },
    { text: ', on ', style: 'plain' },
    { text: 'apathy', style: 'italic' },
  ]);
  assert.deepEqual(parseInline('2 * 3 * 4'), [{ text: '2 * 3 * 4', style: 'plain' }]);
});

test('paragraphs split on blank lines; spaced-out list items stay in one list', () => {
  const blocks = parseMarkdownBlocks('One\n\nTwo\n1. a\n\n2. b\n  - c');
  assert.deepEqual(blocks.map((b) => b.type), ['paragraph', 'paragraph', 'list']);
  assert.deepEqual(blocks[2].items, [
    { marker: '1.', nested: false, text: 'a' },
    { marker: '2.', nested: false, text: 'b' },
    { marker: '•', nested: true, text: 'c' },
  ]);
});

test('a line starting with bold text is a paragraph, not a bullet', () => {
  assert.deepEqual(parseMarkdownBlocks('**Key points:** x'), [
    { type: 'paragraph', lines: ['**Key points:** x'] },
  ]);
});

test('tables, headings, quotes and rules', () => {
  assert.deepEqual(parseMarkdownBlocks('## H\n| Y | R |\n|---|:-:|\n| 2018 | +40% |\n\n> q\n---'), [
    { type: 'heading', text: 'H' },
    { type: 'table', header: ['Y', 'R'], rows: [['2018', '+40%']] },
    { type: 'quote', lines: ['q'] },
    { type: 'rule' },
  ]);
});

test('empty input gives no blocks', () => {
  assert.deepEqual(parseMarkdownBlocks(null), []);
});
