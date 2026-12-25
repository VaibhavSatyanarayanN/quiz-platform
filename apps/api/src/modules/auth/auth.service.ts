import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { UserService } from '../users/user.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { createHash, randomBytes } from 'node:crypto';
import { Session } from './entities/session.entity.js';
import { Repository } from 'typeorm/repository/Repository.js';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource } from 'typeorm/data-source/index.js';
import { UserRole } from '../users/enums/user-role.enum.js';

import { OrganizationService } from '../organizations/organization.service.js';
import { OrganizationRole } from '../organizations/enums/organization-role.enum.js';
import { OrganizationAdminType } from '../organizations/enums/organization-admin-type.enum.js';
import { Quiz } from '../quizzes/entities/quiz.entity.js';
import { QuizStatus } from '../quizzes/enums/quiz-status.enum.js';
import { QuizAssignment } from '../quiz-assignments/entities/quiz-assignment.entity.js';
import { QuizAssignmentRecipient } from '../quiz-assignments/entities/quiz-assignment-recipient.entity.js';

import { ChangePasswordDto } from './dto/change-password.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly userService: UserService,
    private readonly organizationService: OrganizationService,
    private readonly jwtService: JwtService,

    @InjectRepository(Session)
    private readonly sessionRepository: Repository<Session>,

    private readonly dataSource: DataSource, //used to create a transaction for refresh token rotation or atomic operations

    @Optional()
    private readonly configService?: ConfigService,
  ) { }

  async getMeProfile(userId: string) {
    const user = await this.userService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }

    const memberships = await this.organizationService.getUserMemberships(userId);

    const organizations = memberships
      .filter((m) => m.organization?.isActive)
      .map((m) => ({
        organizationId: m.organizationId,
        organizationName: m.organization.name,
        organizationSlug: m.organization.slug,
        role: m.role,
        adminType: m.adminType,
      }));

    return {
      userId: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      platformRole: user.platformRole || user.role,
      mustChangePassword: user.mustChangePassword ?? false,
      organizations,
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.userService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }

    const isValid = await argon2.verify(user.passwordHash, dto.oldPassword);
    if (!isValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const newPasswordHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
    });

    user.passwordHash = newPasswordHash;
    user.mustChangePassword = false;

    await this.userService.save(user);

    return { message: 'Password updated successfully' };
  }

  private async sendPasswordResetEmail(
    email: string,
    username: string,
    resetUrl: string,
  ): Promise<void> {
    const resendApiKey = (
      this.configService?.get<string>('RESEND_API_KEY') ??
      process.env.RESEND_API_KEY ??
      ''
    ).trim();
    const emailFrom = (
      this.configService?.get<string>('EMAIL_FROM') ??
      process.env.EMAIL_FROM ??
      'Inquizia AI <no-reply@inquizia.ai>'
    ).trim();
    const webhookUrl = (
      this.configService?.get<string>('EMAIL_WEBHOOK_URL') ??
      process.env.EMAIL_WEBHOOK_URL ??
      ''
    ).trim();
    const nodeEnv =
      this.configService?.get<string>('NODE_ENV') ??
      process.env.NODE_ENV ??
      'development';

    if (resendApiKey) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: emailFrom,
            to: [email],
            subject: 'Reset your Inquizia AI password',
            html: `<p>Hi ${username},</p><p>We received a request to reset your Inquizia AI password. Click the link below to choose a new password (valid for 30 minutes):</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
            text: `Hi ${username},\n\nReset your Inquizia AI password (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
          }),
        });
        if (!res.ok) {
          const errBody = await res.text();
          this.logger.error(`Resend email delivery failed (${res.status}): ${errBody}`);
        }
        return;
      } catch (err) {
        this.logger.error(
          `Resend email delivery error: ${err instanceof Error ? err.message : String(err)}`,
        );
        return;
      }
    }

    if (webhookUrl) {
      try {
        await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'password_reset',
            to: email,
            username,
            resetUrl,
            expiresInMinutes: 30,
          }),
        });
        return;
      } catch (err) {
        this.logger.error(
          `Email webhook delivery error: ${err instanceof Error ? err.message : String(err)}`,
        );
        return;
      }
    }

    if (nodeEnv === 'production') {
      this.logger.warn(
        `Password reset requested for ${email}, but neither RESEND_API_KEY nor EMAIL_WEBHOOK_URL is configured.`,
      );
    } else {
      this.logger.log(`[Dev Password Reset] ${email} -> ${resetUrl}`);
    }
  }

  async requestPasswordReset(dto: ForgotPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const genericResponse = {
      message:
        'If an account exists with that email address, we have sent a password reset link.',
    };

    const user = await this.userService.findByEmail(email);
    if (!user || !user.isActive) {
      return genericResponse;
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashRefreshToken(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpiresAt = expiresAt;
    await this.userService.save(user);

    const publicUrl = (
      this.configService?.get<string>('APP_PUBLIC_URL') ??
      process.env.APP_PUBLIC_URL ??
      'http://localhost:5173'
    ).replace(/\/+$/, '');
    const resetUrl = `${publicUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

    await this.sendPasswordResetEmail(user.email, user.username, resetUrl);
    return genericResponse;
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = this.hashRefreshToken(dto.token.trim());
    const user = await this.userService.findByPasswordResetTokenHash(tokenHash);

    if (
      !user ||
      !user.isActive ||
      !user.passwordResetExpiresAt ||
      user.passwordResetExpiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'Password reset link is invalid or has expired. Please request a new one.',
      );
    }

    user.passwordHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
    });
    user.mustChangePassword = false;
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    await this.userService.save(user);

    // Revoke all existing refresh sessions after password reset
    await this.sessionRepository.delete({ userId: user.id });

    return {
      message:
        'Your password has been reset successfully. Please sign in with your new password.',
    };
  }

  private generateRefreshToken(): string {
    return randomBytes(64).toString('hex');
  }

  private hashRefreshToken(refreshToken: string): string {
    return createHash('sha256')
      .update(refreshToken)
      .digest('hex');
  }

  private getRefreshTokenExpiry(): Date {
    const expiresAt = new Date();

    expiresAt.setDate(expiresAt.getDate() + 7);

    return expiresAt;
  }

  async register(registerDto: RegisterDto) {
    const email = registerDto.email.trim().toLowerCase();
    const username = registerDto.username.trim();
    const shareCode = registerDto.joinQuizShareCode?.trim() || null;

    const existingEmail = await this.userService.findByEmail(email);

    if (existingEmail) {
      throw new ConflictException('Email or username already exists');
    }

    const existingUsername =
      await this.userService.findByUsername(username);

    if (existingUsername) {
      throw new ConflictException('Email or username already exists');
    }

    let publicQuiz: Quiz | null = null;
    if (shareCode && this.dataSource && typeof this.dataSource.getRepository === 'function') {
      const quizRepo = this.dataSource.getRepository(Quiz);
      publicQuiz = await quizRepo.findOne({
        where: {
          publicShareCode: shareCode,
          status: QuizStatus.PUBLISHED,
          isPublicLinkEnabled: true,
        },
        relations: { organization: true },
      });
      if (!publicQuiz) {
        throw new BadRequestException(
          'This public quiz link is invalid, unpublished, or has been disabled by the creator.',
        );
      }
    }

    const passwordHash = await argon2.hash(registerDto.password, {
      type: argon2.argon2id,
    });

    // Visitors registering from a shared public quiz link join as learners in that quiz's org;
    // standard self-signups become Principal Admins of their own organization workspace.
    const assignedUserRole = shareCode ? UserRole.USER : UserRole.CREATOR;

    const user = await this.userService.create({
      email,
      username,
      passwordHash,
      role: assignedUserRole,
    });

    let organizationSummary: {
      id: string;
      name: string;
      slug: string;
      role: string;
      adminType?: string | null;
    } | null = null;

    if (shareCode) {
      if (
        publicQuiz?.organizationId &&
        this.organizationService?.ensureStudentMembership &&
        this.dataSource &&
        typeof this.dataSource.getRepository === 'function'
      ) {
        await this.organizationService.ensureStudentMembership(
          publicQuiz.organizationId,
          user.id,
        );

        const assignmentRepo = this.dataSource.getRepository(QuizAssignment);
        const recipientRepo = this.dataSource.getRepository(QuizAssignmentRecipient);
        const activeAssignments = await assignmentRepo.find({
          where: {
            quizId: publicQuiz.id,
            organizationId: publicQuiz.organizationId,
            isActive: true,
          },
        });
        if (activeAssignments.length > 0) {
          const firstAssignment = activeAssignments[0];
          const existingRecipient = await recipientRepo.findOne({
            where: { assignmentId: firstAssignment.id, studentId: user.id },
          });
          if (!existingRecipient) {
            await recipientRepo.save(
              recipientRepo.create({
                assignmentId: firstAssignment.id,
                studentId: user.id,
              }),
            );
          }
        }

        if (publicQuiz.organization) {
          organizationSummary = {
            id: publicQuiz.organization.id,
            name: publicQuiz.organization.name,
            slug: publicQuiz.organization.slug,
            role: OrganizationRole.STUDENT,
            adminType: null,
          };
        }
      }
    } else if (this.organizationService?.createOrganizationWithPrincipal) {
      const requestedOrgName = registerDto.organizationName?.trim();
      const orgName =
        requestedOrgName && requestedOrgName.length >= 2
          ? requestedOrgName
          : `${username}'s Workspace`;

      const { organization, member } =
        await this.organizationService.createOrganizationWithPrincipal(
          orgName,
          user.id,
        );

      organizationSummary = {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        role: member.role,
        adminType: member.adminType ?? OrganizationAdminType.PRINCIPAL,
      };
    }

    return {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      ...(organizationSummary ? { organization: organizationSummary } : {}),
    };
  }

  async login(loginDto: LoginDto) {
    const email = loginDto.email.trim().toLowerCase();

    const user = await this.userService.findByEmail(email);

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await argon2.verify(
      user.passwordHash,
      loginDto.password,
    );

    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      role: user.role,
    });

    const refreshToken = this.generateRefreshToken();

    const refreshTokenHash =
      this.hashRefreshToken(refreshToken);

    const expiresAt = this.getRefreshTokenExpiry();

    const session = this.sessionRepository.create({
      userId: user.id,
      refreshTokenHash,
      expiresAt,
    });

    await this.sessionRepository.save(session);

    return {
      accessToken,
      refreshToken,
    };
  }

  async refresh(refreshToken: string) {
    const refreshTokenHash =
      this.hashRefreshToken(refreshToken);

    const session = await this.sessionRepository.findOne({
      where: {
        refreshTokenHash,
      },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (session.revokedAt) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.userService.findById(session.userId);

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      role: user.role,
    });

    const newRefreshToken = this.generateRefreshToken();

    const newRefreshTokenHash =
      this.hashRefreshToken(newRefreshToken);

    const result = await this.dataSource.transaction(
      async (manager) => {
        const sessionRepository =
          manager.getRepository(Session);

        session.revokedAt = new Date();
        session.lastUsedAt = new Date();

        const newSession = sessionRepository.create({
          userId: user.id,
          refreshTokenHash: newRefreshTokenHash,
          expiresAt: this.getRefreshTokenExpiry(),
        });

        const savedSession =
          await sessionRepository.save(newSession);

        session.replacedBySessionId = savedSession.id;

        await sessionRepository.save(session);

        return {
          accessToken,
          refreshToken: newRefreshToken,
        };
      },
    );

    return result;
  }
}