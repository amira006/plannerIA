import { Fragment } from 'react';

// Mini rendu Markdown (gras, titres, listes, tableaux) sans dépendance externe
const inline = (text, keyPrefix = '') => {
  const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter((x) => x !== '');
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={keyPrefix + i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={keyPrefix + i} className="px-1 rounded bg-black/20 text-[0.85em]">{part.slice(1, -1)}</code>;
    return <Fragment key={keyPrefix + i}>{part}</Fragment>;
  });
};

const splitRow = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
const isSeparator = (line) => /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(line.trim());

export default function ChatMessage({ text }) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    if (line.trim().startsWith('```')) { // bloc de code
      const code = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) { code.push(lines[i]); i++; }
      i++;
      blocks.push({ type: 'code', text: code.join('\n') });
    } else if (line.trim().startsWith('|')) { // tableau
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) { if (!isSeparator(lines[i])) rows.push(splitRow(lines[i])); i++; }
      blocks.push({ type: 'table', rows });
    } else if (/^\s*(?:[-*•])\s+/.test(line)) { // liste à puces
      const items = [];
      while (i < lines.length && /^\s*(?:[-*•])\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*(?:[-*•])\s+/, '')); i++; }
      blocks.push({ type: 'ul', items });
    } else if (/^\s*\d+[.)]\s+/.test(line)) { // liste numérotée
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+[.)]\s+/, '')); i++; }
      blocks.push({ type: 'ol', items });
    } else if (/^#{1,4}\s+/.test(line)) { // titre
      blocks.push({ type: 'h', text: line.replace(/^#{1,4}\s+/, '') }); i++;
    } else { // paragraphe
      const para = [];
      while (i < lines.length && lines[i].trim() && !/^\s*(?:[-*•]|\d+[.)]|#{1,4})\s+/.test(lines[i]) && !lines[i].trim().startsWith('|') && !lines[i].trim().startsWith('```')) { para.push(lines[i]); i++; }
      blocks.push({ type: 'p', text: para.join(' ') });
    }
  }

  return (
    <div className="space-y-2 leading-relaxed">
      {blocks.map((b, bi) => {
        if (b.type === 'code') return <pre key={bi} className="overflow-x-auto rounded-lg bg-black/30 p-3 text-xs font-mono"><code>{b.text}</code></pre>;
        if (b.type === 'h') return <p key={bi} className="font-semibold">{inline(b.text, `h${bi}-`)}</p>;
        if (b.type === 'p') return <p key={bi}>{inline(b.text, `p${bi}-`)}</p>;
        if (b.type === 'ul') return <ul key={bi} className="list-disc pl-5 space-y-1">{b.items.map((it, k) => <li key={k}>{inline(it, `u${bi}${k}-`)}</li>)}</ul>;
        if (b.type === 'ol') return <ol key={bi} className="list-decimal pl-5 space-y-1">{b.items.map((it, k) => <li key={k}>{inline(it, `o${bi}${k}-`)}</li>)}</ol>;
        const [head, ...body] = b.rows;
        return (
          <div key={bi} className="overflow-x-auto">
            <table className="text-xs border-collapse w-full">
              {head && <thead><tr>{head.map((c, k) => <th key={k} className="text-left font-semibold px-2 py-1.5 border-b border-white/20">{inline(c, `th${k}-`)}</th>)}</tr></thead>}
              <tbody>{body.map((r, ri) => <tr key={ri} className="border-b border-white/10 align-top">{r.map((c, k) => <td key={k} className="px-2 py-1.5">{inline(c, `td${ri}${k}-`)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}