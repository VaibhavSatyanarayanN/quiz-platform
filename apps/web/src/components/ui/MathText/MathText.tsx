import React, { useMemo } from 'react';
import katex from 'katex';
import {
  parseMathSegments,
  type MathSegment,
} from './math-parser.ts';
import {
  tokenizeCode,
  formatCodeLanguageLabel,
  type CodeTokenType,
} from './code-highlight.ts';

export {
  parseMathSegments,
  hasRichMarkup,
  type MathSegment,
} from './math-parser.ts';
export {
  tokenizeCode,
  formatCodeLanguageLabel,
  type CodeToken,
  type CodeTokenType,
} from './code-highlight.ts';

export interface MathTextProps {
  text: string | null | undefined;
  className?: string;
  style?: React.CSSProperties;
}

const TOKEN_CLASS_MAP: Record<CodeTokenType, string> = {
  plain: 'iq-tok-plain',
  comment: 'iq-tok-comment',
  string: 'iq-tok-string',
  keyword: 'iq-tok-keyword',
  number: 'iq-tok-number',
  builtin: 'iq-tok-builtin',
  function: 'iq-tok-function',
};

/**
 * Safely renders plain text mixed with Markdown code blocks (```lang ... ```),
 * inline code (`...`), and inline ($...$) / block ($$...$$) LaTeX equations.
 * Uses phrasing-safe HTML elements so it can safely appear inside headings,
 * buttons, paragraphs, and table cells.
 */
export const MathText: React.FC<MathTextProps> = ({ text, className, style }) => {
  const safeText = text ?? '';

  const rendered = useMemo(() => {
    const segments: MathSegment[] = parseMathSegments(safeText);
    if (segments.length === 1 && segments[0].type === 'text') {
      return segments[0].content;
    }

    return segments.map((seg, idx) => {
      if (seg.type === 'text') {
        let displayContent = seg.content;
        if (idx > 0 && segments[idx - 1].type === 'code_block') {
          displayContent = displayContent.replace(/^\r?\n/, '');
        }
        if (idx < segments.length - 1 && segments[idx + 1].type === 'code_block') {
          displayContent = displayContent.replace(/\r?\n$/, '');
        }
        if (!displayContent) return null;
        return <React.Fragment key={idx}>{displayContent}</React.Fragment>;
      }

      if (seg.type === 'inline_code') {
        return (
          <code key={idx} className="iq-inline-code">
            {seg.content}
          </code>
        );
      }

      if (seg.type === 'code_block') {
        const tokens = tokenizeCode(seg.content, seg.language);
        const langLabel = formatCodeLanguageLabel(seg.language);
        return (
          <span key={idx} className="iq-code-block">
            <span className="iq-code-header">
              <span className="iq-code-lang">{langLabel}</span>
            </span>
            <code className="iq-code-content">
              {tokens.map((tok, tIdx) => (
                <span key={tIdx} className={TOKEN_CLASS_MAP[tok.type]}>
                  {tok.value}
                </span>
              ))}
            </code>
          </span>
        );
      }

      const displayMode = seg.type === 'block';
      try {
        const html = katex.renderToString(seg.content, {
          displayMode,
          throwOnError: false,
          strict: 'ignore',
          output: 'htmlAndMathml',
        });

        if (displayMode) {
          return (
            <span
              key={idx}
              style={{ display: 'block', margin: '8px 0', overflowX: 'auto' }}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        return (
          <span
            key={idx}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      } catch {
        return (
          <React.Fragment key={idx}>
            {displayMode ? `$$${seg.content}$$` : `$${seg.content}$`}
          </React.Fragment>
        );
      }
    });
  }, [safeText]);

  return (
    <span className={className} style={style}>
      {rendered}
    </span>
  );
};
