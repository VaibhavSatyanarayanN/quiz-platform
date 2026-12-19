import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from './enums/user-role.enum.js';
import { UserService } from './user.service.js';
import { UpdateUserRoleDto } from './dto/update-user-role.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

@Controller('admin/users')
@Roles(UserRole.ADMIN)
export class AdminUserController {
  constructor(
    private readonly userService: UserService,
  ) { }

  @Get()
  async getUsers(
    @Query('role') role?: UserRole,
    @Query('search') search?: string,
  ) {
    return this.userService.findAll({ role, search });
  }

  @Patch(':userId/role')
  async updateRole(
    @Param('userId') userId: string,
    @Body() dto: UpdateUserRoleDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.userService.updateRole(
      userId,
      dto.role,
      currentUser.userId,
    );
  }

  @Patch(':userId')
  async updateUser(
    @Param('userId') userId: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.userService.updateUser(
      userId,
      dto,
      currentUser.userId,
    );
  }

  @Delete(':userId')
  async deleteUser(
    @Param('userId') userId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.userService.deleteUser(
      userId,
      currentUser.userId,
    );
  }
}
