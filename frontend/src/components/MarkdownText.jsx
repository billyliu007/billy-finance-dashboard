import { Fragment } from 'react';
import { parseInline, parseMarkdownBlocks } from '../utils/markdownBlocks.js';

function Inline({ text }) {
  return parseInline(text).map((part, i) => {
    if (part.style === 'bold') return <strong key={i}>{part.text}</strong>;
    if (part.style === 'italic') return <em key={i}>{part.text}</em>;
    return <Fragment key={i}>{part.text}</Fragment>;
  });
}

function Lines({ lines }) {
  return lines.map((line, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      <Inline text={line} />
    </Fragment>
  ));
}

function Block({ block }) {
  switch (block.type) {
    case 'heading':
      return <h4><Inline text={block.text} /></h4>;
    case 'rule':
      return <hr />;
    case 'quote':
      return <blockquote><Lines lines={block.lines} /></blockquote>;
    case 'list':
      return (
        <ul>
          {block.items.map((item, i) => (
            <li key={i} className={item.nested ? 'nested' : undefined}>
              <span className="markdownMarker">{item.marker}</span>
              <span><Inline text={item.text} /></span>
            </li>
          ))}
        </ul>
      );
    case 'table':
      return (
        <div className="markdownTableWrap">
          <table>
            {block.header && (
              <thead>
                <tr>{block.header.map((cell, i) => <th key={i}><Inline text={cell} /></th>)}</tr>
              </thead>
            )}
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>{row.map((cell, i) => <td key={i}><Inline text={cell} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return <p><Lines lines={block.lines} /></p>;
  }
}

/** Renders the Markdown subset described in utils/markdownBlocks.js as React elements. */
export default function MarkdownText({ source }) {
  return (
    <div className="markdownText">
      {parseMarkdownBlocks(source).map((block, i) => <Block key={i} block={block} />)}
    </div>
  );
}
