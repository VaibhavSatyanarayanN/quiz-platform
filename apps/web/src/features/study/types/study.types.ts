export type FlashcardMastery = 'new' | 'learning' | 'mastered';

export interface FlashcardDeckSummary {
  id: string;
  title: string;
  description: string | null;
  topic: string | null;
  language: string;
  isPublished: boolean;
  creatorId: string;
  cardCount: number;
  masteredCount: number;
  createdAt: string;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint: string | null;
  order: number;
  mastery: FlashcardMastery;
  reviewCount: number;
}

export interface FlashcardDeckDetail {
  id: string;
  title: string;
  description: string | null;
  topic: string | null;
  language: string;
  isPublished: boolean;
  creatorId: string;
  createdAt: string;
  cards: FlashcardItem[];
}

export interface CreateFlashcardDeckRequest {
  title: string;
  description?: string;
  topic?: string;
  language?: string;
  isPublished?: boolean;
  generateWithAi?: boolean;
  aiCardCount?: number;
  sourceText?: string;
  cards?: Array<{
    front: string;
    back: string;
    hint?: string;
  }>;
}

export interface ReadingPassage {
  id: string;
  quizVersionId: string;
  title: string;
  content: string;
  order: number;
  createdAt?: string;
}

export interface CreateReadingPassageRequest {
  title: string;
  content: string;
  order?: number;
}

export interface StudentAccommodations {
  timeMultiplier: number;
  ttsReadAloud: boolean;
  fontScale: number;
}
