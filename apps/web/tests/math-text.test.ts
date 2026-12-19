import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMathSegments } from '../src/components/ui/MathText/math-parser.ts';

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
});
