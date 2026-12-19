import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import * as argon2 from 'argon2';
import { User } from './entities/user.entity.js';
import { UserRole } from './enums/user-role.enum.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource?: DataSource,
  ) { }

  findByEmail(email: string) {
    return this.userRepository.findOne({
      where: { email },
    });
  }

  findByUsername(username: string) {
    return this.userRepository.findOne({
      where: { username },
    });
  }

  findById(id: string) {
    return this.userRepository.findOne({
      where: { id },
    });
  }

  async findAll(options?: { role?: UserRole; search?: string }) {
    const qb = this.userRepository.createQueryBuilder('user');

    if (options?.role) {
      qb.andWhere('user.role = :role', { role: options.role });
    }

    if (options?.search && options.search.trim()) {
      const term = `%${options.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(user.username) LIKE :term OR LOWER(user.email) LIKE :term)',
        { term },
      );
    }

    qb.orderBy('user.createdAt', 'DESC');
    const users = await qb.getMany();

    return users.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
      role: u.role,
      platformRole: u.platformRole,
      isActive: u.isActive,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    }));
  }

  async updateRole(
    userId: string,
    role: UserRole,
    requestingUserId: string,
  ) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (
      user.role === UserRole.ADMIN &&
      user.id !== requestingUserId
    ) {
      throw new ForbiddenException(
        'Cannot modify another administrator',
      );
    }

    user.role = role;

    return this.userRepository.save(user);
  }

  async updateUser(
    userId: string,
    dto: UpdateUserDto,
    requestingUserId?: string,
  ) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (
      user.role === UserRole.ADMIN &&
      requestingUserId &&
      user.id !== requestingUserId
    ) {
      throw new ForbiddenException('Cannot modify another administrator');
    }

    if (dto.username !== undefined && dto.username.trim()) {
      const newUsername = dto.username.trim();
      const existing = await this.findByUsername(newUsername);
      if (existing && existing.id !== userId) {
        throw new ConflictException('Username already taken by another user');
      }
      user.username = newUsername;
    }

    if (dto.email !== undefined && dto.email.trim()) {
      const newEmail = dto.email.trim().toLowerCase();
      const existing = await this.findByEmail(newEmail);
      if (existing && existing.id !== userId) {
        throw new ConflictException('Email already in use by another user');
      }
      user.email = newEmail;
    }

    if (dto.password !== undefined && dto.password.trim()) {
      user.passwordHash = await argon2.hash(dto.password.trim(), {
        type: argon2.argon2id,
      });
    }

    if (dto.role !== undefined) {
      user.role = dto.role;
    }

    if (dto.isActive !== undefined) {
      user.isActive = dto.isActive;
    }

    const saved = await this.userRepository.save(user);

    return {
      id: saved.id,
      username: saved.username,
      email: saved.email,
      role: saved.role,
      platformRole: saved.platformRole,
      isActive: saved.isActive,
      updatedAt: saved.updatedAt,
    };
  }

  async deleteUser(userId: string, requestingUserId?: string) {
    if (requestingUserId && userId === requestingUserId) {
      throw new ForbiddenException('Cannot delete your own account');
    }

    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (this.dataSource) {
      await this.dataSource.transaction(async (manager) => {
        // Clean up user memberships in classrooms and organizations
        await manager.query(`DELETE FROM "classroom_students" WHERE "student_id" = $1`, [userId]).catch(() => {});
        await manager.query(`DELETE FROM "classroom_teachers" WHERE "teacher_id" = $1`, [userId]).catch(() => {});
        await manager.query(`DELETE FROM "quiz_assignments" WHERE "user_id" = $1`, [userId]).catch(() => {});
        await manager.query(`DELETE FROM "organization_members" WHERE "user_id" = $1`, [userId]).catch(() => {});
        await manager.delete(User, { id: userId });
      });
    } else {
      await this.userRepository.delete({ id: userId });
    }

    return { success: true, message: `User ${user.username} deleted successfully.` };
  }

  create(data: Partial<User>) {
    const user = this.userRepository.create(data);

    return this.userRepository.save(user);
  }

  save(user: User) {
    return this.userRepository.save(user);
  }
}
