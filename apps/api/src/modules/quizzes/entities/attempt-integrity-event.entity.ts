import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { QuizAttempt } from './quiz-attempt.entity.js';
import { IntegrityEventType } from '../enums/integrity-event-type.enum.js';

@Entity('attempt_integrity_events')
@Index(['attemptId', 'occurredAt'])
@Index(['attemptId', 'eventType'])
export class AttemptIntegrityEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    name: 'attempt_id',
    type: 'uuid',
  })
  attemptId: string;

  @ManyToOne(() => QuizAttempt, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'attempt_id',
  })
  attempt: QuizAttempt;

  @Column({
    name: 'event_type',
    type: 'enum',
    enum: IntegrityEventType,
  })
  eventType: IntegrityEventType;

  @Column({
    type: 'jsonb',
    nullable: true,
  })
  metadata: Record<string, unknown> | null;

  @Column({
    name: 'occurred_at',
    type: 'timestamptz',
  })
  occurredAt: Date;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt: Date;
}
