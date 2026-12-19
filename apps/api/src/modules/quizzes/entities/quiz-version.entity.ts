import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

import { Quiz } from './quiz.entity.js';
import { QuizVersionStatus } from '../enums/quiz-version-status.enum.js';
import { numericColumnTransformer } from '../../../infrastructure/database/transformers/numeric-column.transformer.js';

@Index(
  'UQ_one_draft_version_per_quiz',
  ['quizId'],
  {
    unique: true,
    where: `"status" = 'draft'`,
  },
)
@Entity('quiz_versions')
@Unique('UQ_quiz_version_number', ['quizId', 'version'])
export class QuizVersion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    name: 'quiz_id',
    type: 'uuid',
  })
  quizId: string;

  @ManyToOne(() => Quiz, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'quiz_id',
  })
  quiz: Quiz;

  @Column({
    type: 'integer',
  })
  version: number;

  @Column({
    type: 'enum',
    enum: QuizVersionStatus,
    default: QuizVersionStatus.DRAFT,
  })
  status: QuizVersionStatus;

  @Column({
    name: 'published_at',
    type: 'timestamptz',
    nullable: true,
  })
  publishedAt: Date | null;

  @Column({
    name: 'time_limit_seconds',
    type: 'integer',
    nullable: true,
  })
  timeLimitSeconds: number | null;

  @Column({
    name: 'default_negative_marks',
    type: 'numeric',
    precision: 5,
    scale: 2,
    default: 0,
    transformer: numericColumnTransformer,
  })
  defaultNegativeMarks: number;

  @Column({
    name: 'shuffle_questions',
    type: 'boolean',
    default: false,
  })
  shuffleQuestions: boolean;

  @Column({
    name: 'shuffle_options',
    type: 'boolean',
    default: false,
  })
  shuffleOptions: boolean;

  @Column({
    name: 'strict_proctoring_enabled',
    type: 'boolean',
    default: false,
  })
  strictProctoringEnabled: boolean;

  @Column({
    name: 'max_tab_switches',
    type: 'integer',
    nullable: true,
  })
  maxTabSwitches: number | null;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt: Date;
}
