import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasRichMarkup,
  parseMathSegments,
} from '../src/components/ui/MathText/math-parser.ts';
import {
  formatCodeLanguageLabel,
  tokenizeCode,
} from '../src/components/ui/MathText/code-highlight.ts';

test('Phase 1 — MathText LaTeX Parser', async (t) => {
  await t.test('returns single text segment when no dollar signs exist', () => {
    const res = parseMathSegments('What is the capital of India? भारत की राजधानी क्या है?');
    assert.deepEqual(res, [
      { type: 'text', content: 'What is the capital of India? भारत की राजधानी क्या है?' },
    ]);
  });

  await t.test('parses inline math expressions ($...$) alongside Hindi and English prose', () => {
    const res = parseMathSegments('समीकरण $x^2 + 2x + 1 = 0$ का मान ज्ञात करें।');
    assert.deepEqual(res, [
      { type: 'text', content: 'समीकरण ' },
      { type: 'inline', content: 'x^2 + 2x + 1 = 0' },
      { type: 'text', content: ' का मान ज्ञात करें।' },
    ]);
  });

  await t.test('parses block display equations ($$...$$)', () => {
    const res = parseMathSegments('Solve: $$\\int_0^1 x^2 \\, dx$$ carefully.');
    assert.deepEqual(res, [
      { type: 'text', content: 'Solve: ' },
      { type: 'block', content: '\\int_0^1 x^2 \\, dx' },
      { type: 'text', content: ' carefully.' },
    ]);
  });

  await t.test('handles escaped dollar signs and currency safely without breaking prose', () => {
    const res = parseMathSegments('Price is \\$50 and $100 or $200 today.');
    // \$50 -> literal $50; "$100 or " ends with space before second $ so treated as literal text
    assert.equal(res.every((s) => s.type === 'text'), true);
    assert.equal(res.map((s) => s.content).join(''), 'Price is $50 and $100 or $200 today.');
  });

  await t.test('parses fenced Markdown code blocks and inline code without misparsing $ inside code', () => {
    const prompt =
      'What does this print?\n```javascript\nconst total = `$${price} and $${tax}`;\nconsole.log(total);\n```\nUse `O(1)` space and complexity $O(n)$.';
    const res = parseMathSegments(prompt);

    const codeBlock = res.find((s) => s.type === 'code_block');
    assert.ok(codeBlock);
    assert.equal(codeBlock.language, 'javascript');
    assert.equal(
      codeBlock.content,
      'const total = `$${price} and $${tax}`;\nconsole.log(total);',
    );

    const inlineCode = res.find((s) => s.type === 'inline_code');
    assert.deepEqual(inlineCode, { type: 'inline_code', content: 'O(1)' });

    const inlineMath = res.find((s) => s.type === 'inline');
    assert.deepEqual(inlineMath, { type: 'inline', content: 'O(n)' });

    assert.equal(hasRichMarkup(prompt), true);
    assert.equal(hasRichMarkup('Plain question without math or code'), false);
  });

  await t.test('tokenizes syntax tokens and formats language labels cleanly', () => {
    const tokens = tokenizeCode('def add(a, b):\n    # sum\n    return a + 1', 'py');
    assert.equal(tokens.some((tok) => tok.type === 'keyword' && tok.value === 'def'), true);
    assert.equal(tokens.some((tok) => tok.type === 'function' && tok.value === 'add'), true);
    assert.equal(tokens.some((tok) => tok.type === 'comment' && tok.value === '# sum'), true);
    assert.equal(tokens.some((tok) => tok.type === 'number' && tok.value === '1'), true);
    assert.equal(formatCodeLanguageLabel('py'), 'Python');
    assert.equal(formatCodeLanguageLabel('cpp'), 'C++');
    assert.equal(formatCodeLanguageLabel(undefined), 'Code');
  });
});
