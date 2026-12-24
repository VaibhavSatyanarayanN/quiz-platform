import test from 'node:test';
import assert from 'node:assert/strict';
import { detectSpeechLang, stripMathForSpeech } from '../src/lib/utils/tts.ts';
import {
  countWords,
  createDefaultRichConfig,
  formatQuestionTypeLabel,
  isChoiceQuestionType,
  isRichAnswerProvided,
} from '../src/lib/utils/rich-questions.ts';

test('stripMathForSpeech converts LaTeX formulas into readable speech text', () => {
  assert.equal(
    stripMathForSpeech('Solve $\\frac{x}{2} + \\sqrt{9} = 5$'),
    'Solve x over 2 + square root of 9 = 5',
  );
  assert.equal(
    stripMathForSpeech('Area is $\\pi r^2$ and $a \\times b$'),
    'Area is pi r squared and a times b',
  );
  assert.equal(
    stripMathForSpeech('The capital of India is _____.'),
    'The capital of India is blank .',
  );
  assert.equal(
    stripMathForSpeech('Trace:\n```python\nprint(1)\n```\nwith `len(x)`.'),
    'Trace: code snippet with len(x) .',
  );
});

test('detectSpeechLang selects appropriate Indian language BCP-47 locales', () => {
  assert.equal(detectSpeechLang('प्रकाश संश्लेषण क्या है?'), 'hi-IN');
  assert.equal(detectSpeechLang('தமிழ் இலக்கணம்'), 'ta-IN');
  assert.equal(detectSpeechLang('What is Newton second law?'), 'en-IN');
});

test('isChoiceQuestionType and isRichAnswerProvided classify all question types accurately', () => {
  assert.equal(isChoiceQuestionType('single_choice'), true);
  assert.equal(isChoiceQuestionType('multiple_choice'), true);
  assert.equal(isChoiceQuestionType('true_false'), true);
  assert.equal(isChoiceQuestionType('code_snippet'), true);
  assert.equal(isChoiceQuestionType('coding'), false);
  assert.equal(isChoiceQuestionType('fill_in_blank'), false);
  assert.equal(isChoiceQuestionType('ordering'), false);
  assert.equal(isChoiceQuestionType('matching'), false);
  assert.equal(isChoiceQuestionType('open_ended'), false);

  assert.equal(isRichAnswerProvided('coding', { textAnswer: 'return x * 2', codeLanguage: 'python' }), true);
  assert.equal(isRichAnswerProvided('coding', { textAnswer: '   ' }), false);
  assert.equal(isRichAnswerProvided('fill_in_blank', { textAnswer: '9.81' }), true);
  assert.equal(isRichAnswerProvided('fill_in_blank', { textAnswer: '   ' }), false);
  assert.equal(
    isRichAnswerProvided('ordering', { orderedItemIds: ['item-1', 'item-2'] }),
    true,
  );
  assert.equal(
    isRichAnswerProvided('matching', { matchedPairs: { p1: 'Water' } }),
    true,
  );
  assert.equal(isRichAnswerProvided('matching', { matchedPairs: { p1: '' } }), false);
  assert.equal(countWords('Chlorophyll captures sunlight energy'), 4);
  assert.equal(formatQuestionTypeLabel('matching'), 'Match the Following');
  assert.equal(formatQuestionTypeLabel('code_snippet'), 'Code Snippet');
  assert.equal(formatQuestionTypeLabel('coding'), 'Coding Question');
  assert.ok(createDefaultRichConfig('ordering')?.items?.length === 3);
  assert.equal(createDefaultRichConfig('coding')?.programmingLanguage, 'python');
});
