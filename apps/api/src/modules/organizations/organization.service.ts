import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Organization } from './entities/organization.entity.js';
import { OrganizationMember } from './entities/organization-member.entity.js';
import { OrganizationRole } from './enums/organization-role.enum.js';
import { OrganizationAdminType } from './enums/organization-admin-type.enum.js';
import { randomBytes } from 'node:crypto';
import { Quiz } from '../quizzes/entities/quiz.entity.js';
import { QuizAttempt } from '../quizzes/entities/quiz-attempt.entity.js';
import { QuizStatus } from '../quizzes/enums/quiz-status.enum.js';
import { AttemptStatus } from '../quizzes/enums/attempt-status.enum.js';
import { OrganizationAnalyticsResponseDto, TopQuizAnalyticsDto } from './dto/organization-analytics.dto.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { UserService } from '../users/user.service.js';
import { permanentlyDeleteUserInTransaction } from '../users/utils/delete-user-transaction.util.js';
import * as argon2 from 'argon2';
import { CreateOrgStudentDto } from './dto/create-student.dto.js';
import { CreateOrgTeacherDto } from './dto/create-teacher.dto.js';
import { UpdateOrganizationDto } from './dto/update-organization.dto.js';
import { UpdateMemberDto } from './dto/update-member.dto.js';
import {
  BulkImportStudentCredentialDto,
  BulkImportStudentErrorDto,
  BulkImportStudentsDto,
  BulkImportStudentsResponseDto,
} from './dto/bulk-import-students.dto.js';
import {
  generateTemporaryPassword,
  ParsedStudentRow,
  parseStudentsCsv,
  sanitizePhone,
} from './utils/student-csv.util.js';
import { Classroom } from '../classrooms/entities/classroom.entity.js';
import { ClassroomStudent } from '../classrooms/entities/classroom-student.entity.js';
import { BillingService } from '../billing/billing.service.js';

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'org';
}

@Injectable()
export class OrganizationService {
  constructor(
    @InjectRepository(Organization)
    private readonly organizationRepository: Repository<Organization>,

    @InjectRepository(OrganizationMember)
    private readonly memberRepository: Repository<OrganizationMember>,

    private readonly dataSource: DataSource,
    private readonly userService?: UserService,
    @Optional()
    private readonly billingService?: BillingService,
  ) {}

  async createOrganization(name: string): Promise<Organization> {
    const trimmedName = name.trim();
    let slug = slugify(trimmedName);

    const existingWithSlug = await this.organizationRepository.findOne({
      where: { slug },
    });

    if (existingWithSlug) {
      slug = `${slug}-${randomBytes(2).toString('hex')}`;
    }

    const organization = this.organizationRepository.create({
      name: trimmedName,
      slug,
      isActive: true,
    });

    return this.organizationRepository.save(organization);
  }

  async updateOrganization(id: string, dto: UpdateOrganizationDto): Promise<Organization> {
    const org = await this.findById(id);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    if (dto.name !== undefined && dto.name.trim()) {
      org.name = dto.name.trim();
    }

    if (dto.slug !== undefined && dto.slug.trim()) {
      const newSlug = slugify(dto.slug.trim());
      const existingWithSlug = await this.organizationRepository.findOne({
        where: { slug: newSlug },
      });
      if (existingWithSlug && existingWithSlug.id !== id) {
        throw new ConflictException('An organization with this slug already exists');
      }
      org.slug = newSlug;
    }

    if (dto.isActive !== undefined) {
      org.isActive = dto.isActive;
    }

    return this.organizationRepository.save(org);
  }

  async deleteOrganization(id: string): Promise<{ success: boolean; message: string }> {
    const org = await this.findById(id);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    await this.dataSource.transaction(async (manager) => {
      // 1. Remove quiz assignment recipients, then quiz assignments in or related to this organization
      await manager.query(`
        DELETE FROM "quiz_assignment_recipients"
        WHERE "assignment_id" IN (
          SELECT "id" FROM "quiz_assignments"
          WHERE "organization_id" = $1
             OR "classroom_id" IN (SELECT "id" FROM "classrooms" WHERE "organization_id" = $1)
        )
      `, [id]);

      await manager.query(`
        DELETE FROM "quiz_assignments"
        WHERE "organization_id" = $1
           OR "classroom_id" IN (SELECT "id" FROM "classrooms" WHERE "organization_id" = $1)
      `, [id]);

      // 2. Remove classroom students & teachers, then classrooms
      await manager.query(`
        DELETE FROM "classroom_students"
        WHERE "classroom_id" IN (SELECT "id" FROM "classrooms" WHERE "organization_id" = $1)
      `, [id]);

      await manager.query(`
        DELETE FROM "classroom_teachers"
        WHERE "classroom_id" IN (SELECT "id" FROM "classrooms" WHERE "organization_id" = $1)
      `, [id]);

      await manager.query(`DELETE FROM "classrooms" WHERE "organization_id" = $1`, [id]);

      // 3. Unlink quizzes and generations from this organization (set organization_id = null so quizzes & attempts remain intact)
      await manager.query(`UPDATE "quizzes" SET "organization_id" = NULL WHERE "organization_id" = $1`, [id]);

      await manager.query(`UPDATE "quiz_question_generations" SET "organization_id" = NULL WHERE "organization_id" = $1`, [id]);

      // 4. Delete organization notification logs, billing records & member records
      await manager.query(`DELETE FROM "notification_logs" WHERE "organization_id" = $1`, [id]);
      await manager.query(`DELETE FROM "billing_events" WHERE "organization_id" = $1`, [id]);
      await manager.query(`DELETE FROM "organization_usage_monthly" WHERE "organization_id" = $1`, [id]);
      await manager.query(`DELETE FROM "organization_subscriptions" WHERE "organization_id" = $1`, [id]);
      await manager.query(`DELETE FROM "organization_members" WHERE "organization_id" = $1`, [id]);

      // 5. Delete organization
      await manager.query(`DELETE FROM "organizations" WHERE "id" = $1`, [id]);
    });

    return { success: true, message: `Organization ${org.name} successfully deleted.` };
  }

  async findById(id: string): Promise<Organization | null> {
    return this.organizationRepository.findOne({ where: { id } });
  }

  async findBySlug(slug: string): Promise<Organization | null> {
    return this.organizationRepository.findOne({ where: { slug } });
  }

  async findAll(): Promise<Organization[]> {
    return this.organizationRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async getUserMemberships(userId: string): Promise<OrganizationMember[]> {
    const memberships = await this.memberRepository.find({
      where: { userId },
      relations: { organization: true },
      order: { createdAt: 'ASC' },
    });

    const rolePriority: Record<string, number> = {
      [OrganizationRole.ADMIN]: 0,
      [OrganizationRole.TEACHER]: 1,
      [OrganizationRole.STUDENT]: 2,
    };

    return memberships.sort((a, b) => {
      const pDiff = (rolePriority[a.role] ?? 3) - (rolePriority[b.role] ?? 3);
      if (pDiff !== 0) return pDiff;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
  }

  async getPrimaryMembership(userId: string): Promise<OrganizationMember | null> {
    const memberships = await this.getUserMemberships(userId);
    return memberships.find((m) => m.isActive !== false && m.organization?.isActive) ?? memberships[0] ?? null;
  }

  async addMember(
    organizationId: string,
    userId: string,
    role: OrganizationRole = OrganizationRole.TEACHER,
    rollNumber?: string | null,
    adminType?: OrganizationAdminType | null,
  ): Promise<OrganizationMember> {
    const organization = await this.findById(organizationId);
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    const existingMember = await this.memberRepository.findOne({
      where: { organizationId, userId },
    });

    if (existingMember) {
      throw new ConflictException('User is already a member of this organization');
    }

    const resolvedAdminType =
      role === OrganizationRole.ADMIN
        ? (adminType ?? OrganizationAdminType.PRINCIPAL)
        : null;

    const member = this.memberRepository.create({
      organizationId,
      userId,
      role,
      adminType: resolvedAdminType,
      rollNumber: rollNumber?.trim() || null,
    });

    return this.memberRepository.save(member);
  }

  async createOrganizationWithPrincipal(
    name: string,
    userId: string,
  ): Promise<{ organization: Organization; member: OrganizationMember }> {
    const organization = await this.createOrganization(name);
    const member = await this.addMember(
      organization.id,
      userId,
      OrganizationRole.ADMIN,
      null,
      OrganizationAdminType.PRINCIPAL,
    );

    if (this.billingService?.ensureOrganizationSubscription) {
      await this.billingService.ensureOrganizationSubscription(organization.id);
    }

    return { organization, member };
  }

  async ensureStudentMembership(
    organizationId: string,
    userId: string,
  ): Promise<{ member: OrganizationMember; added: boolean }> {
    const existing = await this.memberRepository.findOne({
      where: { organizationId, userId },
    });

    if (existing) {
      if (!existing.isActive) {
        existing.isActive = true;
        const reactivated = await this.memberRepository.save(existing);
        return { member: reactivated, added: true };
      }
      return { member: existing, added: false };
    }

    if (this.billingService?.assertSeatQuota) {
      await this.billingService.assertSeatQuota(organizationId, 'student', 1);
    }

    const member = this.memberRepository.create({
      organizationId,
      userId,
      role: OrganizationRole.STUDENT,
      adminType: null,
      isActive: true,
    });

    const saved = await this.memberRepository.save(member);
    return { member: saved, added: true };
  }

  async getMembers(organizationId: string): Promise<OrganizationMember[]> {
    return this.memberRepository.find({
      where: { organizationId },
      relations: { user: true },
      order: { createdAt: 'DESC' },
    });
  }

  async getCreatorCount(organizationId: string): Promise<number> {
    return this.memberRepository.count({
      where: { organizationId },
    });
  }

  async getOrganizationAnalytics(
    organizationId: string,
    user: AuthenticatedUser,
  ): Promise<OrganizationAnalyticsResponseDto> {
    const org = await this.findById(organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    const isAdmin = user.role === UserRole.ADMIN;
    if (!isAdmin) {
      const membership = await this.memberRepository.findOne({
        where: { organizationId, userId: user.userId },
      });
      if (!membership) {
        throw new ForbiddenException('You do not belong to this organization');
      }
    }

    const totalMembers = await this.memberRepository.count({
      where: { organizationId },
    });

    const quizzes = await this.dataSource.getRepository(Quiz).find({
      where: { organizationId },
    });

    const totalQuizzes = quizzes.length;
    const publishedQuizzes = quizzes.filter((q) => q.status === QuizStatus.PUBLISHED).length;

    let totalAttempts = 0;
    let completedAttempts = 0;
    let avgPercentage = 0;

    const topQuizzes: TopQuizAnalyticsDto[] = [];

    if (totalQuizzes > 0) {
      const quizIds = quizzes.map((q) => q.id);

      const attempts = await this.dataSource.getRepository(QuizAttempt).find({
        where: { quizId: In(quizIds) },
      });

      totalAttempts = attempts.length;
      const completedList = attempts.filter(
        (a) => a.status === AttemptStatus.SUBMITTED || a.status === AttemptStatus.EXPIRED,
      );
      completedAttempts = completedList.length;

      if (completedAttempts > 0) {
        const sumPct = completedList.reduce((sum, a) => sum + Number(a.percentage ?? 0), 0);
        avgPercentage = Math.round((sumPct / completedAttempts) * 100) / 100;
      }

      for (const q of quizzes) {
        const qAttempts = attempts.filter((a) => a.quizId === q.id);
        const qCompleted = qAttempts.filter(
          (a) => a.status === AttemptStatus.SUBMITTED || a.status === AttemptStatus.EXPIRED,
        );
        let qAvgPct = 0;
        if (qCompleted.length > 0) {
          const qSum = qCompleted.reduce((sum, a) => sum + Number(a.percentage ?? 0), 0);
          qAvgPct = Math.round((qSum / qCompleted.length) * 100) / 100;
        }

        topQuizzes.push({
          quizId: q.id,
          title: q.title,
          attemptCount: qAttempts.length,
          avgPercentage: qAvgPct,
        });
      }

      topQuizzes.sort((a, b) => b.attemptCount - a.attemptCount);
    }

    return {
      organizationId: org.id,
      organizationName: org.name,
      totalMembers,
      totalQuizzes,
      publishedQuizzes,
      totalAttempts,
      completedAttempts,
      avgPercentage,
      topQuizzes: topQuizzes.slice(0, 5),
    };
  }

  async getOrganizationStudents(
    organizationId: string,
    user: AuthenticatedUser,
  ) {
    const org = await this.findById(organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    const isPlatformAdmin = user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (!isPlatformAdmin) {
      const membership = await this.memberRepository.findOne({
        where: { organizationId, userId: user.userId },
      });
      if (!membership) {
        throw new ForbiddenException('You do not belong to this organization');
      }
    }

    const members = await this.memberRepository.find({
      where: { organizationId },
      relations: { user: true },
      order: { createdAt: 'DESC' },
    });

    return members
      .filter(
        (m) =>
          m.user &&
          m.user.isActive &&
          (m.role === OrganizationRole.STUDENT || m.user.role === UserRole.USER),
      )
      .map((m) => ({
        id: m.id,
        userId: m.user.id,
        username: m.user.username,
        email: m.user.email,
        phone: m.user.phone ?? null,
        parentPhone: m.user.parentPhone ?? null,
        rollNumber: m.rollNumber ?? null,
        role: m.role,
        joinedAt: m.createdAt,
      }));
  }

  async getOrganizationCreators(
    organizationId: string,
    user: AuthenticatedUser,
  ) {
    const org = await this.findById(organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    const isPlatformAdmin = user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (!isPlatformAdmin) {
      const membership = await this.memberRepository.findOne({
        where: { organizationId, userId: user.userId },
      });
      if (!membership) {
        throw new ForbiddenException('You do not belong to this organization');
      }
    }

    const members = await this.memberRepository.find({
      where: { organizationId },
      relations: { user: true },
      order: { createdAt: 'DESC' },
    });

    return {
      items: members
        .filter((m) => m.user)
        .map((m) => ({
          id: m.id,
          userId: m.user.id,
          username: m.user.username,
          name: m.user.username,
          email: m.user.email,
          phone: m.user.phone ?? null,
          parentPhone: m.user.parentPhone ?? null,
          rollNumber: m.rollNumber ?? null,
          isActive: m.user.isActive,
          role: m.role,
          createdAt: m.createdAt,
        })),
    };
  }

  async createOrgStudent(
    organizationId: string,
    dto: CreateOrgStudentDto,
    user: AuthenticatedUser,
  ) {
    const org = await this.findById(organizationId);
    if (!org) throw new NotFoundException('Organization not found');

    const isPlatformAdmin = user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (!isPlatformAdmin) {
      const membership = await this.memberRepository.findOne({
        where: { organizationId, userId: user.userId },
      });
      if (!membership) {
        throw new ForbiddenException('You do not belong to this organization');
      }
      const canCreateStudent =
        membership.role === OrganizationRole.ADMIN ||
        membership.role === OrganizationRole.TEACHER ||
        user.role === UserRole.CREATOR;
      if (!canCreateStudent) {
        throw new ForbiddenException('You do not have permission to create students in this organization');
      }
    }

    const phone = sanitizePhone(dto.phone);
    const parentPhone = sanitizePhone(dto.parentPhone);
    const rollNumber = dto.rollNumber?.trim() || null;

    let email = dto.email?.trim().toLowerCase() || '';
    if (!email) {
      if (!phone) {
        throw new BadRequestException('Either student email or phone number is required');
      }
      const digits = phone.replace(/\D/g, '');
      email = `${digits}@${org.slug || 'org'}.inquizia.local`;
    }
    const username = dto.username.trim();

    if (!dto.tempPassword || !dto.tempPassword.trim()) {
      throw new ConflictException('Password is required');
    }

    if (!this.userService) {
      throw new ConflictException('User service is unavailable');
    }

    const existingUser = await this.userService.findByEmail(email);
    if (existingUser) throw new ConflictException('User email already exists');

    const existingUsername = await this.userService.findByUsername(username);
    if (existingUsername) throw new ConflictException('Username already exists');

    await this.billingService?.assertSeatQuota(organizationId, 'student', 1);

    const passwordHash = await argon2.hash(dto.tempPassword.trim(), { type: argon2.argon2id });

    const newUser = await this.userService.create({
      email,
      username,
      phone,
      parentPhone,
      passwordHash,
      role: UserRole.USER,
      mustChangePassword: true,
      isActive: true,
    });

    const member = await this.addMember(
      organizationId,
      newUser.id,
      OrganizationRole.STUDENT,
      rollNumber,
    );

    if (dto.classroomId) {
      const classroomRepo = this.dataSource.getRepository(Classroom);
      const classroom = await classroomRepo.findOne({
        where: { id: dto.classroomId, organizationId, isActive: true },
      });
      if (classroom) {
        const csRepo = this.dataSource.getRepository(ClassroomStudent);
        const existingEnrollment = await csRepo.findOne({
          where: { classroomId: classroom.id, studentId: newUser.id },
        });
        if (!existingEnrollment) {
          await csRepo.save(
            csRepo.create({
              classroomId: classroom.id,
              studentId: newUser.id,
              isActive: true,
            }),
          );
        }
      }
    }

    return {
      id: member.id,
      userId: newUser.id,
      username: newUser.username,
      email: newUser.email,
      phone: newUser.phone ?? null,
      parentPhone: newUser.parentPhone ?? null,
      rollNumber: member.rollNumber ?? null,
      role: OrganizationRole.STUDENT,
      mustChangePassword: true,
    };
  }

  async bulkImportStudents(
    organizationId: string,
    dto: BulkImportStudentsDto,
    user: AuthenticatedUser,
  ): Promise<BulkImportStudentsResponseDto> {
    const org = await this.findById(organizationId);
    if (!org) throw new NotFoundException('Organization not found');

    const isPlatformAdmin = user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (!isPlatformAdmin) {
      const membership = await this.memberRepository.findOne({
        where: { organizationId, userId: user.userId },
      });
      if (!membership) {
        throw new ForbiddenException('You do not belong to this organization');
      }
      const canImport =
        membership.role === OrganizationRole.ADMIN ||
        membership.role === OrganizationRole.TEACHER ||
        user.role === UserRole.CREATOR;
      if (!canImport) {
        throw new ForbiddenException('You do not have permission to import students in this organization');
      }
    }

    if (!this.userService) {
      throw new ConflictException('User service is unavailable');
    }

    let rows: ParsedStudentRow[] = [];
    if (dto.students && dto.students.length > 0) {
      rows = dto.students.map((s, idx) => ({
        rowNumber: idx + 1,
        name: (s.name || s.username || '').trim(),
        email: s.email?.trim(),
        phone: s.phone?.trim(),
        parentPhone: s.parentPhone?.trim(),
        rollNumber: s.rollNumber?.trim(),
        classroomName: s.classroomName?.trim(),
        password: s.password?.trim(),
      }));
    } else if (dto.csvText && dto.csvText.trim()) {
      rows = parseStudentsCsv(dto.csvText);
    }

    if (rows.length === 0) {
      throw new BadRequestException('No student rows provided. Upload a CSV file or provide student rows.');
    }

    if (rows.length > 500) {
      throw new BadRequestException('Maximum 500 students can be imported in a single batch.');
    }

    const classroomRepo = this.dataSource.getRepository(Classroom);
    const csRepo = this.dataSource.getRepository(ClassroomStudent);
    const orgClassrooms = await classroomRepo.find({
      where: { organizationId, isActive: true },
    });

    const classroomById = new Map<string, Classroom>();
    const classroomByLowerName = new Map<string, Classroom>();
    for (const c of orgClassrooms) {
      classroomById.set(c.id, c);
      classroomByLowerName.set(c.name.trim().toLowerCase(), c);
    }

    const defaultClassroom = dto.classroomId ? classroomById.get(dto.classroomId) ?? null : null;

    const credentials: BulkImportStudentCredentialDto[] = [];
    const errors: BulkImportStudentErrorDto[] = [];
    let createdCount = 0;
    let skippedCount = 0;

    const ensureUniqueUsername = async (rawName: string): Promise<string> => {
      const base = rawName
        .trim()
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9._-]/g, '')
        .slice(0, 40) || `student_${randomBytes(2).toString('hex')}`;

      let candidate = base;
      let existing = await this.userService!.findByUsername(candidate);
      if (!existing) return candidate;

      for (let suffix = 2; suffix <= 9; suffix++) {
        candidate = `${base}_${suffix}`;
        existing = await this.userService!.findByUsername(candidate);
        if (!existing) return candidate;
      }

      return `${base}_${randomBytes(3).toString('hex')}`;
    };

    const enrollInClassroom = async (classroom: Classroom | null, studentId: string) => {
      if (!classroom) return;
      const existingEnrollment = await csRepo.findOne({
        where: { classroomId: classroom.id, studentId },
      });
      if (!existingEnrollment) {
        await csRepo.save(
          csRepo.create({
            classroomId: classroom.id,
            studentId,
            isActive: true,
          }),
        );
      } else if (!existingEnrollment.isActive) {
        existingEnrollment.isActive = true;
        await csRepo.save(existingEnrollment);
      }
    };

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    for (const row of rows) {
      try {
        const displayName = row.name?.trim() || '';
        if (!displayName) {
          errors.push({
            rowNumber: row.rowNumber,
            email: row.email,
            phone: row.phone,
            reason: 'Missing student name / username',
          });
          continue;
        }

        const phone = sanitizePhone(row.phone);
        const parentPhone = sanitizePhone(row.parentPhone);
        const rollNumber = row.rollNumber?.trim() || null;

        let email = row.email?.trim().toLowerCase() || '';
        if (email && !emailRegex.test(email)) {
          errors.push({
            rowNumber: row.rowNumber,
            name: displayName,
            email: row.email,
            phone: row.phone,
            reason: `Invalid email address "${row.email}"`,
          });
          continue;
        }

        if (!email) {
          if (!phone) {
            errors.push({
              rowNumber: row.rowNumber,
              name: displayName,
              reason: 'Either a valid email or mobile phone number is required',
            });
            continue;
          }
          const digits = phone.replace(/\D/g, '');
          email = `${digits}@${org.slug || 'org'}.inquizia.local`;
        }

        const targetClassroom = row.classroomName
          ? classroomByLowerName.get(row.classroomName.trim().toLowerCase()) ?? defaultClassroom
          : defaultClassroom;

        const existingUser = await this.userService.findByEmail(email);
        if (existingUser) {
          const existingMember = await this.memberRepository.findOne({
            where: { organizationId, userId: existingUser.id },
          });

          if (existingMember) {
            // Update missing phone/roll metadata if newly supplied in CSV
            let userDirty = false;
            if (phone && !existingUser.phone) {
              existingUser.phone = phone;
              userDirty = true;
            }
            if (parentPhone && !existingUser.parentPhone) {
              existingUser.parentPhone = parentPhone;
              userDirty = true;
            }
            if (userDirty) {
              await this.userService.save(existingUser);
            }
            if (rollNumber && !existingMember.rollNumber) {
              existingMember.rollNumber = rollNumber;
              await this.memberRepository.save(existingMember);
            }

            await enrollInClassroom(targetClassroom, existingUser.id);
            skippedCount++;
            credentials.push({
              rowNumber: row.rowNumber,
              userId: existingUser.id,
              username: existingUser.username,
              email: existingUser.email,
              phone: existingUser.phone ?? null,
              parentPhone: existingUser.parentPhone ?? null,
              rollNumber: existingMember.rollNumber ?? null,
              classroomName: targetClassroom?.name ?? null,
              tempPassword: '(unchanged)',
              status: 'skipped',
              note: targetClassroom
                ? `Already registered; ensured enrollment in ${targetClassroom.name}`
                : 'Already registered in this organization',
            });
            continue;
          }

          errors.push({
            rowNumber: row.rowNumber,
            name: displayName,
            email,
            phone: row.phone,
            reason: 'Email is already registered to another account outside this organization',
          });
          continue;
        }

        const username = await ensureUniqueUsername(displayName);
        await this.billingService?.assertSeatQuota(organizationId, 'student', 1);

        const tempPassword =
          (row.password && row.password.length >= 6 ? row.password : null) ||
          (dto.defaultPassword && dto.defaultPassword.length >= 6 ? dto.defaultPassword : null) ||
          generateTemporaryPassword(8);

        const passwordHash = await argon2.hash(tempPassword, { type: argon2.argon2id });

        const newUser = await this.userService.create({
          email,
          username,
          phone,
          parentPhone,
          passwordHash,
          role: UserRole.USER,
          mustChangePassword: true,
          isActive: true,
        });

        const member = await this.addMember(
          organizationId,
          newUser.id,
          OrganizationRole.STUDENT,
          rollNumber,
        );

        await enrollInClassroom(targetClassroom, newUser.id);

        createdCount++;
        credentials.push({
          rowNumber: row.rowNumber,
          userId: newUser.id,
          username: newUser.username,
          email: newUser.email,
          phone: newUser.phone ?? null,
          parentPhone: newUser.parentPhone ?? null,
          rollNumber: member.rollNumber ?? null,
          classroomName: targetClassroom?.name ?? null,
          tempPassword,
          status: 'created',
        });
      } catch (err) {
        errors.push({
          rowNumber: row.rowNumber,
          name: row.name,
          email: row.email,
          phone: row.phone,
          reason: err instanceof Error ? err.message : 'Failed to import student row',
        });
      }
    }

    return {
      totalProcessed: rows.length,
      createdCount,
      skippedCount,
      failedCount: errors.length,
      credentials,
      errors,
    };
  }

  async createOrgTeacher(
    organizationId: string,
    dto: CreateOrgTeacherDto,
    user: AuthenticatedUser,
  ) {
    const org = await this.findById(organizationId);
    if (!org) throw new NotFoundException('Organization not found');

    const isPlatformAdmin = user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (!isPlatformAdmin) {
      const membership = await this.memberRepository.findOne({
        where: { organizationId, userId: user.userId },
      });
      if (!membership || membership.role !== OrganizationRole.ADMIN) {
        throw new ForbiddenException('Only organization admins can create teachers/creators in this organization');
      }
    }

    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim();

    if (!dto.tempPassword || !dto.tempPassword.trim()) {
      throw new ConflictException('Password is required');
    }

    if (!this.userService) {
      throw new ConflictException('User service is unavailable');
    }

    const existingUser = await this.userService.findByEmail(email);
    if (existingUser) throw new ConflictException('User email already exists');

    await this.billingService?.assertSeatQuota(organizationId, 'teacher', 1);

    const passwordHash = await argon2.hash(dto.tempPassword.trim(), { type: argon2.argon2id });

    const newUser = await this.userService.create({
      email,
      username,
      passwordHash,
      role: UserRole.CREATOR,
      mustChangePassword: true,
      isActive: true,
    });

    const member = await this.addMember(organizationId, newUser.id, OrganizationRole.TEACHER);

    return {
      id: member.id,
      userId: newUser.id,
      username: newUser.username,
      email: newUser.email,
      role: OrganizationRole.TEACHER,
      mustChangePassword: true,
    };
  }

  async updateMember(
    organizationId: string,
    userId: string,
    dto: UpdateMemberDto,
    user: AuthenticatedUser,
  ) {
    const org = await this.findById(organizationId);
    if (!org) throw new NotFoundException('Organization not found');

    const isPlatformAdmin = user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (!isPlatformAdmin) {
      const requestingMember = await this.memberRepository.findOne({
        where: { organizationId, userId: user.userId },
      });
      if (!requestingMember || requestingMember.role !== OrganizationRole.ADMIN) {
        throw new ForbiddenException('Only organization admins can update member details');
      }
    }

    const member = await this.memberRepository.findOne({
      where: { organizationId, userId },
      relations: { user: true },
    });
    if (!member || !member.user) {
      throw new NotFoundException('Member not found in this organization');
    }

    const targetUser = member.user;

    if (dto.username !== undefined && dto.username.trim() && this.userService) {
      const newUsername = dto.username.trim();
      const existing = await this.userService.findByUsername(newUsername);
      if (existing && existing.id !== userId) {
        throw new ConflictException('Username already taken by another user');
      }
      targetUser.username = newUsername;
    }

    if (dto.email !== undefined && dto.email.trim() && this.userService) {
      const newEmail = dto.email.trim().toLowerCase();
      const existing = await this.userService.findByEmail(newEmail);
      if (existing && existing.id !== userId) {
        throw new ConflictException('Email already in use by another user');
      }
      targetUser.email = newEmail;
    }

    if (dto.password !== undefined && dto.password.trim()) {
      targetUser.passwordHash = await argon2.hash(dto.password.trim(), {
        type: argon2.argon2id,
      });
    }

    if (dto.phone !== undefined) {
      targetUser.phone = sanitizePhone(dto.phone);
    }

    if (dto.parentPhone !== undefined) {
      targetUser.parentPhone = sanitizePhone(dto.parentPhone);
    }

    if (dto.rollNumber !== undefined) {
      member.rollNumber = dto.rollNumber.trim() || null;
    }

    if (dto.role !== undefined) {
      const targetRole =
        dto.role === 'admin'
          ? OrganizationRole.ADMIN
          : dto.role === 'teacher'
          ? OrganizationRole.TEACHER
          : OrganizationRole.STUDENT;

      member.role = targetRole;
      if (targetRole === OrganizationRole.ADMIN) {
        member.adminType =
          dto.adminType === 'manager'
            ? OrganizationAdminType.MANAGER
            : dto.adminType === 'principal'
            ? OrganizationAdminType.PRINCIPAL
            : member.adminType ?? OrganizationAdminType.PRINCIPAL;
      } else {
        member.adminType = null;
      }

      if (targetRole === OrganizationRole.STUDENT) {
        targetUser.role = UserRole.USER;
      } else {
        targetUser.role = UserRole.CREATOR;
      }
    } else if (dto.adminType !== undefined && member.role === OrganizationRole.ADMIN) {
      member.adminType =
        dto.adminType === 'manager'
          ? OrganizationAdminType.MANAGER
          : OrganizationAdminType.PRINCIPAL;
    }

    if (dto.isActive !== undefined) {
      member.isActive = dto.isActive;
      targetUser.isActive = dto.isActive;
    }

    if (this.userService) {
      await this.userService.save(targetUser);
    }
    await this.memberRepository.save(member);

    return {
      id: member.id,
      userId: targetUser.id,
      username: targetUser.username,
      email: targetUser.email,
      phone: targetUser.phone ?? null,
      parentPhone: targetUser.parentPhone ?? null,
      rollNumber: member.rollNumber ?? null,
      role: member.role,
      isActive: targetUser.isActive,
      updatedAt: new Date().toISOString(),
    };
  }

  async deleteMember(
    organizationId: string,
    userId: string,
    user: AuthenticatedUser,
  ) {
    const org = await this.findById(organizationId);
    if (!org) throw new NotFoundException('Organization not found');

    const isPlatformAdmin = user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (!isPlatformAdmin) {
      const requestingMember = await this.memberRepository.findOne({
        where: { organizationId, userId: user.userId },
      });
      if (!requestingMember || requestingMember.role !== OrganizationRole.ADMIN) {
        throw new ForbiddenException('Only organization admins can remove members');
      }
    }

    if (user.userId === userId) {
      throw new ConflictException('You cannot remove yourself from the organization');
    }

    const member = await this.memberRepository.findOne({
      where: { organizationId, userId },
      relations: { user: true },
    });
    if (!member) {
      throw new NotFoundException('Member not found in this organization');
    }

    if (
      !isPlatformAdmin &&
      (member.user?.platformRole === 'platform_admin' || member.user?.role === UserRole.ADMIN)
    ) {
      throw new ForbiddenException('You cannot delete a platform administrator');
    }

    let deletedUserFromDb = false;

    await this.dataSource.transaction(async (manager) => {
      // 1. Remove classroom student enrollments for this organization
      await manager.query(`
        DELETE FROM "classroom_students"
        WHERE "student_id" = $1 AND "classroom_id" IN (
          SELECT "id" FROM "classrooms" WHERE "organization_id" = $2
        )
      `, [userId, organizationId]);

      // 2. Remove classroom teacher assignments for this organization
      await manager.query(`
        DELETE FROM "classroom_teachers"
        WHERE "teacher_id" = $1 AND "classroom_id" IN (
          SELECT "id" FROM "classrooms" WHERE "organization_id" = $2
        )
      `, [userId, organizationId]);

      // 3. Remove student quiz assignment recipient entries in this organization
      await manager.query(`
        DELETE FROM "quiz_assignment_recipients"
        WHERE "student_id" = $1 AND "assignment_id" IN (
          SELECT "id" FROM "quiz_assignments" WHERE "organization_id" = $2
        )
      `, [userId, organizationId]);

      // 4. Delete the organization member entry
      await manager.delete(OrganizationMember, { id: member.id });

      // 5. Permanently delete the user from the database if they belong to no other organization
      const remainingRows = await manager.query(
        `SELECT COUNT(*)::int AS count FROM "organization_members" WHERE "user_id" = $1`,
        [userId],
      );
      const remainingMemberships = Number(remainingRows?.[0]?.count ?? 0);
      if (remainingMemberships === 0) {
        await permanentlyDeleteUserInTransaction(manager, userId, user.userId);
        deletedUserFromDb = true;
      }
    });

    return {
      success: true,
      deletedUser: deletedUserFromDb,
      message: deletedUserFromDb
        ? 'User permanently deleted from database'
        : 'Member removed from organization',
    };
  }
}
