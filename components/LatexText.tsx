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

function renderKatexSafe(expression: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expression, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return expression;
  }
}

export function LatexText({ text, className = '' }: LatexTextProps) {
  if (!text) return null;

  const segments = parseLatexSegments(text);

  return (
    <span className={className}>
      {segments.map((segment, index) => {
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
      })}
    </span>
  );
}
