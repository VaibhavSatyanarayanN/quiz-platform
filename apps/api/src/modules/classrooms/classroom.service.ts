import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes } from 'node:crypto';
import * as argon2 from 'argon2';
import { Classroom } from './entities/classroom.entity.js';
import { ClassroomTeacher } from './entities/classroom-teacher.entity.js';
import { ClassroomStudent } from './entities/classroom-student.entity.js';
import { OrganizationService } from '../organizations/organization.service.js';
import { UserService } from '../users/user.service.js';
import { BillingService } from '../billing/billing.service.js';
import { CreateClassroomDto } from './dto/create-classroom.dto.js';
import { JoinClassroomByInviteDto } from './dto/join-classroom-invite.dto.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { OrganizationRole } from '../organizations/enums/organization-role.enum.js';
import {
  generateClassroomInviteCode,
  sanitizePhone,
} from '../organizations/utils/student-csv.util.js';

@Injectable()
export class ClassroomService {
  constructor(
    @InjectRepository(Classroom)
    private readonly classroomRepository: Repository<Classroom>,

    @InjectRepository(ClassroomTeacher)
    private readonly classroomTeacherRepository: Repository<ClassroomTeacher>,

    @InjectRepository(ClassroomStudent)
    private readonly classroomStudentRepository: Repository<ClassroomStudent>,

    private readonly organizationService: OrganizationService,

    @Optional()
    private readonly userService?: UserService,

    @Optional()
    private readonly billingService?: BillingService,
  ) {}

  private async generateUniqueInviteCode(): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt++) {
      const code = generateClassroomInviteCode(8);
      const existing = await this.classroomRepository.findOne({
        where: { inviteCode: code },
      });
      if (!existing || existing.inviteCode !== code) {
        return code;
      }
    }
    return generateClassroomInviteCode(10);
  }

  async createClassroom(dto: CreateClassroomDto, user: AuthenticatedUser): Promise<Classroom> {
    const isPlatformAdmin = user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (!isPlatformAdmin) {
      const membership = await this.organizationService.getUserMemberships(user.userId);
      const isMember = membership.some((m) => m.organizationId === dto.organizationId);
      if (!isMember) {
        throw new ForbiddenException('You do not belong to this organization');
      }
    }

    const inviteCode = await this.generateUniqueInviteCode();

    const classroom = this.classroomRepository.create({
      organizationId: dto.organizationId,
      name: dto.name.trim(),
      description: dto.description?.trim() ?? null,
      inviteCode,
      inviteEnabled: true,
      createdBy: user.userId,
      isActive: true,
    });

    const saved = await this.classroomRepository.save(classroom);

    // Automatically add creator as a teacher in this classroom
    const teacherRecord = this.classroomTeacherRepository.create({
      classroomId: saved.id,
      teacherId: user.userId,
    });
    await this.classroomTeacherRepository.save(teacherRecord);

    return saved;
  }

  async getClassroomsForUser(user: AuthenticatedUser, organizationId?: string) {
    const query = this.classroomRepository.createQueryBuilder('c')
      .where('c.isActive = :active', { active: true });

    if (organizationId) {
      query.andWhere('c.organizationId = :organizationId', { organizationId });
    }

    const isPlatformAdmin = user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (!isPlatformAdmin) {
      const memberships = await this.organizationService.getUserMemberships(user.userId);
      const isOrgAdmin = memberships.some(
        (m) => m.role === OrganizationRole.ADMIN || (m.role as string) === 'admin',
      );

      if (!isOrgAdmin) {
        // Find classrooms where user is a teacher or enrolled student
        query.leftJoin(ClassroomTeacher, 'ct', 'ct.classroomId = c.id')
          .leftJoin(ClassroomStudent, 'cs', 'cs.classroomId = c.id')
          .andWhere('(ct.teacherId = :userId OR (cs.studentId = :userId AND cs.isActive = true))', {
            userId: user.userId,
          });
      }
    }

    const classrooms = await query.orderBy('c.createdAt', 'DESC').getMany();
    return classrooms;
  }

  async getClassroomDetails(classroomId: string, user: AuthenticatedUser) {
    const classroom = await this.classroomRepository.findOne({
      where: { id: classroomId },
      relations: { organization: true },
    });

    if (!classroom) {
      throw new NotFoundException('Classroom not found');
    }

    await this.assertCanViewClassroom(classroom, user);

    // Lazily ensure older classrooms receive a shareable invite code
    if (!classroom.inviteCode) {
      classroom.inviteCode = await this.generateUniqueInviteCode();
      if (classroom.inviteEnabled === undefined || classroom.inviteEnabled === null) {
        classroom.inviteEnabled = true;
      }
      await this.classroomRepository.save(classroom);
    }

    const teachers = await this.classroomTeacherRepository.find({
      where: { classroomId },
      relations: { teacher: true },
    });

    const students = await this.classroomStudentRepository.find({
      where: { classroomId, isActive: true },
      relations: { student: true },
    });

    return {
      ...classroom,
      organizationName: classroom.organization?.name ?? null,
      inviteCode: classroom.inviteCode ?? null,
      inviteEnabled: classroom.inviteEnabled !== false,
      teachers: teachers.map((t) => ({
        id: t.id,
        teacherId: t.teacherId,
        username: t.teacher?.username,
        email: t.teacher?.email,
      })),
      students: students.map((s) => ({
        id: s.id,
        studentId: s.studentId,
        username: s.student?.username,
        email: s.student?.email,
        phone: s.student?.phone ?? null,
        parentPhone: s.student?.parentPhone ?? null,
        joinedAt: s.joinedAt,
      })),
    };
  }

  async regenerateInviteCode(classroomId: string, user: AuthenticatedUser) {
    const classroom = await this.classroomRepository.findOne({ where: { id: classroomId } });
    if (!classroom) throw new NotFoundException('Classroom not found');

    await this.assertCanManageClassroom(classroom, user);

    classroom.inviteCode = await this.generateUniqueInviteCode();
    classroom.inviteEnabled = true;
    const saved = await this.classroomRepository.save(classroom);

    return {
      classroomId: saved.id,
      inviteCode: saved.inviteCode,
      inviteEnabled: saved.inviteEnabled,
    };
  }

  async updateInviteSettings(
    classroomId: string,
    inviteEnabled: boolean,
    user: AuthenticatedUser,
  ) {
    const classroom = await this.classroomRepository.findOne({ where: { id: classroomId } });
    if (!classroom) throw new NotFoundException('Classroom not found');

    await this.assertCanManageClassroom(classroom, user);

    if (!classroom.inviteCode) {
      classroom.inviteCode = await this.generateUniqueInviteCode();
    }
    classroom.inviteEnabled = Boolean(inviteEnabled);
    const saved = await this.classroomRepository.save(classroom);

    return {
      classroomId: saved.id,
      inviteCode: saved.inviteCode,
      inviteEnabled: saved.inviteEnabled,
    };
  }

  async getClassroomByInviteCode(rawInviteCode: string) {
    const code = (rawInviteCode || '').trim().toUpperCase();
    if (!code) {
      throw new NotFoundException('Invite code is required');
    }

    const classroom = await this.classroomRepository.findOne({
      where: { inviteCode: code, isActive: true },
      relations: { organization: true },
    });

    if (!classroom) {
      throw new NotFoundException('Classroom invite link is invalid or expired');
    }

    return {
      classroomId: classroom.id,
      classroomName: classroom.name,
      description: classroom.description ?? null,
      organizationName: classroom.organization?.name ?? 'Inquizia Academy',
      inviteCode: classroom.inviteCode,
      inviteEnabled: classroom.inviteEnabled !== false,
    };
  }

  async joinClassroomByInviteCode(
    rawInviteCode: string,
    dto: JoinClassroomByInviteDto,
  ) {
    const code = (rawInviteCode || '').trim().toUpperCase();
    const classroom = await this.classroomRepository.findOne({
      where: { inviteCode: code, isActive: true },
      relations: { organization: true },
    });

    if (!classroom) {
      throw new NotFoundException('Classroom invite link is invalid or expired');
    }

    if (classroom.inviteEnabled === false) {
      throw new ForbiddenException('Self-registration via invite link is currently paused for this classroom');
    }

    if (!this.userService) {
      throw new ConflictException('User service is unavailable');
    }

    const phone = sanitizePhone(dto.phone);
    const parentPhone = sanitizePhone(dto.parentPhone);
    const rollNumber = dto.rollNumber?.trim() || null;

    let email = dto.email?.trim().toLowerCase() || '';
    if (!email) {
      if (!phone) {
        throw new BadRequestException('Please provide either your email address or mobile number');
      }
      const digits = phone.replace(/\D/g, '');
      const slug = classroom.organization?.slug || 'org';
      email = `${digits}@${slug}.inquizia.local`;
    }

    const existingUser = await this.userService.findByEmail(email);
    if (existingUser) {
      throw new ConflictException(
        'An account with this email or mobile number already exists. Please sign in instead.',
      );
    }

    await this.billingService?.assertSeatQuota(classroom.organizationId, 'student', 1);

    const baseUsername = dto.name
      .trim()
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9._-]/g, '')
      .slice(0, 40) || `student_${randomBytes(2).toString('hex')}`;

    let username = baseUsername;
    if (await this.userService.findByUsername(username)) {
      username = `${baseUsername}_${randomBytes(2).toString('hex')}`;
    }

    const passwordHash = await argon2.hash(dto.password.trim(), { type: argon2.argon2id });

    const newUser = await this.userService.create({
      email,
      username,
      phone,
      parentPhone,
      passwordHash,
      role: UserRole.USER,
      mustChangePassword: false,
      isActive: true,
    });

    await this.organizationService.addMember(
      classroom.organizationId,
      newUser.id,
      OrganizationRole.STUDENT,
      rollNumber,
    );

    const enrollment = this.classroomStudentRepository.create({
      classroomId: classroom.id,
      studentId: newUser.id,
      isActive: true,
    });
    await this.classroomStudentRepository.save(enrollment);

    return {
      joined: true,
      classroomId: classroom.id,
      classroomName: classroom.name,
      organizationName: classroom.organization?.name ?? 'Inquizia Academy',
      userId: newUser.id,
      username: newUser.username,
      email: newUser.email,
      phone: newUser.phone ?? null,
      parentPhone: newUser.parentPhone ?? null,
      rollNumber,
    };
  }

  async addTeacher(classroomId: string, teacherId: string, user: AuthenticatedUser) {
    const classroom = await this.classroomRepository.findOne({ where: { id: classroomId } });
    if (!classroom) throw new NotFoundException('Classroom not found');

    await this.assertCanManageClassroom(classroom, user);

    const existing = await this.classroomTeacherRepository.findOne({
      where: { classroomId, teacherId },
    });
    if (existing) throw new ConflictException('Teacher already assigned to classroom');

    const record = this.classroomTeacherRepository.create({ classroomId, teacherId });
    return this.classroomTeacherRepository.save(record);
  }

  async removeTeacher(classroomId: string, teacherId: string, user: AuthenticatedUser) {
    const classroom = await this.classroomRepository.findOne({ where: { id: classroomId } });
    if (!classroom) throw new NotFoundException('Classroom not found');

    await this.assertCanManageClassroom(classroom, user);

    const record = await this.classroomTeacherRepository.findOne({
      where: { classroomId, teacherId },
    });
    if (!record) throw new NotFoundException('Teacher assignment not found');
    await this.classroomTeacherRepository.remove(record);
    return { message: 'Teacher removed from classroom' };
  }

  async addStudent(classroomId: string, studentId: string, user: AuthenticatedUser) {
    const classroom = await this.classroomRepository.findOne({ where: { id: classroomId } });
    if (!classroom) throw new NotFoundException('Classroom not found');

    await this.assertCanManageClassroom(classroom, user);

    const existing = await this.classroomStudentRepository.findOne({
      where: { classroomId, studentId },
    });

    if (existing) {
      if (!existing.isActive) {
        existing.isActive = true;
        return this.classroomStudentRepository.save(existing);
      }
      throw new ConflictException('Student already enrolled in classroom');
    }

    const record = this.classroomStudentRepository.create({ classroomId, studentId, isActive: true });
    return this.classroomStudentRepository.save(record);
  }

  async removeStudent(classroomId: string, studentId: string, user: AuthenticatedUser) {
    const classroom = await this.classroomRepository.findOne({ where: { id: classroomId } });
    if (!classroom) throw new NotFoundException('Classroom not found');

    await this.assertCanManageClassroom(classroom, user);

    const record = await this.classroomStudentRepository.findOne({
      where: { classroomId, studentId },
    });
    if (!record) throw new NotFoundException('Student enrollment not found');
    record.isActive = false;
    await this.classroomStudentRepository.save(record);
    return { message: 'Student removed from classroom' };
  }

  private async assertCanManageClassroom(classroom: Classroom, user: AuthenticatedUser): Promise<void> {
    const isPlatformAdmin = user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (isPlatformAdmin || classroom.createdBy === user.userId) {
      return;
    }

    const isTeacher = await this.classroomTeacherRepository.findOne({
      where: { classroomId: classroom.id, teacherId: user.userId },
    });
    if (isTeacher) {
      return;
    }

    const memberships = await this.organizationService.getUserMemberships(user.userId);
    const isOrgAdmin = memberships.some(
      (m) =>
        m.organizationId === classroom.organizationId &&
        (m.role === OrganizationRole.ADMIN || (m.role as string) === 'admin'),
    );
    if (isOrgAdmin) {
      return;
    }

    throw new ForbiddenException('You do not have permission to manage this classroom');
  }

  private async assertCanViewClassroom(classroom: Classroom, user: AuthenticatedUser): Promise<void> {
    const isPlatformAdmin = user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (isPlatformAdmin || classroom.createdBy === user.userId) {
      return;
    }

    const isTeacher = await this.classroomTeacherRepository.findOne({
      where: { classroomId: classroom.id, teacherId: user.userId },
    });
    if (isTeacher) {
      return;
    }

    const isStudent = await this.classroomStudentRepository.findOne({
      where: { classroomId: classroom.id, studentId: user.userId, isActive: true },
    });
    if (isStudent) {
      return;
    }

    const memberships = await this.organizationService.getUserMemberships(user.userId);
    const isOrgAdmin = memberships.some(
      (m) =>
        m.organizationId === classroom.organizationId &&
        (m.role === OrganizationRole.ADMIN || (m.role as string) === 'admin'),
    );
    if (isOrgAdmin) {
      return;
    }

    throw new ForbiddenException('You do not have permission to access this classroom');
  }
}
