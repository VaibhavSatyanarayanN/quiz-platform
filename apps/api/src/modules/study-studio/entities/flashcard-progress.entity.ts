import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { FlashcardDeck } from './flashcard-deck.entity.js';
import { Flashcard } from './flashcard.entity.js';
import { User } from '../../users/entities/user.entity.js';

export type FlashcardMastery = 'learning' | 'mastered';

@Entity('flashcard_progress')
@Unique(['userId', 'cardId'])
export class FlashcardProgress {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'deck_id', type: 'uuid' })
  deckId: string;

  @ManyToOne(() => FlashcardDeck, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'deck_id' })
  deck: FlashcardDeck;

  @Column({ name: 'card_id', type: 'uuid' })
  cardId: string;

  @ManyToOne(() => Flashcard, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'card_id' })
  card: Flashcard;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'varchar', length: 20, default: 'learning' })
  mastery: FlashcardMastery;

  @Column({ name: 'review_count', type: 'integer', default: 0 })
  reviewCount: number;

  @CreateDateColumn({ name: 'last_reviewed_at', type: 'timestamptz' })
  lastReviewedAt: Date;
}
