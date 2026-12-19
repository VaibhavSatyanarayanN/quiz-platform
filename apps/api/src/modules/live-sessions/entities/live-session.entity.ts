import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Quiz } from '../../quizzes/entities/quiz.entity.js';
import { QuizVersion } from '../../quizzes/entities/quiz-version.entity.js';
import { User } from '../../users/entities/user.entity.js';

export type LiveSessionMode = 'teacher_paced' | 'classic_live';
export type LiveSessionStatus = 'lobby' | 'active' | 'finished';

export interface LiveSessionSettings {
  questionTimeSeconds?: number;
  speedBonusEnabled?: boolean;
  showLeaderboard?: boolean;
}

@Entity('live_sessions')
@Index(['hostUserId', 'createdAt'])
export class LiveSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'pin_code', type: 'varchar', length: 6 })
  pinCode: string;

  @Column({ name: 'quiz_id', type: 'uuid' })
  quizId: string;

  @ManyToOne(() => Quiz, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quiz_id' })
  quiz: Quiz;

  @Column({ name: 'quiz_version_id', type: 'uuid' })
  quizVersionId: string;

  @ManyToOne(() => QuizVersion, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'quiz_version_id' })
  quizVersion: QuizVersion;

  @Column({ name: 'organization_id', type: 'uuid', nullable: true })
  organizationId: string | null;

  @Column({ name: 'host_user_id', type: 'uuid' })
  hostUserId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'host_user_id' })
  host: User;

  @Column({ type: 'varchar', length: 24, default: 'teacher_paced' })
  mode: LiveSessionMode;

  @Column({ type: 'varchar', length: 20, default: 'lobby' })
  status: LiveSessionStatus;

  @Column({ name: 'current_question_index', type: 'integer', default: -1 })
  currentQuestionIndex: number;

  @Column({ name: 'question_started_at', type: 'timestamptz', nullable: true })
  questionStartedAt: Date | null;

  @Column({ name: 'question_revealed', default: false })
  questionRevealed: boolean;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  settings: LiveSessionSettings;

  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt: Date | null;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
