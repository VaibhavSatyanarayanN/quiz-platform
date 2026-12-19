import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { OrganizationService } from './organization.service.js';
import { OrganizationRole } from './enums/organization-role.enum.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import {
  generateClassroomInviteCode,
  parseStudentsCsv,
  sanitizePhone,
} from './utils/student-csv.util.js';
import { ClassroomService } from '../classrooms/classroom.service.js';
import {
  buildWaMeUrl,
  formatWhatsAppResultMessage,
  normalizeWhatsAppPhone,
  WhatsAppNotificationService,
} from '../notifications/whatsapp-notification.service.js';

describe('Phase 3: Bulk Student Onboarding, Invite Links & WhatsApp Helpers', () => {
  describe('CSV parsing & phone sanitization', () => {
    it('parses flexible headers, UTF-8 BOM, and quoted commas', () => {
      const csv = [
        '\uFEFFStudent Name,Email,Mobile,Parent WhatsApp,Roll No,Batch',
        '"Sharma, Aarav",aarav@school.in,9876543210,+91 98111 22233,R-101,"Class 10 - A"',
        'Priya Verma,,9876500001,9876500002,R-102,NEET Morning',
      ].join('\r\n');

      const rows = parseStudentsCsv(csv);
      expect(rows).toHaveLength(2);
      expect(rows[0]).toMatchObject({
        rowNumber: 2,
        name: 'Sharma, Aarav',
        email: 'aarav@school.in',
        phone: '9876543210',
        parentPhone: '+91 98111 22233',
        rollNumber: 'R-101',
        classroomName: 'Class 10 - A',
      });
      expect(rows[1]).toMatchObject({
        rowNumber: 3,
        name: 'Priya Verma',
        phone: '9876500001',
        parentPhone: '9876500002',
        rollNumber: 'R-102',
        classroomName: 'NEET Morning',
      });
      expect(rows[1].email).toBeUndefined();
    });

    it('sanitizes phone numbers and rejects invalid short inputs', () => {
      expect(sanitizePhone('+91 98765-43210')).toBe('+919876543210');
      expect(sanitizePhone('98765 43210')).toBe('9876543210');
      expect(sanitizePhone('123')).toBeNull();
      expect(sanitizePhone('')).toBeNull();
    });
  });

  describe('OrganizationService.bulkImportStudents', () => {
    let service: OrganizationService;
    let mockOrgRepo: any;
    let mockMemberRepo: any;
    let mockClassroomRepo: any;
    let mockClassroomStudentRepo: any;
    let mockDataSource: any;
    let mockUserService: any;

    const teacherUser: AuthenticatedUser = {
      userId: 'teacher-1',
      email: 'teacher@acme.in',
      role: UserRole.CREATOR,
    };

    const testOrg = {
      id: 'org-1',
      name: 'Apex Coaching',
      slug: 'apex-coaching',
      isActive: true,
    };

    beforeEach(() => {
      const usersByEmail = new Map<string, any>();
      const usersByUsername = new Map<string, any>();
      const members = new Map<string, any>();
      let seq = 1;

      mockOrgRepo = {
        findOne: vi.fn().mockResolvedValue(testOrg),
      };

      mockMemberRepo = {
        findOne: vi.fn(({ where }: any) => {
          if (where.userId === 'teacher-1') {
            return Promise.resolve({
              id: 'm-teacher',
              organizationId: 'org-1',
              userId: 'teacher-1',
              role: OrganizationRole.TEACHER,
            });
          }
          return Promise.resolve(members.get(`${where.organizationId}:${where.userId}`) ?? null);
        }),
        create: vi.fn((data: any) => ({ id: `mem-${seq++}`, ...data })),
        save: vi.fn((entity: any) => {
          members.set(`${entity.organizationId}:${entity.userId}`, entity);
          return Promise.resolve(entity);
        }),
      };

      mockClassroomRepo = {
        find: vi.fn().mockResolvedValue([
          { id: 'cls-10a', organizationId: 'org-1', name: 'Class 10A', isActive: true },
        ]),
      };

      mockClassroomStudentRepo = {
        findOne: vi.fn().mockResolvedValue(null),
        create: vi.fn((data: any) => ({ id: `cs-${seq++}`, ...data })),
        save: vi.fn((entity: any) => Promise.resolve(entity)),
      };

      mockDataSource = {
        getRepository: vi.fn((entity: any) => {
          if (entity.name === 'Classroom') return mockClassroomRepo;
          if (entity.name === 'ClassroomStudent') return mockClassroomStudentRepo;
          return { find: vi.fn().mockResolvedValue([]) };
        }),
      };

      mockUserService = {
        findByEmail: vi.fn((email: string) => Promise.resolve(usersByEmail.get(email) ?? null)),
        findByUsername: vi.fn((username: string) =>
          Promise.resolve(usersByUsername.get(username) ?? null),
        ),
        create: vi.fn((data: any) => {
          const user = { id: `u-${seq++}`, ...data };
          usersByEmail.set(user.email, user);
          usersByUsername.set(user.username, user);
          return Promise.resolve(user);
        }),
        save: vi.fn((user: any) => Promise.resolve(user)),
      };

      // Pre-seed one existing org student and one external user
      const existingStudent = {
        id: 'u-existing',
        username: 'rohan_existing',
        email: 'rohan@apex.in',
        phone: null,
        parentPhone: null,
        role: UserRole.USER,
      };
      usersByEmail.set(existingStudent.email, existingStudent);
      usersByUsername.set(existingStudent.username, existingStudent);
      members.set('org-1:u-existing', {
        id: 'mem-existing',
        organizationId: 'org-1',
        userId: 'u-existing',
        role: OrganizationRole.STUDENT,
        rollNumber: null,
      });

      const externalUser = {
        id: 'u-external',
        username: 'outsider',
        email: 'outsider@other.org',
        role: UserRole.USER,
      };
      usersByEmail.set(externalUser.email, externalUser);

      service = new OrganizationService(
        mockOrgRepo,
        mockMemberRepo,
        mockDataSource,
        mockUserService,
      );
    });

    it('imports CSV rows, auto-generates email from phone, skips org duplicates, and records errors', async () => {
      const csvText = [
        'name,email,phone,parent_phone,roll_number,classroom',
        'Aarav Sharma,aarav@apex.in,9876543210,9876500000,101,Class 10A',
        'Phone Only Student,,9876543211,9876500001,102,Class 10A',
        'Rohan Existing,rohan@apex.in,9876543212,9876500002,103,Class 10A',
        'Outsider Conflict,outsider@other.org,9876543213,,,',
        'Missing Contact,,,,105,',
      ].join('\n');

      const result = await service.bulkImportStudents(
        'org-1',
        { csvText },
        teacherUser,
      );

      expect(result.totalProcessed).toBe(5);
      expect(result.createdCount).toBe(2);
      expect(result.skippedCount).toBe(1);
      expect(result.failedCount).toBe(2);

      const phoneOnly = result.credentials.find((c) => c.rollNumber === '102');
      expect(phoneOnly).toBeDefined();
      expect(phoneOnly?.email).toBe('9876543211@apex-coaching.inquizia.local');
      expect(phoneOnly?.classroomName).toBe('Class 10A');
      expect(phoneOnly?.tempPassword.length).toBeGreaterThanOrEqual(8);

      const skipped = result.credentials.find((c) => c.status === 'skipped');
      expect(skipped?.email).toBe('rohan@apex.in');
      expect(mockClassroomStudentRepo.save).toHaveBeenCalledTimes(3);

      expect(result.errors.map((e) => e.rowNumber)).toEqual([5, 6]);
    });

    it('throws BadRequestException when CSV is empty', async () => {
      await expect(
        service.bulkImportStudents('org-1', { csvText: 'name,email\n' }, teacherUser),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('ClassroomService Invite Link Onboarding', () => {
    let service: ClassroomService;
    let mockClassroomRepo: any;
    let mockTeacherRepo: any;
    let mockStudentRepo: any;
    let mockOrgService: any;
    let mockUserService: any;

    const testClassroom = {
      id: 'cls-1',
      organizationId: 'org-1',
      name: 'JEE Physics Batch',
      description: 'Evening batch',
      inviteCode: 'JEE8K9M2',
      inviteEnabled: true,
      isActive: true,
      createdBy: 'teacher-1',
      organization: { id: 'org-1', name: 'Apex Coaching', slug: 'apex-coaching' },
    };

    beforeEach(() => {
      mockClassroomRepo = {
        findOne: vi.fn(),
        create: vi.fn((d: any) => ({ id: 'cls-new', ...d })),
        save: vi.fn((c: any) => Promise.resolve(c)),
      };
      mockTeacherRepo = {
        findOne: vi.fn().mockResolvedValue(null),
        create: vi.fn((d: any) => d),
        save: vi.fn((d: any) => Promise.resolve(d)),
      };
      mockStudentRepo = {
        findOne: vi.fn().mockResolvedValue(null),
        create: vi.fn((d: any) => ({ id: 'cs-1', ...d })),
        save: vi.fn((d: any) => Promise.resolve(d)),
      };
      mockOrgService = {
        getUserMemberships: vi.fn().mockResolvedValue([{ organizationId: 'org-1', role: OrganizationRole.TEACHER }]),
        addMember: vi.fn().mockResolvedValue({ id: 'mem-new' }),
      };
      mockUserService = {
        findByEmail: vi.fn().mockResolvedValue(null),
        findByUsername: vi.fn().mockResolvedValue(null),
        create: vi.fn((data: any) => Promise.resolve({ id: 'student-new', ...data })),
      };

      service = new ClassroomService(
        mockClassroomRepo,
        mockTeacherRepo,
        mockStudentRepo,
        mockOrgService,
        mockUserService,
      );
    });

    it('generates an 8-character unambiguous invite code', () => {
      const code = generateClassroomInviteCode(8);
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    });

    it('returns safe classroom info for valid invite code (case-insensitive)', async () => {
      mockClassroomRepo.findOne.mockResolvedValue(testClassroom);
      const info = await service.getClassroomByInviteCode('jee8k9m2');
      expect(info.classroomName).toBe('JEE Physics Batch');
      expect(info.organizationName).toBe('Apex Coaching');
      expect(info.inviteEnabled).toBe(true);
    });

    it('throws NotFoundException for unknown invite code', async () => {
      mockClassroomRepo.findOne.mockResolvedValue(null);
      await expect(service.getClassroomByInviteCode('BADCODE1')).rejects.toThrow(NotFoundException);
    });

    it('blocks join when inviteEnabled is false', async () => {
      mockClassroomRepo.findOne.mockResolvedValue({ ...testClassroom, inviteEnabled: false });
      await expect(
        service.joinClassroomByInviteCode('JEE8K9M2', {
          name: 'Neha Singh',
          phone: '9876543210',
          password: 'password123',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('joins student via invite link using phone number without email', async () => {
      mockClassroomRepo.findOne.mockResolvedValue(testClassroom);

      const joined = await service.joinClassroomByInviteCode('JEE8K9M2', {
        name: 'Neha Singh',
        phone: '9876543210',
        parentPhone: '9811122233',
        rollNumber: 'JEE-42',
        password: 'password123',
      });

      expect(joined.joined).toBe(true);
      expect(joined.email).toBe('9876543210@apex-coaching.inquizia.local');
      expect(joined.phone).toBe('9876543210');
      expect(joined.parentPhone).toBe('9811122233');
      expect(mockOrgService.addMember).toHaveBeenCalledWith(
        'org-1',
        'student-new',
        OrganizationRole.STUDENT,
        'JEE-42',
      );
      expect(mockStudentRepo.save).toHaveBeenCalled();
    });

    it('rejects duplicate email when joining via invite link', async () => {
      mockClassroomRepo.findOne.mockResolvedValue(testClassroom);
      mockUserService.findByEmail.mockResolvedValue({ id: 'u-1', email: 'neha@test.com' });

      await expect(
        service.joinClassroomByInviteCode('JEE8K9M2', {
          name: 'Neha',
          email: 'neha@test.com',
          password: 'password123',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('WhatsAppNotificationService & formatting', () => {
    it('normalizes 10-digit Indian phone numbers and builds wa.me URLs', () => {
      expect(normalizeWhatsAppPhone('98765 43210')).toBe('919876543210');
      expect(normalizeWhatsAppPhone('09876543210')).toBe('919876543210');
      expect(normalizeWhatsAppPhone('+91-9876543210')).toBe('919876543210');

      const msg = formatWhatsAppResultMessage({
        studentName: 'Aarav',
        quizTitle: 'Physics Mock 1',
        score: 36,
        totalMarks: 40,
        percentage: 90,
        language: 'en',
      });
      expect(msg).toContain('Aarav');
      expect(msg).toContain('36 / 40 (90%)');

      const hiMsg = formatWhatsAppResultMessage({
        studentName: 'आरव',
        quizTitle: 'भौतिकी टेस्ट',
        score: 36,
        totalMarks: 40,
        percentage: 90,
        language: 'hi',
      });
      expect(hiMsg).toContain('परीक्षा परिणाम');

      const url = buildWaMeUrl('9876543210', msg);
      expect(url.startsWith('https://wa.me/919876543210?text=')).toBe(true);
    });

    it('gracefully returns unconfigured with wa.me fallback when no WhatsApp API keys are configured', async () => {
      const mockRepo = {
        create: vi.fn((d: any) => d),
        save: vi.fn((d: any) => Promise.resolve(d)),
      };
      const service = new WhatsAppNotificationService(mockRepo as any, undefined);

      expect(service.getProviderStatus()).toEqual({
        configured: false,
        provider: 'manual_wame',
      });

      const res = await service.sendQuizResult({
        phone: '9876543210',
        studentName: 'Aarav',
        quizTitle: 'Mock Test 1',
        score: 18,
        totalMarks: 20,
        percentage: 90,
      });

      expect(res.sent).toBe(false);
      expect(res.status).toBe('unconfigured');
      expect(res.normalizedPhone).toBe('919876543210');
      expect(res.waMeUrl).toContain('https://wa.me/919876543210?text=');
      expect(mockRepo.save).toHaveBeenCalled();
    });
  });
});
