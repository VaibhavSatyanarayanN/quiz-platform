export interface MathSegment {
  type: 'text' | 'inline' | 'block';
  content: string;
}

/**
 * Splits a string containing optional LaTeX math ($...$ for inline, $$...$$ for display)
 * into safe text and math segments. Supports escaped dollar signs (\$).
 */
export function parseMathSegments(input: string): MathSegment[] {
  if (!input || !input.includes('$')) {
    return [{ type: 'text', content: input || '' }];
  }

  const segments: MathSegment[] = [];
  let i = 0;
  let textBuffer = '';

  const flushText = () => {
    if (textBuffer.length > 0) {
      segments.push({ type: 'text', content: textBuffer });
      textBuffer = '';
    }
  };

  while (i < input.length) {
    // Escaped dollar sign: \$ -> literal $
    if (input[i] === '\\' && input[i + 1] === '$') {
      textBuffer += '$';
      i += 2;
      continue;
    }

    // Block display math: $$...$$
    if (input[i] === '$' && input[i + 1] === '$') {
      const closeIdx = input.indexOf('$$', i + 2);
      if (closeIdx !== -1 && closeIdx > i + 2) {
        const expr = input.slice(i + 2, closeIdx).trim();
        if (expr.length > 0) {
          flushText();
          segments.push({ type: 'block', content: expr });
          i = closeIdx + 2;
          continue;
        }
      }
      textBuffer += '$$';
      i += 2;
      continue;
    }

    // Inline math: $...$
    if (input[i] === '$') {
      let closeIdx = -1;
      for (let j = i + 1; j < input.length; j++) {
        if (input[j] === '\\' && input[j + 1] === '$') {
          j++;
          continue;
        }
        if (input[j] === '\n') {
          break;
        }
        if (input[j] === '$') {
          closeIdx = j;
          break;
        }
      }

      if (closeIdx !== -1 && closeIdx > i + 1) {
        const expr = input.slice(i + 1, closeIdx);
        // Avoid mis-parsing currency like "$50 and $100" when expr starts/ends with space
        if (!expr.startsWith(' ') && !expr.endsWith(' ')) {
          flushText();
          segments.push({ type: 'inline', content: expr });
          i = closeIdx + 1;
          continue;
        }
      }

      textBuffer += '$';
      i += 1;
      continue;
    }

    textBuffer += input[i];
    i += 1;
  }

  flushText();
  return segments;
}
