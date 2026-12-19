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
import { QuizVersion } from '../../quizzes/entities/quiz-version.entity.js';

@Entity('passages')
@Index(['quizVersionId', 'order'])
export class ReadingPassage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'quiz_version_id', type: 'uuid' })
  quizVersionId: string;

  @ManyToOne(() => QuizVersion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quiz_version_id' })
  quizVersion: QuizVersion;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'integer', default: 1 })
  order: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
