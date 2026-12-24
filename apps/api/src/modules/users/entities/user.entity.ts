import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserRole } from '../enums/user-role.enum.js';
import { PlatformRole } from '../enums/platform-role.enum.js';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column({ unique: true })
  username: string;

  @Column({ name: 'password_hash' })
  passwordHash: string;

  @Index('IDX_users_phone')
  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string | null;

  @Column({ name: 'parent_phone', type: 'varchar', length: 20, nullable: true })
  parentPhone: string | null;

  @Column({ type: 'jsonb', nullable: true })
  accommodations: {
    timeMultiplier?: 1 | 1.5 | 2 | 'untimed';
    ttsReadAloud?: boolean;
    fontScale?: 1 | 1.15 | 1.3;
  } | null;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.USER })
  role: UserRole;

  @Column({ name: 'platform_role', type: 'enum', enum: PlatformRole, default: PlatformRole.USER })
  platformRole: PlatformRole;

  @Column({ name: 'must_change_password', default: false })
  mustChangePassword: boolean;

  @Index('IDX_users_password_reset_token_hash')
  @Column({ name: 'password_reset_token_hash', type: 'varchar', length: 128, nullable: true })
  passwordResetTokenHash: string | null;

  @Column({ name: 'password_reset_expires_at', type: 'timestamptz', nullable: true })
  passwordResetExpiresAt: Date | null;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
