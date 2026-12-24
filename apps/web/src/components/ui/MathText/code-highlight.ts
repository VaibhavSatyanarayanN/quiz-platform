export type CodeTokenType =
  | 'plain'
  | 'comment'
  | 'string'
  | 'keyword'
  | 'number'
  | 'builtin'
  | 'function';

export interface CodeToken {
  type: CodeTokenType;
  value: string;
}

const LANGUAGE_LABELS: Record<string, string> = {
  py: 'Python',
  python: 'Python',
  js: 'JavaScript',
  javascript: 'JavaScript',
  jsx: 'JSX',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  tsx: 'TSX',
  java: 'Java',
  c: 'C',
  cpp: 'C++',
  'c++': 'C++',
  cc: 'C++',
  cxx: 'C++',
  cs: 'C#',
  csharp: 'C#',
  'c#': 'C#',
  sql: 'SQL',
  go: 'Go',
  golang: 'Go',
  rs: 'Rust',
  rust: 'Rust',
  sh: 'Bash',
  bash: 'Bash',
  shell: 'Shell',
  zsh: 'Shell',
  html: 'HTML',
  xml: 'XML',
  css: 'CSS',
  json: 'JSON',
  php: 'PHP',
  rb: 'Ruby',
  ruby: 'Ruby',
  kotlin: 'Kotlin',
  kt: 'Kotlin',
  swift: 'Swift',
  dart: 'Dart',
};

export function formatCodeLanguageLabel(language?: string): string {
  const normalized = (language ?? '').trim().toLowerCase();
  if (!normalized) return 'Code';
  if (LANGUAGE_LABELS[normalized]) return LANGUAGE_LABELS[normalized];
  return normalized.length <= 4
    ? normalized.toUpperCase()
    : normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

const COMMON_KEYWORDS = new Set([
  'if', 'else', 'elif', 'for', 'while', 'do', 'switch', 'case', 'default',
  'break', 'continue', 'return', 'yield', 'try', 'catch', 'except', 'finally',
  'throw', 'raise', 'new', 'delete', 'typeof', 'instanceof', 'in', 'of',
  'is', 'not', 'and', 'or', 'as', 'with', 'pass', 'lambda', 'async', 'await',
  'function', 'def', 'fn', 'func', 'class', 'struct', 'enum', 'interface',
  'type', 'extends', 'implements', 'import', 'from', 'export', 'package',
  'public', 'private', 'protected', 'static', 'final', 'const', 'let', 'var',
  'mut', 'pub', 'impl', 'trait', 'match', 'void', 'int', 'float', 'double',
  'char', 'bool', 'boolean', 'string', 'long', 'short', 'unsigned', 'auto',
  'true', 'false', 'True', 'False', 'null', 'None', 'nil', 'undefined',
  'this', 'self', 'super', 'global', 'nonlocal', 'include', 'using',
  'namespace', 'template', 'typename', 'virtual', 'override', 'readonly',
]);

const SQL_KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET',
  'DELETE', 'CREATE', 'TABLE', 'DROP', 'ALTER', 'ADD', 'INDEX', 'JOIN',
  'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'ON', 'AS', 'GROUP', 'BY',
  'ORDER', 'ASC', 'DESC', 'HAVING', 'LIMIT', 'OFFSET', 'DISTINCT', 'UNION',
  'ALL', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'LIKE', 'BETWEEN', 'EXISTS',
  'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'PRIMARY', 'KEY', 'FOREIGN',
  'REFERENCES', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX',
]);

const COMMON_BUILTINS = new Set([
  'print', 'println', 'printf', 'scanf', 'console', 'log', 'len', 'range',
  'list', 'dict', 'set', 'tuple', 'str', 'map', 'filter', 'reduce', 'sum',
  'min', 'max', 'abs', 'sorted', 'enumerate', 'zip', 'input', 'open',
  'Math', 'Array', 'Object', 'String', 'Number', 'Boolean', 'Promise', 'JSON',
  'Date', 'Map', 'Set', 'RegExp', 'Error', 'System', 'out', 'cout', 'cin',
  'endl', 'std', 'vector', 'fmt', 'Println', 'Printf', 'Option', 'Result',
  'Some', 'Ok', 'Err', 'Vec', 'document', 'window', 'fetch',
]);

function isWordStart(ch: string): boolean {
  return /[A-Za-z_$]/.test(ch);
}

function isWordPart(ch: string): boolean {
  return /[A-Za-z0-9_$]/.test(ch);
}

/**
 * Lightweight, zero-dependency syntax tokenizer for rendering highlighted
 * code blocks safely as React nodes (no raw HTML injection).
 */
export function tokenizeCode(code: string, language?: string): CodeToken[] {
  if (!code) return [];

  const lang = (language ?? '').trim().toLowerCase();
  const isSql = lang === 'sql';
  const usesHashComment =
    lang === 'python' ||
    lang === 'py' ||
    lang === 'bash' ||
    lang === 'sh' ||
    lang === 'shell' ||
    lang === 'zsh' ||
    lang === 'ruby' ||
    lang === 'rb' ||
    lang === 'yaml' ||
    lang === 'yml';
  const usesDashComment = isSql;

  const tokens: CodeToken[] = [];
  let i = 0;

  const push = (type: CodeTokenType, value: string) => {
    if (!value) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === type) {
      prev.value += value;
    } else {
      tokens.push({ type, value });
    }
  };

  while (i < code.length) {
    const ch = code[i];
    const next = code[i + 1] ?? '';

    // Single-line comments: // ..., # ..., -- ...
    if (
      (ch === '/' && next === '/') ||
      (usesHashComment && ch === '#') ||
      (usesDashComment && ch === '-' && next === '-')
    ) {
      let end = code.indexOf('\n', i);
      if (end === -1) end = code.length;
      push('comment', code.slice(i, end));
      i = end;
      continue;
    }

    // Block comments: /* ... */
    if (ch === '/' && next === '*') {
      const closeIdx = code.indexOf('*/', i + 2);
      const end = closeIdx === -1 ? code.length : closeIdx + 2;
      push('comment', code.slice(i, end));
      i = end;
      continue;
    }

    // Python triple-quoted strings: """...""" or '''...'''
    if (
      (ch === '"' || ch === "'") &&
      code[i + 1] === ch &&
      code[i + 2] === ch
    ) {
      const delim = ch.repeat(3);
      const closeIdx = code.indexOf(delim, i + 3);
      const end = closeIdx === -1 ? code.length : closeIdx + 3;
      push('string', code.slice(i, end));
      i = end;
      continue;
    }

    // Standard strings: "...", '...', `...`
    if (ch === '"' || ch === "'" || ch === '`') {
      let j = i + 1;
      while (j < code.length) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === ch) {
          j += 1;
          break;
        }
        if (ch !== '`' && code[j] === '\n') {
          break;
        }
        j += 1;
      }
      push('string', code.slice(i, j));
      i = j;
      continue;
    }

    // Numeric literals (hex, binary, decimal, float)
    if (
      /[0-9]/.test(ch) &&
      (i === 0 || !isWordPart(code[i - 1]))
    ) {
      let j = i + 1;
      while (j < code.length && /[0-9a-fA-FxXbBoO._]/.test(code[j])) {
        j += 1;
      }
      push('number', code.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers, keywords, builtins, function calls
    if (isWordStart(ch)) {
      let j = i + 1;
      while (j < code.length && isWordPart(code[j])) {
        j += 1;
      }
      const word = code.slice(i, j);
      const nextNonSpaceIdx = (() => {
        let k = j;
        while (k < code.length && (code[k] === ' ' || code[k] === '\t')) k++;
        return k;
      })();

      if (isSql && SQL_KEYWORDS.has(word.toUpperCase())) {
        push('keyword', word);
      } else if (COMMON_KEYWORDS.has(word)) {
        push('keyword', word);
      } else if (COMMON_BUILTINS.has(word)) {
        push('builtin', word);
      } else if (code[nextNonSpaceIdx] === '(') {
        push('function', word);
      } else {
        push('plain', word);
      }
      i = j;
      continue;
    }

    push('plain', ch);
    i += 1;
  }

  return tokens;
}
