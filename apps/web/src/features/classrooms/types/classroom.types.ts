export interface ClassroomMember {
  id: string;
  teacherId?: string;
  studentId?: string;
  username: string;
  email: string;
  phone?: string | null;
  parentPhone?: string | null;
  joinedAt?: string;
}

export interface Classroom {
  id: string;
  organizationId: string;
  organizationName?: string | null;
  name: string;
  description: string | null;
  inviteCode?: string | null;
  inviteEnabled?: boolean;
  createdBy: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  teachers?: ClassroomMember[];
  students?: ClassroomMember[];
}

export interface CreateClassroomRequest {
  organizationId: string;
  name: string;
  description?: string;
}

export interface ClassroomInviteInfo {
  classroomId: string;
  classroomName: string;
  description: string | null;
  organizationName: string;
  inviteCode: string;
  inviteEnabled: boolean;
}

export interface JoinClassroomInviteRequest {
  name: string;
  email?: string;
  phone?: string;
  parentPhone?: string;
  rollNumber?: string;
  password: string;
}

export interface JoinClassroomInviteResponse {
  joined: boolean;
  classroomId: string;
  classroomName: string;
  organizationName: string;
  userId: string;
  username: string;
  email: string;
  phone: string | null;
  parentPhone: string | null;
  rollNumber: string | null;
}

export interface BulkImportStudentRow {
  name?: string;
  username?: string;
  email?: string;
  phone?: string;
  parentPhone?: string;
  rollNumber?: string;
  classroomName?: string;
  password?: string;
}

export interface BulkImportStudentsRequest {
  csvText?: string;
  students?: BulkImportStudentRow[];
  classroomId?: string;
  defaultPassword?: string;
}

export interface BulkImportStudentCredential {
  rowNumber: number;
  userId: string;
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

export interface BulkImportStudentError {
  rowNumber: number;
  name?: string;
  email?: string;
  phone?: string;
  reason: string;
}

export interface BulkImportStudentsResponse {
  totalProcessed: number;
  createdCount: number;
  skippedCount: number;
  failedCount: number;
  credentials: BulkImportStudentCredential[];
  errors: BulkImportStudentError[];
}
