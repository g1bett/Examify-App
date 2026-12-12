import React from 'react';
import katex from 'katex';

interface LatexTextProps {
  text: string;
  className?: string;
}

interface TextSegment {
  type: 'text' | 'inline' | 'block';
  content: string;
}

type CellAlign = 'left' | 'center' | 'right';

interface ParsedTable {
  headers: string[];
  alignments: CellAlign[];
  rows: string[][];
}

type ContentBlock =
  | { type: 'text'; content: string }
  | { type: 'table'; table: ParsedTable };

/**
 * Splits a string into plain text, inline math ($...$), and block math ($$...$$).
 * Never throws on unclosed or malformed delimiters.
 */
function parseLatexSegments(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  // Match $$...$$ (multiline) or $...$ (single-line, non-empty, not starting/ending with space around single $)
  const regex = /(\$\$[\s\S]+?\$\$|\$(?!\s)(?:\\.|[^$\\])+(?<!\s)\$)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        content: input.slice(lastIndex, match.index),
      });
    }

    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({
        type: 'block',
        content: token.slice(2, -2).trim(),
      });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      segments.push({
        type: 'inline',
        content: token.slice(1, -1).trim(),
      });
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < input.length) {
    segments.push({
      type: 'text',
      content: input.slice(lastIndex),
    });
  }

  return segments;
}

const MAX_KATEX_CACHE_ENTRIES = 500;
const katexHtmlCache = new Map<string, string>();

function renderKatexSafe(expression: string, displayMode: boolean): string {
  const cacheKey = `${displayMode ? 'B' : 'I'}:${expression}`;
  const cached = katexHtmlCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  try {
    const rendered = katex.renderToString(expression, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
    if (katexHtmlCache.size >= MAX_KATEX_CACHE_ENTRIES) {
      const oldestKey = katexHtmlCache.keys().next().value;
      if (oldestKey !== undefined) {
        katexHtmlCache.delete(oldestKey);
      }
    }
    katexHtmlCache.set(cacheKey, rendered);
    return rendered;
  } catch {
    return expression;
  }
}

/**
 * Splits a Markdown table row into cells while ignoring `|` inside `$ ... $` math
 * (e.g. `$|x|$`) or escaped `\|`.
 */
function splitTableRow(line: string): string[] {
  const trimmed = line.trim();
  const stripped = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  let inMath = false;

  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i];
    const prev = i > 0 ? stripped[i - 1] : '';

    if (ch === '$' && prev !== '\\') {
      inMath = !inMath;
      current += ch;
      continue;
    }

    if (ch === '|' && !inMath && prev !== '\\') {
      cells.push(current.trim());
      current = '';
      continue;
    }

    current += ch;
  }

  cells.push(current.trim());
  return cells;
}

const SEPARATOR_CELL_REGEX = /^:?-{2,}:?$/;

function parseSeparatorLine(line: string): CellAlign[] | null {
  if (!line.includes('|')) return null;
  const cells = splitTableRow(line);
  if (cells.length < 2) return null;

  const alignments: CellAlign[] = [];
  for (const cell of cells) {
    const compact = cell.replace(/\s+/g, '');
    if (!SEPARATOR_CELL_REGEX.test(compact)) return null;
    const startsColon = compact.startsWith(':');
    const endsColon = compact.endsWith(':');
    if (startsColon && endsColon) alignments.push('center');
    else if (endsColon) alignments.push('right');
    else alignments.push('left');
  }

  return alignments;
}

function parseTabularBlock(
  lines: string[],
  startIdx: number
): { table: ParsedTable; nextIdx: number } | null {
  const startLine = lines[startIdx].trim();
  const beginMatch = startLine.match(/^\\begin\{tabular\}\{([^}]*)\}(.*)$/);
  if (!beginMatch) return null;

  const colSpec = beginMatch[1];
  const alignments: CellAlign[] = [];
  for (const ch of colSpec) {
    if (ch === 'c') alignments.push('center');
    else if (ch === 'r') alignments.push('right');
    else if (ch === 'l') alignments.push('left');
  }

  let body = beginMatch[2] || '';
  let idx = startIdx + 1;
  let foundEnd = body.includes('\\end{tabular}');

  while (!foundEnd && idx < lines.length) {
    body += '\n' + lines[idx];
    if (lines[idx].includes('\\end{tabular}')) {
      foundEnd = true;
    }
    idx++;
  }

  if (!foundEnd) return null;

  const endPos = body.indexOf('\\end{tabular}');
  const inner = body.slice(0, endPos);

  const rawRows = inner
    .replace(/\\hline/g, '')
    .replace(/\\cline\{[^}]*\}/g, '')
    .split(/\\\\/)
    .map((r) => r.trim())
    .filter(Boolean);

  if (rawRows.length === 0) return null;

  const parsedRows = rawRows.map((row) =>
    row.split(/(?<!\\)&/).map((cell) => cell.trim())
  );
  const colCount = Math.max(
    alignments.length,
    ...parsedRows.map((r) => r.length)
  );
  if (colCount < 1) return null;

  const normalizedAlignments: CellAlign[] = Array.from(
    { length: colCount },
    (_, i) => alignments[i] ?? 'center'
  );
  const normalizedRows = parsedRows.map((r) =>
    Array.from({ length: colCount }, (_, i) => r[i] ?? '')
  );

  // Skip one blank line directly after \end{tabular}
  let nextIdx = idx;
  if (nextIdx < lines.length && lines[nextIdx].trim() === '') {
    nextIdx++;
  }

  return {
    table: {
      headers: normalizedRows[0],
      alignments: normalizedAlignments,
      rows: normalizedRows.slice(1),
    },
    nextIdx,
  };
}

function parseBlocks(input: string): ContentBlock[] {
  if (!input.includes('|') && !input.includes('\\begin{tabular}')) {
    return [{ type: 'text', content: input }];
  }

  const lines = input.replace(/\r\n/g, '\n').split('\n');
  const blocks: ContentBlock[] = [];
  let textBuffer: string[] = [];

  const flushText = (trimTrailingBlank = false) => {
    if (trimTrailingBlank) {
      while (textBuffer.length > 0 && textBuffer[textBuffer.length - 1].trim() === '') {
        textBuffer.pop();
      }
    }
    if (textBuffer.length > 0) {
      blocks.push({ type: 'text', content: textBuffer.join('\n') });
      textBuffer = [];
    }
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // 1. LaTeX \begin{tabular}{...} ... \end{tabular}
    if (line.trim().startsWith('\\begin{tabular}')) {
      const parsedTabular = parseTabularBlock(lines, i);
      if (parsedTabular) {
        flushText(true);
        blocks.push({ type: 'table', table: parsedTabular.table });
        i = parsedTabular.nextIdx;
        continue;
      }
    }

    // 2. Markdown GFM table
    const nextLine = i + 1 < lines.length ? lines[i + 1] : '';
    const alignments = parseSeparatorLine(nextLine);

    if (line.includes('|') && alignments) {
      const headers = splitTableRow(line);
      if (headers.length >= 2) {
        flushText(true);

        const colCount = Math.max(headers.length, alignments.length);
        const normalizedHeaders = Array.from(
          { length: colCount },
          (_, idx) => headers[idx] ?? ''
        );
        const normalizedAlignments: CellAlign[] = Array.from(
          { length: colCount },
          (_, idx) => alignments[idx] ?? 'left'
        );

        const rows: string[][] = [];
        i += 2; // Skip header & separator lines
        while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
          const rowCells = splitTableRow(lines[i]);
          rows.push(
            Array.from({ length: colCount }, (_, idx) => rowCells[idx] ?? '')
          );
          i++;
        }

        // Skip one blank line directly following the table so whitespace-pre-line stays tidy
        if (i < lines.length && lines[i].trim() === '') {
          i++;
        }

        blocks.push({
          type: 'table',
          table: {
            headers: normalizedHeaders,
            alignments: normalizedAlignments,
            rows,
          },
        });
        continue;
      }
    }

    textBuffer.push(line);
    i++;
  }

  flushText(false);
  return blocks;
}

function renderLatexInline(content: string): React.ReactNode {
  const segments = parseLatexSegments(content);
  return segments.map((segment, index) => {
    if (segment.type === 'text') {
      return <React.Fragment key={index}>{segment.content}</React.Fragment>;
    }

    const displayMode = segment.type === 'block';
    const html = renderKatexSafe(segment.content, displayMode);

    if (displayMode) {
      return (
        <span
          key={index}
          className="block my-2 overflow-x-auto"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    return (
      <span
        key={index}
        className="inline-block align-baseline"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  });
}

function alignClass(align: CellAlign): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  return 'text-left';
}

export function hasEmbeddedTable(text: string): boolean {
  if (!text) return false;
  if (text.includes('\\begin{tabular}')) return true;
  if (!text.includes('|')) return false;
  return parseBlocks(text).some((b) => b.type === 'table');
}

function LatexTextInner({ text, className = '' }: LatexTextProps) {
  if (!text) return null;

  const blocks = parseBlocks(text);
  const hasTable = blocks.some((b) => b.type === 'table');

  if (!hasTable) {
    return <span className={className}>{renderLatexInline(text)}</span>;
  }

  return (
    <div className={`space-y-3 whitespace-normal ${className}`}>
      {blocks.map((block, idx) => {
        if (block.type === 'text') {
          return (
            <div key={idx} className="whitespace-pre-line">
              {renderLatexInline(block.content)}
            </div>
          );
        }

        const { headers, alignments, rows } = block.table;
        return (
          <div key={idx} className="my-2 overflow-x-auto">
            <table className="min-w-[240px] max-w-full border-collapse rounded-xl overflow-hidden border border-slate-200 bg-white text-sm shadow-xs">
              <thead>
                <tr className="bg-slate-100/90 border-b border-slate-200">
                  {headers.map((header, colIdx) => (
                    <th
                      key={colIdx}
                      className={`px-4 py-2 font-semibold text-slate-800 border-r last:border-r-0 border-slate-200 ${alignClass(alignments[colIdx])}`}
                    >
                      {renderLatexInline(header)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rowIdx) => (
                  <tr
                    key={rowIdx}
                    className="border-b last:border-b-0 border-slate-200 odd:bg-white even:bg-slate-50/40"
                  >
                    {row.map((cell, colIdx) => (
                      <td
                        key={colIdx}
                        className={`px-4 py-2 text-slate-700 border-r last:border-r-0 border-slate-200 ${alignClass(alignments[colIdx])}`}
                      >
                        {renderLatexInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

export const LatexText = React.memo(LatexTextInner);
