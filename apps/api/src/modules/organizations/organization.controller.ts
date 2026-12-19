import { Body, Controller, Delete, ForbiddenException, Get, Param, Patch, Post } from '@nestjs/common';
import { OrganizationService } from './organization.service.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { CreateOrgStudentDto } from './dto/create-student.dto.js';
import { BulkImportStudentsDto } from './dto/bulk-import-students.dto.js';
import { CreateOrgTeacherDto } from './dto/create-teacher.dto.js';
import { UpdateMemberDto } from './dto/update-member.dto.js';
import { UpdateOrganizationDto } from './dto/update-organization.dto.js';

@Controller('organizations')
export class OrganizationController {
  constructor(private readonly organizationService: OrganizationService) {}

  @Get(':organizationId/analytics')
  getOrganizationAnalytics(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.organizationService.getOrganizationAnalytics(organizationId, user);
  }

  @Get(':organizationId/students')
  getOrganizationStudents(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.organizationService.getOrganizationStudents(organizationId, user);
  }

  @Get(':organizationId/creators')
  getOrganizationCreators(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.organizationService.getOrganizationCreators(organizationId, user);
  }

  @Post(':organizationId/students')
  createOrgStudent(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateOrgStudentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.organizationService.createOrgStudent(organizationId, dto, user);
  }

  @Post(':organizationId/students/bulk-import')
  bulkImportStudents(
    @Param('organizationId') organizationId: string,
    @Body() dto: BulkImportStudentsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.organizationService.bulkImportStudents(organizationId, dto, user);
  }

  @Post(':organizationId/teachers')
  createOrgTeacher(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateOrgTeacherDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.organizationService.createOrgTeacher(organizationId, dto, user);
  }

  @Patch(':organizationId')
  updateOrganization(
    @Param('organizationId') organizationId: string,
    @Body() dto: UpdateOrganizationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (user.role !== 'admin' && user.platformRole !== 'platform_admin') {
      throw new ForbiddenException('Only administrators can update organizations');
    }
    return this.organizationService.updateOrganization(organizationId, dto);
  }

  @Delete(':organizationId')
  deleteOrganization(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (user.role !== 'admin' && user.platformRole !== 'platform_admin') {
      throw new ForbiddenException('Only administrators can delete organizations');
    }
    return this.organizationService.deleteOrganization(organizationId);
  }

  @Patch(':organizationId/members/:userId')
  updateMember(
    @Param('organizationId') organizationId: string,
    @Param('userId') userId: string,
    @Body() dto: UpdateMemberDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.organizationService.updateMember(organizationId, userId, dto, user);
  }

  @Delete(':organizationId/members/:userId')
  deleteMember(
    @Param('organizationId') organizationId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.organizationService.deleteMember(organizationId, userId, user);
  }
}
