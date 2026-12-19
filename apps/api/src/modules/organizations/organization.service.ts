import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Organization } from './entities/organization.entity.js';
import { OrganizationMember } from './entities/organization-member.entity.js';
import { OrganizationRole } from './enums/organization-role.enum.js';
import { randomBytes } from 'node:crypto';
import { Quiz } from '../quizzes/entities/quiz.entity.js';
import { QuizAttempt } from '../quizzes/entities/quiz-attempt.entity.js';
import { QuizStatus } from '../quizzes/enums/quiz-status.enum.js';
import { AttemptStatus } from '../quizzes/enums/attempt-status.enum.js';
import { OrganizationAnalyticsResponseDto, TopQuizAnalyticsDto } from './dto/organization-analytics.dto.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { UserService } from '../users/user.service.js';
import * as argon2 from 'argon2';
import { CreateOrgStudentDto } from './dto/create-student.dto.js';
import { CreateOrgTeacherDto } from './dto/create-teacher.dto.js';
import { UpdateOrganizationDto } from './dto/update-organization.dto.js';
import { UpdateMemberDto } from './dto/update-member.dto.js';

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

      // 4. Delete organization member records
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
    return this.memberRepository.find({
      where: { userId },
      relations: { organization: true },
    });
  }

  async getPrimaryMembership(userId: string): Promise<OrganizationMember | null> {
    const memberships = await this.getUserMemberships(userId);
    return memberships.find((m) => m.organization?.isActive) ?? memberships[0] ?? null;
  }

  async addMember(
    organizationId: string,
    userId: string,
    role: OrganizationRole = OrganizationRole.TEACHER,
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

    const member = this.memberRepository.create({
      organizationId,
      userId,
      role,
    });

    return this.memberRepository.save(member);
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

    const passwordHash = await argon2.hash(dto.tempPassword.trim(), { type: argon2.argon2id });

    const newUser = await this.userService.create({
      email,
      username,
      passwordHash,
      role: UserRole.USER,
      mustChangePassword: true,
      isActive: true,
    });

    const member = await this.addMember(organizationId, newUser.id, OrganizationRole.STUDENT);

    return {
      id: member.id,
      userId: newUser.id,
      username: newUser.username,
      email: newUser.email,
      role: OrganizationRole.STUDENT,
      mustChangePassword: true,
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

    if (dto.role !== undefined) {
      const targetRole =
        dto.role === 'admin'
          ? OrganizationRole.ADMIN
          : dto.role === 'teacher'
          ? OrganizationRole.TEACHER
          : OrganizationRole.STUDENT;

      member.role = targetRole;

      if (targetRole === OrganizationRole.STUDENT) {
        targetUser.role = UserRole.USER;
      } else {
        targetUser.role = UserRole.CREATOR;
      }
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

    await this.dataSource.transaction(async (manager) => {
      // 1. Remove classroom student enrollments
      await manager.query(`
        DELETE FROM "classroom_students"
        WHERE "student_id" = $1 AND "classroom_id" IN (
          SELECT "id" FROM "classrooms" WHERE "organization_id" = $2
        )
      `, [userId, organizationId]).catch(() => {});

      // 2. Remove classroom teacher assignments
      await manager.query(`
        DELETE FROM "classroom_teachers"
        WHERE "teacher_id" = $1 AND "classroom_id" IN (
          SELECT "id" FROM "classrooms" WHERE "organization_id" = $2
        )
      `, [userId, organizationId]).catch(() => {});

      // 3. Remove quiz assignments
      await manager.query(`
        DELETE FROM "quiz_assignments"
        WHERE "user_id" = $1 AND "organization_id" = $2
      `, [userId, organizationId]).catch(() => {});

      // 4. Delete the organization member entry
      await manager.delete(OrganizationMember, { id: member.id });
    });

    return { success: true, message: 'Member successfully removed from organization' };
  }
}
