import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { OrganizationService } from '../organizations/organization.service.js';
import { UserService } from '../users/user.service.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { OrganizationRole } from '../organizations/enums/organization-role.enum.js';
import { OrganizationAdminType } from '../organizations/enums/organization-admin-type.enum.js';
import { CreateOrganizationCreatorDto } from './dto/create-creator.dto.js';
import { CreateOrganizationDto } from '../organizations/dto/create-organization.dto.js';
import { UpdateOrganizationDto } from '../organizations/dto/update-organization.dto.js';
import { UpdateCreatorDto } from './dto/update-creator.dto.js';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity.js';
import { Repository } from 'typeorm';

@Injectable()
export class AdminService {
  constructor(
    private readonly organizationService: OrganizationService,
    private readonly userService: UserService,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async getOverview() {
    const organizations = await this.organizationService.findAll();
    const activeOrganizations = organizations.filter((o) => o.isActive).length;

    let totalCreators = 0;
    for (const org of organizations) {
      totalCreators += await this.organizationService.getCreatorCount(org.id);
    }

    return {
      totalOrganizations: organizations.length,
      activeOrganizations,
      totalCreators,
    };
  }

  async getOrganizations() {
    const orgs = await this.organizationService.findAll();
    const result = await Promise.all(
      orgs.map(async (org) => {
        const creatorsCount = await this.organizationService.getCreatorCount(org.id);
        return {
          id: org.id,
          name: org.name,
          slug: org.slug,
          isActive: org.isActive,
          creatorsCount,
          createdAt: org.createdAt,
          updatedAt: org.updatedAt,
        };
      }),
    );
    return { items: result };
  }

  async getOrganization(organizationId: string) {
    const org = await this.organizationService.findById(organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }
    const creatorsCount = await this.organizationService.getCreatorCount(org.id);
    return {
      id: org.id,
      name: org.name,
      slug: org.slug,
      isActive: org.isActive,
      creatorsCount,
      createdAt: org.createdAt,
      updatedAt: org.updatedAt,
    };
  }

  async createOrganization(dto: CreateOrganizationDto) {
    return this.organizationService.createOrganization(dto.name);
  }

  async updateOrganization(organizationId: string, dto: UpdateOrganizationDto) {
    return this.organizationService.updateOrganization(organizationId, dto);
  }

  async deleteOrganization(organizationId: string) {
    return this.organizationService.deleteOrganization(organizationId);
  }

  async getOrganizationCreators(organizationId: string) {
    const org = await this.organizationService.findById(organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    const members = await this.organizationService.getMembers(organizationId);
    return {
      items: members.map((m) => ({
        id: m.id,
        userId: m.user.id,
        name: m.user.username,
        username: m.user.username,
        email: m.user.email,
        phone: m.user.phone ?? null,
        parentPhone: m.user.parentPhone ?? null,
        rollNumber: m.rollNumber ?? null,
        adminType: m.adminType ?? null,
        isActive: m.user.isActive,
        role: m.role,
        createdAt: m.createdAt,
      })),
    };
  }

  async createOrganizationCreator(
    organizationId: string,
    dto: CreateOrganizationCreatorDto,
  ) {
    const org = await this.organizationService.findById(organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    if (!org.isActive) {
      throw new ConflictException('Cannot add creators to an inactive organization');
    }

    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim();

    const existingEmail = await this.userService.findByEmail(email);
    if (existingEmail) {
      throw new ConflictException('A user with this email already exists');
    }

    const existingUsername = await this.userService.findByUsername(username);
    if (existingUsername) {
      throw new ConflictException('A user with this username already exists');
    }

    if (!dto.password || !dto.password.trim()) {
      throw new ConflictException('Password is required');
    }

    const plainPassword = dto.password.trim();
    const passwordHash = await argon2.hash(plainPassword, {
      type: argon2.argon2id,
    });

    const targetOrgRole =
      dto.role === 'admin'
        ? OrganizationRole.ADMIN
        : dto.role === 'student'
          ? OrganizationRole.STUDENT
          : OrganizationRole.TEACHER;

    const targetPlatformRole =
      targetOrgRole === OrganizationRole.STUDENT
        ? UserRole.USER
        : UserRole.CREATOR;

    const targetAdminType =
      targetOrgRole === OrganizationRole.ADMIN
        ? dto.adminType === 'manager'
          ? OrganizationAdminType.MANAGER
          : OrganizationAdminType.PRINCIPAL
        : null;

    const user = await this.userService.create({
      email,
      username,
      passwordHash,
      phone: dto.phone?.trim() || null,
      parentPhone: dto.parentPhone?.trim() || null,
      role: targetPlatformRole,
      isActive: true,
    });

    const member = await this.organizationService.addMember(
      organizationId,
      user.id,
      targetOrgRole,
      dto.rollNumber?.trim() || null,
      targetAdminType,
    );

    return {
      id: member.id,
      userId: user.id,
      username: user.username,
      email: user.email,
      phone: user.phone ?? null,
      parentPhone: user.parentPhone ?? null,
      rollNumber: member.rollNumber ?? null,
      adminType: member.adminType ?? null,
      isActive: user.isActive,
      platformRole: user.role,
      organizationRole: member.role,
      organizationId: org.id,
      organizationName: org.name,
      createdAt: user.createdAt,
    };
  }

  async updateCreatorStatus(
    organizationId: string,
    userId: string,
    isActive: boolean,
  ) {
    const members = await this.organizationService.getMembers(organizationId);
    const member = members.find((m) => m.user.id === userId);

    if (!member) {
      throw new NotFoundException('Creator not found in this organization');
    }

    const user = member.user;
    user.isActive = isActive;
    await this.userRepository.save(user);

    return {
      userId: user.id,
      username: user.username,
      email: user.email,
      isActive: user.isActive,
    };
  }

  async updateOrganizationCreator(
    organizationId: string,
    userId: string,
    dto: UpdateCreatorDto,
  ) {
    return this.organizationService.updateMember(
      organizationId,
      userId,
      dto,
      {
        userId: 'admin',
        role: UserRole.ADMIN,
        platformRole: 'platform_admin',
      },
    );
  }

  async deleteOrganizationCreator(
    organizationId: string,
    userId: string,
    requestingUserId: string,
  ) {
    return this.organizationService.deleteMember(
      organizationId,
      userId,
      {
        userId: requestingUserId,
        role: UserRole.ADMIN,
        platformRole: 'platform_admin',
      },
    );
  }
}
