export interface RichQuestionConfig {
  acceptedAnswers?: string[];
  caseSensitive?: boolean;
  numericTolerance?: number;
  isNumeric?: boolean;
  items?: Array<{ id: string; text: string; correctPosition?: number }>;
  pairs?: Array<{ id: string; left: string; right: string }>;
  leftItems?: Array<{ id: string; left: string }>;
  rightOptions?: string[];
  rubricKeywords?: string[];
  sampleAnswer?: string;
  maxWords?: number;
  imageUrl?: string;
}

export interface AnswerResponsePayload {
  textAnswer?: string;
  orderedItemIds?: string[];
  matchedPairs?: Record<string, string>;
}

export function isChoiceQuestionType(type?: string | null): boolean {
  if (!type) return true;
  return (
    type === 'single_choice' ||
    type === 'multiple_choice' ||
    type === 'true_false'
  );
}

export function isRichAnswerProvided(
  questionType?: string | null,
  payload?: AnswerResponsePayload | null,
): boolean {
  if (!payload || !questionType) return false;
  switch (questionType) {
    case 'fill_in_blank':
    case 'open_ended':
      return typeof payload.textAnswer === 'string' && payload.textAnswer.trim().length > 0;
    case 'ordering':
      return Array.isArray(payload.orderedItemIds) && payload.orderedItemIds.length > 0;
    case 'matching':
      return (
        Boolean(payload.matchedPairs) &&
        typeof payload.matchedPairs === 'object' &&
        Object.values(payload.matchedPairs).some((v) => typeof v === 'string' && v.trim().length > 0)
      );
    default:
      return false;
  }
}

export function formatQuestionTypeLabel(type: string): string {
  switch (type) {
    case 'single_choice':
      return 'Single Choice';
    case 'multiple_choice':
      return 'Multiple Choice';
    case 'true_false':
      return 'True / False';
    case 'fill_in_blank':
      return 'Fill in the Blank';
    case 'ordering':
      return 'Ordering / Sequence';
    case 'matching':
      return 'Match the Following';
    case 'open_ended':
      return 'Short / Open Answer';
    default:
      return type.replace(/_/g, ' ');
  }
}

export function createDefaultRichConfig(type: string): RichQuestionConfig | undefined {
  switch (type) {
    case 'fill_in_blank':
      return {
        acceptedAnswers: [''],
        caseSensitive: false,
      };
    case 'ordering':
      return {
        items: [
          { id: 'item-1', text: '', correctPosition: 1 },
          { id: 'item-2', text: '', correctPosition: 2 },
          { id: 'item-3', text: '', correctPosition: 3 },
        ],
      };
    case 'matching':
      return {
        pairs: [
          { id: 'pair-1', left: '', right: '' },
          { id: 'pair-2', left: '', right: '' },
          { id: 'pair-3', left: '', right: '' },
        ],
      };
    case 'open_ended':
      return {
        rubricKeywords: [],
        sampleAnswer: '',
        maxWords: 150,
      };
    default:
      return undefined;
  }
}

export function countWords(text?: string | null): number {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
