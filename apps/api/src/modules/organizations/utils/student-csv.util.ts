import { randomBytes } from 'node:crypto';

export interface ParsedStudentRow {
  rowNumber: number;
  name: string;
  email?: string;
  phone?: string;
  parentPhone?: string;
  rollNumber?: string;
  classroomName?: string;
  password?: string;
}

const HEADER_ALIASES: Record<string, keyof Omit<ParsedStudentRow, 'rowNumber'>> = {
  name: 'name',
  studentname: 'name',
  fullname: 'name',
  username: 'name',
  student: 'name',
  email: 'email',
  emailaddress: 'email',
  mail: 'email',
  phone: 'phone',
  mobile: 'phone',
  studentphone: 'phone',
  phonenumber: 'phone',
  whatsapp: 'phone',
  parentphone: 'parentPhone',
  parentwhatsapp: 'parentPhone',
  guardianphone: 'parentPhone',
  fatherphone: 'parentPhone',
  motherphone: 'parentPhone',
  parentmobile: 'parentPhone',
  rollnumber: 'rollNumber',
  rollno: 'rollNumber',
  roll: 'rollNumber',
  studentid: 'rollNumber',
  enrollmentno: 'rollNumber',
  classroom: 'classroomName',
  classroomname: 'classroomName',
  batch: 'classroomName',
  class: 'classroomName',
  section: 'classroomName',
  password: 'password',
  temppassword: 'password',
};

function normalizeHeaderKey(header: string): string {
  return header
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * RFC-4180 compliant single-pass CSV parser (zero external dependencies).
 * Supports quoted values containing commas, escaped double quotes (""), and CRLF/LF newlines.
 */
export function parseCsvMatrix(csvText: string): string[][] {
  const cleaned = (csvText || '').replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

export function sanitizePhone(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return null;
  }
  return hasPlus ? `+${digits}` : digits;
}

export function generateTemporaryPassword(length = 8): string {
  // Unambiguous alphanumeric alphabet (no 0/O/1/I/l)
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function generateClassroomInviteCode(length = 8): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function parseStudentsCsv(csvText: string): ParsedStudentRow[] {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length === 0) return [];

  const firstRowNormalized = matrix[0].map((col) => HEADER_ALIASES[normalizeHeaderKey(col)]);
  const hasHeader = firstRowNormalized.some((mapped) => Boolean(mapped));

  const columnMap: Array<keyof Omit<ParsedStudentRow, 'rowNumber'> | undefined> = hasHeader
    ? firstRowNormalized
    : ['name', 'email', 'phone', 'parentPhone', 'rollNumber', 'classroomName', 'password'];

  const startIndex = hasHeader ? 1 : 0;
  const parsed: ParsedStudentRow[] = [];

  for (let r = startIndex; r < matrix.length; r++) {
    const cells = matrix[r];
    const row: ParsedStudentRow = {
      rowNumber: r + 1,
      name: '',
    };

    for (let c = 0; c < cells.length; c++) {
      const key = columnMap[c];
      const val = cells[c]?.trim();
      if (!key || !val) continue;
      row[key] = val;
    }

    parsed.push(row);
  }

  return parsed;
}
