import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatLiveInviteWhatsApp,
  formatLivePin,
  formatLiveResultWhatsApp,
  getPodiumTopThree,
  sanitizePinInput,
} from '../src/lib/utils/live.ts';

test('sanitizePinInput strips non-digits and clamps to 6 characters', () => {
  assert.equal(sanitizePinInput('482-915'), '482915');
  assert.equal(sanitizePinInput(' 48a 291599 '), '482915');
  assert.equal(sanitizePinInput(''), '');
});

test('formatLivePin adds clean 3-3 spacing for projector readability', () => {
  assert.equal(formatLivePin('482915'), '482 915');
  assert.equal(formatLivePin('482'), '482');
  assert.equal(formatLivePin('4829'), '482 9');
});

test('getPodiumTopThree returns top 3 ranked participants in order', () => {
  const podium = getPodiumTopThree([
    { rank: 3, participantId: '3', displayName: 'C', score: 200, correctCount: 2, wrongCount: 1, bestStreak: 1 },
    { rank: 1, participantId: '1', displayName: 'A', score: 500, correctCount: 3, wrongCount: 0, bestStreak: 3 },
    { rank: 4, participantId: '4', displayName: 'D', score: 100, correctCount: 1, wrongCount: 2, bestStreak: 1 },
    { rank: 2, participantId: '2', displayName: 'B', score: 350, correctCount: 2, wrongCount: 1, bestStreak: 2 },
  ]);

  assert.deepEqual(
    podium.map((p) => p.displayName),
    ['A', 'B', 'C'],
  );
});

test('formatLiveInviteWhatsApp and formatLiveResultWhatsApp produce clean messages', () => {
  const invite = formatLiveInviteWhatsApp({
    quizTitle: 'Organic Chemistry Rapid Fire',
    pinCode: '482915',
    joinUrl: 'https://inquizia.ai/live?pin=482915',
  });
  assert.match(invite, /Join PIN: 482 915/);
  assert.match(invite, /Organic Chemistry Rapid Fire/);

  const score = formatLiveResultWhatsApp({
    displayName: 'Priya',
    quizTitle: 'Organic Chemistry Rapid Fire',
    rank: 1,
    totalParticipants: 34,
    score: 1450,
    correctCount: 9,
    totalQuestions: 10,
  });
  assert.match(score, /Rank: #1 of 34/);
  assert.match(score, /9\/10 correct/);
});
