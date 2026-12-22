export type WhatsAppLanguage = 'en' | 'hi';

export interface QuizResultWhatsAppParams {
  studentName: string;
  quizTitle: string;
  score: number;
  totalMarks: number;
  percentage: number | null | undefined;
  correctCount?: number | null;
  wrongCount?: number | null;
  unansweredCount?: number | null;
  negativeMarksDeducted?: number | null;
  resultUrl?: string;
  language?: WhatsAppLanguage;
}

export interface ClassroomInviteWhatsAppParams {
  classroomName: string;
  organizationName?: string | null;
  inviteCode: string;
  joinUrl: string;
  language?: WhatsAppLanguage;
}

export interface WhatsAppBroadcastRow {
  studentName: string;
  phone?: string | null;
  parentPhone?: string | null;
  score: number | null;
  totalMarks: number;
  percentage: number | null;
  correctCount?: number | null;
  wrongCount?: number | null;
  unansweredCount?: number | null;
  quizTitle: string;
  resultUrl?: string;
  language?: WhatsAppLanguage;
}

export interface StudentCredentialCsvRow {
  rowNumber: number;
  username: string;
  email: string;
  phone: string | null;
  parentPhone: string | null;
  rollNumber: string | null;
  classroomName: string | null;
  tempPassword: string;
  status: 'created' | 'skipped';
  note?: string;
}

export const SAMPLE_STUDENTS_CSV = [
  'name,email,phone,parent_phone,roll_number,classroom',
  'Aarav Sharma,aarav.sharma@nalandaacademy.in,9876543210,9811122233,R-101,Class 10A',
  'Priya Verma,,9876543211,9811122244,R-102,Class 10A',
  'Rohan Gupta,rohan.g@nalandaacademy.in,9876543212,9811122255,R-103,Class 10A',
].join('\n');

export function normalizeIndianPhone(rawPhone?: string | null): string {
  if (!rawPhone) return '';
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

export function formatQuizResultWhatsAppMessage(params: QuizResultWhatsAppParams): string {
  const {
    studentName,
    quizTitle,
    score,
    totalMarks,
    percentage,
    correctCount,
    wrongCount,
    unansweredCount,
    negativeMarksDeducted,
    resultUrl,
    language = 'en',
  } = params;

  const computedPct =
    percentage !== null && percentage !== undefined && Number.isFinite(Number(percentage))
      ? Number(Number(percentage).toFixed(2))
      : totalMarks > 0
        ? Number(((score / totalMarks) * 100).toFixed(2))
        : 0;

  const hasBreakdown =
    correctCount !== null &&
    correctCount !== undefined &&
    wrongCount !== null &&
    wrongCount !== undefined;

  if (language === 'hi') {
    const lines = [
      `Inquizia AI परीक्षा परिणाम`,
      `छात्र: ${studentName}`,
      `टेस्ट: ${quizTitle}`,
      `अंक: ${score} / ${totalMarks} (${computedPct}%)`,
    ];
    if (hasBreakdown) {
      lines.push(
        `विवरण: सही ${correctCount}, गलत ${wrongCount}${
          unansweredCount !== null && unansweredCount !== undefined
            ? `, अनुत्तरित ${unansweredCount}`
            : ''
        }`,
      );
    }
    if (negativeMarksDeducted && negativeMarksDeducted > 0) {
      lines.push(`नेगेटिव मार्किंग कटौती: -${negativeMarksDeducted}`);
    }
    if (resultUrl) {
      lines.push(`रिपोर्ट लिंक: ${resultUrl}`);
    }
    return lines.join('\n');
  }

  const lines = [
    `Inquizia AI Test Result`,
    `Student: ${studentName}`,
    `Test: ${quizTitle}`,
    `Score: ${score} / ${totalMarks} (${computedPct}%)`,
  ];
  if (hasBreakdown) {
    lines.push(
      `Summary: ${correctCount} Correct, ${wrongCount} Wrong${
        unansweredCount !== null && unansweredCount !== undefined
          ? `, ${unansweredCount} Skipped`
          : ''
      }`,
    );
  }
  if (negativeMarksDeducted && negativeMarksDeducted > 0) {
    lines.push(`Negative Marking Penalty: -${negativeMarksDeducted}`);
  }
  if (resultUrl) {
    lines.push(`Report: ${resultUrl}`);
  }
  return lines.join('\n');
}

export function formatClassroomInviteWhatsAppMessage(
  params: ClassroomInviteWhatsAppParams,
): string {
  const { classroomName, organizationName, inviteCode, joinUrl, language = 'en' } = params;
  const orgLine = organizationName ? ` (${organizationName})` : '';

  if (language === 'hi') {
    return [
      `Inquizia AI क्लासरूम निमंत्रण`,
      `कक्षा: ${classroomName}${orgLine}`,
      `जॉइन कोड: ${inviteCode}`,
      `सीधे जुड़ें: ${joinUrl}`,
    ].join('\n');
  }

  return [
    `Inquizia AI Classroom Invite`,
    `Classroom: ${classroomName}${orgLine}`,
    `Invite Code: ${inviteCode}`,
    `Join here: ${joinUrl}`,
  ].join('\n');
}

export function buildWhatsAppShareUrl(
  phone: string | null | undefined,
  message: string,
): string {
  const normalized = normalizeIndianPhone(phone);
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildWhatsAppBroadcastCsv(rows: WhatsAppBroadcastRow[]): string {
  const header = [
    'student_name',
    'recipient_phone',
    'recipient_type',
    'score',
    'total_marks',
    'percentage',
    'whatsapp_link',
    'message',
  ].join(',');

  const lines = rows.map((row) => {
    const preferredPhone = row.parentPhone || row.phone || '';
    const recipientType = row.parentPhone ? 'parent' : row.phone ? 'student' : 'none';
    const score = row.score ?? 0;
    const message = formatQuizResultWhatsAppMessage({
      studentName: row.studentName,
      quizTitle: row.quizTitle,
      score,
      totalMarks: row.totalMarks,
      percentage: row.percentage,
      correctCount: row.correctCount,
      wrongCount: row.wrongCount,
      unansweredCount: row.unansweredCount,
      resultUrl: row.resultUrl,
      language: row.language ?? 'en',
    });
    const link = buildWhatsAppShareUrl(preferredPhone, message);

    return [
      escapeCsvCell(row.studentName),
      escapeCsvCell(normalizeIndianPhone(preferredPhone)),
      escapeCsvCell(recipientType),
      escapeCsvCell(row.score ?? ''),
      escapeCsvCell(row.totalMarks),
      escapeCsvCell(row.percentage ?? ''),
      escapeCsvCell(link),
      escapeCsvCell(message),
    ].join(',');
  });

  return [header, ...lines].join('\n');
}

export function buildStudentCredentialsCsv(rows: StudentCredentialCsvRow[]): string {
  const header = [
    'row_number',
    'username',
    'email',
    'phone',
    'parent_phone',
    'roll_number',
    'classroom',
    'temp_password',
    'status',
    'note',
  ].join(',');

  const lines = rows.map((row) =>
    [
      escapeCsvCell(row.rowNumber),
      escapeCsvCell(row.username),
      escapeCsvCell(row.email),
      escapeCsvCell(row.phone ?? ''),
      escapeCsvCell(row.parentPhone ?? ''),
      escapeCsvCell(row.rollNumber ?? ''),
      escapeCsvCell(row.classroomName ?? ''),
      escapeCsvCell(row.tempPassword),
      escapeCsvCell(row.status),
      escapeCsvCell(row.note ?? ''),
    ].join(','),
  );

  return [header, ...lines].join('\n');
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
