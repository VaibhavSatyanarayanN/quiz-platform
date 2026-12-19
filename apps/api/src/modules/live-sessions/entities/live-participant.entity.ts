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
import { User } from '../../users/entities/user.entity.js';

@Entity('live_participants')
@Unique(['sessionId', 'participantToken'])
@Index(['sessionId', 'score'])
export class LiveParticipant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'session_id', type: 'uuid' })
  sessionId: string;

  @ManyToOne(() => LiveSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session: LiveSession;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'user_id' })
  user: User | null;

  @Column({ name: 'display_name', type: 'varchar', length: 80 })
  displayName: string;

  @Column({ name: 'participant_token', type: 'varchar', length: 64 })
  participantToken: string;

  @Column({ type: 'integer', default: 0 })
  score: number;

  @Column({ name: 'correct_count', type: 'integer', default: 0 })
  correctCount: number;

  @Column({ name: 'wrong_count', type: 'integer', default: 0 })
  wrongCount: number;

  @Column({ type: 'integer', default: 0 })
  streak: number;

  @Column({ name: 'best_streak', type: 'integer', default: 0 })
  bestStreak: number;

  @Column({ name: 'current_question_index', type: 'integer', default: 0 })
  currentQuestionIndex: number;

  @Column({ name: 'is_connected', default: true })
  isConnected: boolean;

  @CreateDateColumn({ name: 'joined_at', type: 'timestamptz' })
  joinedAt: Date;
}
