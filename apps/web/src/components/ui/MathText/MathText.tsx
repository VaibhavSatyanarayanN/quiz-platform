import React, { useMemo } from 'react';
import katex from 'katex';
import { parseMathSegments } from './math-parser.ts';

export { parseMathSegments, type MathSegment } from './math-parser.ts';

export interface MathTextProps {
  text: string | null | undefined;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Safely renders plain text mixed with inline ($...$) and block ($$...$$) LaTeX equations via KaTeX.
 */
export const MathText: React.FC<MathTextProps> = ({ text, className, style }) => {
  const safeText = text ?? '';

  const rendered = useMemo(() => {
    const segments = parseMathSegments(safeText);
    if (segments.length === 1 && segments[0].type === 'text') {
      return segments[0].content;
    }

    return segments.map((seg, idx) => {
      if (seg.type === 'text') {
        return <React.Fragment key={idx}>{seg.content}</React.Fragment>;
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
