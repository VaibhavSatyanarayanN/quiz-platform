import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

import { QuizVersion } from './quiz-version.entity.js';
import { QuestionType } from '../enums/question-type.enum.js';
import type { Option } from './option.entity.js';
import { numericColumnTransformer } from '../../../infrastructure/database/transformers/numeric-column.transformer.js';

@Entity('questions')
@Unique('UQ_question_order', ['quizVersionId', 'order'])
export class Question {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    name: 'quiz_version_id',
    type: 'uuid',
  })
  quizVersionId: string;

  @ManyToOne(() => QuizVersion, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'quiz_version_id',
  })
  quizVersion: QuizVersion;

  @Column({
    type: 'text',
  })
  text: string;

  @Column({
    name: 'question_type',
    type: 'enum',
    enum: QuestionType,
  })
  questionType: QuestionType;

  @Column({
    type: 'integer',
  })
  order: number;

  @Column({
    type: 'numeric',
    precision: 6,
    scale: 2,
    default: 1,
    transformer: numericColumnTransformer,
  })
  marks: number;

  @Column({
    name: 'negative_marks',
    type: 'numeric',
    precision: 5,
    scale: 2,
    default: 0,
    transformer: numericColumnTransformer,
  })
  negativeMarks: number;

  @Column({
    name: 'question_config',
    type: 'jsonb',
    nullable: true,
  })
  questionConfig: Record<string, any> | null;

  @Column({
    name: 'passage_id',
    type: 'uuid',
    nullable: true,
  })
  passageId: string | null;

  @OneToMany('Option', (option: Option) => option.question)
  options: Option[];

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt: Date;
}
