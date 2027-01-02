import React from 'react';
import { safeUrl } from './firebase';

/**
 * Safely renders simple educational text/markdown/limited HTML blocks into React elements
 * without ever using dangerouslySetInnerHTML.
 */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-[#142B4A]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={`${keyPrefix}-i-${idx++}`} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="font-mono text-[0.9em] bg-[#E9F4FF] text-[#142B4A] px-1.5 py-0.5 rounded"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const m = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (m) {
        const href = safeUrl(m[2]);
        if (href) {
          parts.push(
            <a
              key={`${keyPrefix}-a-${idx++}`}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#1769FF] underline underline-offset-2 hover:text-[#0E50CC]"
            >
              {m[1]}
            </a>,
          );
        } else {
          parts.push(m[1]);
        }
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function normalizeSimpleTags(input: string): string {
  return input
    .replace(/<\s*\/?\s*(strong|b)\s*>/gi, '**')
    .replace(/<\s*\/?\s*(em|i)\s*>/gi, '*')
    .replace(/<\s*h2[^>]*>/gi, '\n## ')
    .replace(/<\s*\/h2\s*>/gi, '\n')
    .replace(/<\s*h3[^>]*>/gi, '\n### ')
    .replace(/<\s*\/h3\s*>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '\n- ')
    .replace(/<\s*\/li\s*>/gi, '')
    .replace(/<\s*\/?(ul|ol|div|section|article|span|br\s*\/?)[^>]*>/gi, '\n')
    .replace(/<\s*p[^>]*>/gi, '\n')
    .replace(/<\s*\/p\s*>/gi, '\n')
    .replace(/<\s*blockquote[^>]*>/gi, '\n> ')
    .replace(/<\s*\/blockquote\s*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function SafeRichText({ content, className = '' }: { content: string; className?: string }) {
  const normalized = normalizeSimpleTags(content || '');
  const blocks = normalized.split('\n').map((line) => line.trim());

  const nodes: React.ReactNode[] = [];
  let listBuffer: { type: 'ul' | 'ol'; items: string[] } | null = null;
  let tableBuffer: string[] = [];

  const flushList = (key: string) => {
    if (!listBuffer) return;
    if (listBuffer.type === 'ul') {
      nodes.push(
        <ul key={key} className="list-disc pl-5 space-y-1.5 my-3 text-[#2B4263]">
          {listBuffer.items.map((it, i) => (
            <li key={`${key}-${i}`} className="leading-relaxed">
              {renderInline(it, `${key}-${i}`)}
            </li>
          ))}
        </ul>,
      );
    } else {
      nodes.push(
        <ol key={key} className="list-decimal pl-5 space-y-1.5 my-3 text-[#2B4263]">
          {listBuffer.items.map((it, i) => (
            <li key={`${key}-${i}`} className="leading-relaxed">
              {renderInline(it, `${key}-${i}`)}
            </li>
          ))}
        </ol>,
      );
    }
    listBuffer = null;
  };

  const flushTable = (key: string) => {
    if (tableBuffer.length === 0) return;
    const rows = tableBuffer
      .filter((r) => !/^\|[\s:-]+\|$/.test(r.replace(/\s/g, '')))
      .map((r) =>
        r
          .split('|')
          .slice(1, -1)
          .map((cell) => cell.trim()),
      )
      .filter((cells) => cells.length > 0);
    if (rows.length > 0) {
      nodes.push(
        <div key={key} className="overflow-x-auto my-4">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {rows[0].map((cell, i) => (
                  <th
                    key={`${key}-h-${i}`}
                    className="border border-[#DCE6F4] bg-[#E9F4FF] px-3 py-2 text-left font-semibold text-[#142B4A]"
                  >
                    {renderInline(cell, `${key}-h-${i}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(1).map((row, ri) => (
                <tr key={`${key}-r-${ri}`}>
                  {row.map((cell, ci) => (
                    <td
                      key={`${key}-c-${ri}-${ci}`}
                      className="border border-[#DCE6F4] px-3 py-2 text-[#2B4263]"
                    >
                      {renderInline(cell, `${key}-c-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    }
    tableBuffer = [];
  };

  blocks.forEach((line, idx) => {
    if (!line) {
      flushList(`ul-${idx}`);
      flushTable(`tbl-${idx}`);
      return;
    }

    if (line.startsWith('|') && line.endsWith('|')) {
      flushList(`ul-pre-${idx}`);
      tableBuffer.push(line);
      return;
    } else {
      flushTable(`tbl-end-${idx}`);
    }

    if (line.startsWith('## ')) {
      flushList(`ul-h2-${idx}`);
      nodes.push(
        <h2 key={`h2-${idx}`} className="font-display font-bold text-xl text-[#142B4A] mt-6 mb-2.5">
          {renderInline(line.slice(3), `h2-${idx}`)}
        </h2>,
      );
      return;
    }

    if (line.startsWith('### ')) {
      flushList(`ul-h3-${idx}`);
      nodes.push(
        <h3 key={`h3-${idx}`} className="font-display font-semibold text-lg text-[#142B4A] mt-5 mb-2">
          {renderInline(line.slice(4), `h3-${idx}`)}
        </h3>,
      );
      return;
    }

    if (line.startsWith('> ')) {
      flushList(`ul-q-${idx}`);
      nodes.push(
        <blockquote
          key={`q-${idx}`}
          className="bg-[#E9F4FF] rounded-xl px-4 py-3 my-4 text-[#142B4A] italic leading-relaxed"
        >
          {renderInline(line.slice(2), `q-${idx}`)}
        </blockquote>,
      );
      return;
    }

    if (/^[-*]\s+/.test(line)) {
      if (!listBuffer || listBuffer.type !== 'ul') {
        flushList(`ol-sw-${idx}`);
        listBuffer = { type: 'ul', items: [] };
      }
      listBuffer.items.push(line.replace(/^[-*]\s+/, ''));
      return;
    }

    if (/^\d+\.\s+/.test(line)) {
      if (!listBuffer || listBuffer.type !== 'ol') {
        flushList(`ul-sw-${idx}`);
        listBuffer = { type: 'ol', items: [] };
      }
      listBuffer.items.push(line.replace(/^\d+\.\s+/, ''));
      return;
    }

    flushList(`ul-p-${idx}`);
    nodes.push(
      <p key={`p-${idx}`} className="text-[15.5px] leading-relaxed text-[#2B4263] mb-3.5">
        {renderInline(line, `p-${idx}`)}
      </p>,
    );
  });

  flushList('ul-final');
  flushTable('tbl-final');

  return <div className={`pjok-prose ${className}`}>{nodes}</div>;
}
