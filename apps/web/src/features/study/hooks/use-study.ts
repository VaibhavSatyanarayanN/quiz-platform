import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { studyApi } from '../api/study.api';
import type {
  CreateFlashcardDeckRequest,
  CreateReadingPassageRequest,
  FlashcardMastery,
  StudentAccommodations,
} from '../types/study.types';

export const studyKeys = {
  decks: ['study', 'flashcards'] as const,
  deck: (deckId: string) => ['study', 'flashcards', deckId] as const,
  passages: (quizVersionId: string) => ['study', 'passages', quizVersionId] as const,
  myAccommodations: ['study', 'accommodations', 'me'] as const,
};

export function useFlashcardDecks() {
  return useQuery({
    queryKey: studyKeys.decks,
    queryFn: () => studyApi.listFlashcardDecks(),
  });
}

export function useFlashcardDeck(deckId: string) {
  return useQuery({
    queryKey: studyKeys.deck(deckId),
    queryFn: () => studyApi.getFlashcardDeck(deckId),
    enabled: Boolean(deckId),
  });
}

export function useCreateFlashcardDeck() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateFlashcardDeckRequest) => studyApi.createFlashcardDeck(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studyKeys.decks });
    },
  });
}

export function useReviewFlashcard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deckId,
      cardId,
      mastery,
    }: {
      deckId: string;
      cardId: string;
      mastery: FlashcardMastery;
    }) => studyApi.reviewFlashcard(deckId, cardId, mastery),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: studyKeys.deck(variables.deckId) });
      void queryClient.invalidateQueries({ queryKey: studyKeys.decks });
    },
  });
}

export function useDeleteFlashcardDeck() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (deckId: string) => studyApi.deleteFlashcardDeck(deckId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studyKeys.decks });
    },
  });
}

export function useReadingPassages(quizVersionId?: string | null) {
  return useQuery({
    queryKey: studyKeys.passages(quizVersionId ?? ''),
    queryFn: () => studyApi.listPassages(quizVersionId!),
    enabled: Boolean(quizVersionId),
  });
}

export function useCreateReadingPassage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      quizVersionId,
      data,
    }: {
      quizVersionId: string;
      data: CreateReadingPassageRequest;
    }) => studyApi.createPassage(quizVersionId, data),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: studyKeys.passages(variables.quizVersionId),
      });
    },
  });
}

export function useDeleteReadingPassage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      passageId,
    }: {
      passageId: string;
      quizVersionId: string;
    }) => studyApi.deletePassage(passageId),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: studyKeys.passages(variables.quizVersionId),
      });
    },
  });
}

export function useMyAccommodations(enabled = true) {
  return useQuery({
    queryKey: studyKeys.myAccommodations,
    queryFn: () => studyApi.getMyAccommodations(),
    enabled,
    staleTime: 60_000,
  });
}

export function useUpdateStudentAccommodations() {
  return useMutation({
    mutationFn: ({
      userId,
      data,
    }: {
      userId: string;
      data: Partial<StudentAccommodations>;
    }) => studyApi.updateStudentAccommodations(userId, data),
  });
}
