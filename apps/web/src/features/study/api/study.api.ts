import { apiClient } from '@/lib/api/client';
import type {
  CreateFlashcardDeckRequest,
  CreateReadingPassageRequest,
  FlashcardDeckDetail,
  FlashcardDeckSummary,
  FlashcardMastery,
  ReadingPassage,
  StudentAccommodations,
} from '../types/study.types';

export const studyApi = {
  listFlashcardDecks: async (): Promise<FlashcardDeckSummary[]> => {
    const response = await apiClient.get<FlashcardDeckSummary[]>('/study/flashcards');
    return response.data;
  },

  getFlashcardDeck: async (deckId: string): Promise<FlashcardDeckDetail> => {
    const response = await apiClient.get<FlashcardDeckDetail>(`/study/flashcards/${deckId}`);
    return response.data;
  },

  createFlashcardDeck: async (
    data: CreateFlashcardDeckRequest,
  ): Promise<FlashcardDeckDetail> => {
    const response = await apiClient.post<FlashcardDeckDetail>('/study/flashcards', data);
    return response.data;
  },

  reviewFlashcard: async (
    deckId: string,
    cardId: string,
    mastery: FlashcardMastery,
  ): Promise<{ cardId: string; mastery: FlashcardMastery; reviewCount: number }> => {
    const response = await apiClient.post(
      `/study/flashcards/${deckId}/cards/${cardId}/review`,
      { mastery },
    );
    return response.data;
  },

  deleteFlashcardDeck: async (deckId: string): Promise<{ deleted: boolean; id: string }> => {
    const response = await apiClient.delete(`/study/flashcards/${deckId}`);
    return response.data;
  },

  listPassages: async (quizVersionId: string): Promise<ReadingPassage[]> => {
    const response = await apiClient.get<ReadingPassage[]>(
      `/study/quizzes/${quizVersionId}/passages`,
    );
    return response.data;
  },

  createPassage: async (
    quizVersionId: string,
    data: CreateReadingPassageRequest,
  ): Promise<ReadingPassage> => {
    const response = await apiClient.post<ReadingPassage>(
      `/study/quizzes/${quizVersionId}/passages`,
      data,
    );
    return response.data;
  },

  deletePassage: async (passageId: string): Promise<{ deleted: boolean; id: string }> => {
    const response = await apiClient.delete(`/study/passages/${passageId}`);
    return response.data;
  },

  getMyAccommodations: async (): Promise<StudentAccommodations> => {
    const response = await apiClient.get<StudentAccommodations>('/study/accommodations/me');
    return response.data;
  },

  updateStudentAccommodations: async (
    userId: string,
    data: Partial<StudentAccommodations>,
  ): Promise<{ userId: string; accommodations: StudentAccommodations }> => {
    const response = await apiClient.patch(`/study/accommodations/${userId}`, data);
    return response.data;
  },
};
