export interface MathSegment {
  type: 'text' | 'inline' | 'block' | 'inline_code' | 'code_block';
  content: string;
  language?: string;
}

/**
 * Splits a string containing Markdown fenced code blocks (```lang ... ```),
 * inline code (`...`), and LaTeX math ($...$ for inline, $$...$$ for display)
 * into safe, ordered segments.
 *
 * Code spans and fenced code blocks are parsed BEFORE math delimiters so dollar
 * signs inside source code (e.g. `${name}`, `$HOME`, `SELECT $1`) are never
 * misinterpreted as KaTeX math.
 */
export function parseMathSegments(input: string): MathSegment[] {
  if (!input || (!input.includes('$') && !input.includes('`'))) {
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
    // 1. Fenced Markdown code block: ```lang\n...\n```
    if (input[i] === '`' && input[i + 1] === '`' && input[i + 2] === '`') {
      const closeIdx = input.indexOf('```', i + 3);
      if (closeIdx !== -1) {
        const rawInner = input.slice(i + 3, closeIdx);
        let language: string | undefined;
        let codeBody = rawInner;

        const headerMatch = rawInner.match(/^([A-Za-z0-9_+#.-]*)[ \t]*\r?\n/);
        if (headerMatch) {
          const langCandidate = headerMatch[1].trim();
          if (langCandidate) {
            language = langCandidate;
          }
          codeBody = rawInner.slice(headerMatch[0].length);
        } else {
          codeBody = rawInner.trim();
        }

        // Remove a single trailing newline immediately before the closing fence
        codeBody = codeBody.replace(/\r?\n$/, '');

        if (codeBody.length > 0) {
          flushText();
          segments.push({
            type: 'code_block',
            content: codeBody,
            ...(language ? { language } : {}),
          });
          i = closeIdx + 3;
          continue;
        }
      }
      textBuffer += '```';
      i += 3;
      continue;
    }

    // 2. Double-backtick inline code: ``...``
    if (input[i] === '`' && input[i + 1] === '`') {
      const closeIdx = input.indexOf('``', i + 2);
      if (closeIdx !== -1 && closeIdx > i + 2) {
        const rawCode = input.slice(i + 2, closeIdx);
        if (!rawCode.includes('\n')) {
          const content = rawCode.trim();
          if (content.length > 0) {
            flushText();
            segments.push({ type: 'inline_code', content });
            i = closeIdx + 2;
            continue;
          }
        }
      }
      textBuffer += '``';
      i += 2;
      continue;
    }

    // 3. Single-backtick inline code: `...`
    if (input[i] === '`') {
      let closeIdx = -1;
      for (let j = i + 1; j < input.length; j++) {
        if (input[j] === '\n') {
          break;
        }
        if (input[j] === '`') {
          closeIdx = j;
          break;
        }
      }

      if (closeIdx !== -1 && closeIdx > i + 1) {
        const content = input.slice(i + 1, closeIdx);
        if (content.trim().length > 0) {
          flushText();
          segments.push({ type: 'inline_code', content });
          i = closeIdx + 1;
          continue;
        }
      }

      textBuffer += '`';
      i += 1;
      continue;
    }

    // 4. Escaped dollar sign: \$ -> literal $
    if (input[i] === '\\' && input[i + 1] === '$') {
      textBuffer += '$';
      i += 2;
      continue;
    }

    // 5. Block display math: $$...$$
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

    // 6. Inline math: $...$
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

/**
 * Returns true if the input contains any LaTeX math, Markdown fenced code block,
 * or inline code span that benefits from rendered rich preview.
 */
export function hasRichMarkup(input: string | null | undefined): boolean {
  if (!input || (!input.includes('$') && !input.includes('`'))) {
    return false;
  }
  return parseMathSegments(input).some((seg) => seg.type !== 'text');
}
