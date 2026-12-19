import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { LiveSession } from './live-session.entity.js';
import { LiveParticipant } from './live-participant.entity.js';
import { Question } from '../../quizzes/entities/question.entity.js';

@Entity('live_responses')
@Unique(['sessionId', 'participantId', 'questionId'])
@Index(['sessionId', 'questionId'])
export class LiveResponse {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'session_id', type: 'uuid' })
  sessionId: string;

  @ManyToOne(() => LiveSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session: LiveSession;

  @Column({ name: 'participant_id', type: 'uuid' })
  participantId: string;

  @ManyToOne(() => LiveParticipant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'participant_id' })
  participant: LiveParticipant;

  @Column({ name: 'question_id', type: 'uuid' })
  questionId: string;

  @ManyToOne(() => Question, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'question_id' })
  question: Question;

  @Column({ name: 'selected_option_ids', type: 'jsonb', default: () => "'[]'::jsonb" })
  selectedOptionIds: string[];

  @Column({ name: 'is_correct', default: false })
  isCorrect: boolean;

  @Column({ name: 'points_awarded', type: 'integer', default: 0 })
  pointsAwarded: number;

  @Column({ name: 'response_time_ms', type: 'integer', default: 0 })
  responseTimeMs: number;

  @CreateDateColumn({ name: 'answered_at', type: 'timestamptz' })
  answeredAt: Date;
}
