import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudentCredentialsCsv,
  buildWhatsAppBroadcastCsv,
  buildWhatsAppShareUrl,
  formatClassroomInviteWhatsAppMessage,
  formatQuizResultWhatsAppMessage,
  normalizeIndianPhone,
} from '../src/lib/utils/whatsapp.ts';

test('normalizeIndianPhone prefixes 91 for 10-digit and leading-zero Indian numbers', () => {
  assert.equal(normalizeIndianPhone('9876543210'), '919876543210');
  assert.equal(normalizeIndianPhone('098765-43210'), '919876543210');
  assert.equal(normalizeIndianPhone('+91 98765 43210'), '919876543210');
  assert.equal(normalizeIndianPhone('+1 (415) 555-2671'), '14155552671');
  assert.equal(normalizeIndianPhone(''), '');
  assert.equal(normalizeIndianPhone(null), '');
});

test('formatQuizResultWhatsAppMessage renders English and Hindi score reports accurately', () => {
  const en = formatQuizResultWhatsAppMessage({
    studentName: 'Aarav Sharma',
    quizTitle: 'NEET Biology Mock 1',
    score: 142.5,
    totalMarks: 180,
    percentage: 79.17,
    correctCount: 37,
    wrongCount: 6,
    unansweredCount: 2,
    negativeMarksDeducted: 5.5,
    resultUrl: 'https://inquizia.ai/attempts/abc/result',
    language: 'en',
  });

  assert.match(en, /Inquizia AI Test Result/);
  assert.match(en, /Student: Aarav Sharma/);
  assert.match(en, /Score: 142\.5 \/ 180 \(79\.17%\)/);
  assert.match(en, /37 Correct, 6 Wrong, 2 Skipped/);
  assert.match(en, /Negative Marking Penalty: -5\.5/);

  const hi = formatQuizResultWhatsAppMessage({
    studentName: 'आरव शर्मा',
    quizTitle: 'भौतिकी परीक्षा',
    score: 36,
    totalMarks: 40,
    percentage: 90,
    correctCount: 9,
    wrongCount: 1,
    unansweredCount: 0,
    language: 'hi',
  });

  assert.match(hi, /परीक्षा परिणाम/);
  assert.match(hi, /अंक: 36 \/ 40 \(90%\)/);
  assert.match(hi, /सही 9, गलत 1, अनुत्तरित 0/);
});

test('buildWhatsAppShareUrl creates phone-targeted and contact-picker wa.me URLs', () => {
  const targeted = buildWhatsAppShareUrl('9876543210', 'Hello World');
  assert.equal(targeted, 'https://wa.me/919876543210?text=Hello%20World');

  const picker = buildWhatsAppShareUrl(null, 'Score: 10/10');
  assert.equal(picker, 'https://wa.me/?text=Score%3A%2010%2F10');
});

test('formatClassroomInviteWhatsAppMessage includes classroom name, code, and URL', () => {
  const msg = formatClassroomInviteWhatsAppMessage({
    classroomName: 'Class 12 Physics',
    organizationName: 'Apex Academy',
    inviteCode: 'PHY4K9M2',
    joinUrl: 'https://inquizia.ai/join/PHY4K9M2',
  });
  assert.match(msg, /Class 12 Physics \(Apex Academy\)/);
  assert.match(msg, /Invite Code: PHY4K9M2/);
  assert.match(msg, /https:\/\/inquizia\.ai\/join\/PHY4K9M2/);
});

test('buildWhatsAppBroadcastCsv prioritizes parentPhone and escapes commas/newlines', () => {
  const csv = buildWhatsAppBroadcastCsv([
    {
      studentName: 'Sharma, Aarav',
      phone: '9876543210',
      parentPhone: '9811122233',
      score: 45,
      totalMarks: 50,
      percentage: 90,
      quizTitle: 'Weekly Test',
    },
    {
      studentName: 'Priya',
      phone: '9876500001',
      parentPhone: null,
      score: 40,
      totalMarks: 50,
      percentage: 80,
      quizTitle: 'Weekly Test',
    },
  ]);

  assert.match(csv, /^student_name,recipient_phone,recipient_type,/);
  assert.match(csv, /"Sharma, Aarav",919811122233,parent,45,50,90,/);
  assert.match(csv, /Priya,919876500001,student,40,50,80,/);
});

test('buildStudentCredentialsCsv formats bulk import credential export cleanly', () => {
  const csv = buildStudentCredentialsCsv([
    {
      rowNumber: 2,
      username: 'aarav_s',
      email: 'aarav@school.in',
      phone: '9876543210',
      parentPhone: '9811122233',
      rollNumber: 'R-101',
      classroomName: 'Class 10A',
      tempPassword: 'Abc9Xy23',
      status: 'created',
    },
  ]);

  assert.match(csv, /^row_number,username,email,phone,parent_phone,roll_number,classroom,temp_password,status,note/);
  assert.match(csv, /2,aarav_s,aarav@school\.in,9876543210,9811122233,R-101,Class 10A,Abc9Xy23,created,/);
});
