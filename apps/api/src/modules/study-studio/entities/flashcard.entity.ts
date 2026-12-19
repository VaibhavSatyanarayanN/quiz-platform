import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { FlashcardDeck } from './flashcard-deck.entity.js';

@Entity('flashcards')
@Index(['deckId', 'order'])
export class Flashcard {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'deck_id', type: 'uuid' })
  deckId: string;

  @ManyToOne('FlashcardDeck', (deck: FlashcardDeck) => deck.cards, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'deck_id' })
  deck: FlashcardDeck;

  @Column({ type: 'text' })
  front: string;

  @Column({ type: 'text' })
  back: string;

  @Column({ type: 'text', nullable: true })
  hint: string | null;

  @Column({ type: 'integer', default: 1 })
  order: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
