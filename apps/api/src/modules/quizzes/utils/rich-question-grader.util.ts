import { QuestionType } from '../enums/question-type.enum.js';
import type { AnswerResponsePayload } from '../entities/answer.entity.js';

export interface RichQuestionConfig {
  acceptedAnswers?: string[];
  caseSensitive?: boolean;
  numericTolerance?: number;
  items?: Array<{ id: string; text: string; correctPosition?: number }>;
  pairs?: Array<{ id: string; left: string; right: string }>;
  rubricKeywords?: string[];
  sampleAnswer?: string;
  maxWords?: number;
  imageUrl?: string;
  programmingLanguage?: string;
  starterCode?: string;
  expectedOutput?: string;
  sampleSolution?: string;
}

export function isChoiceQuestionType(type?: QuestionType | string | null): boolean {
  if (!type) return true;
  return (
    type === QuestionType.SINGLE_CHOICE ||
    type === QuestionType.MULTIPLE_CHOICE ||
    type === QuestionType.TRUE_FALSE ||
    type === QuestionType.CODE_SNIPPET
  );
}

export function isRichResponseProvided(
  questionType: QuestionType | string,
  payload?: AnswerResponsePayload | null,
): boolean {
  if (!payload) return false;
  switch (questionType) {
    case QuestionType.FILL_IN_BLANK:
    case QuestionType.OPEN_ENDED:
    case QuestionType.CODING:
      return typeof payload.textAnswer === 'string' && payload.textAnswer.trim().length > 0;
    case QuestionType.ORDERING:
      return Array.isArray(payload.orderedItemIds) && payload.orderedItemIds.length > 0;
    case QuestionType.MATCHING:
      return (
        Boolean(payload.matchedPairs) &&
        typeof payload.matchedPairs === 'object' &&
        Object.keys(payload.matchedPairs).length > 0
      );
    default:
      return false;
  }
}

export function gradeRichQuestionResponse(params: {
  questionType: QuestionType | string;
  config?: RichQuestionConfig | null;
  responsePayload?: AnswerResponsePayload | null;
}): { isAnswered: boolean; isCorrect: boolean } {
  const { questionType, config, responsePayload } = params;
  const isAnswered = isRichResponseProvided(questionType, responsePayload);
  if (!isAnswered || !responsePayload) {
    return { isAnswered: false, isCorrect: false };
  }

  switch (questionType) {
    case QuestionType.FILL_IN_BLANK: {
      const rawAnswer = (responsePayload.textAnswer ?? '').trim();
      const accepted = Array.isArray(config?.acceptedAnswers)
        ? config!.acceptedAnswers.map((a) => String(a).trim()).filter(Boolean)
        : [];
      if (accepted.length === 0) {
        return { isAnswered: true, isCorrect: false };
      }

      const caseSensitive = Boolean(config?.caseSensitive);
      const tolerance =
        typeof config?.numericTolerance === 'number' && config.numericTolerance >= 0
          ? config.numericTolerance
          : null;

      const numericActual = Number(rawAnswer);
      const isNumericActual = rawAnswer !== '' && Number.isFinite(numericActual);

      for (const expected of accepted) {
        if (caseSensitive) {
          if (rawAnswer === expected) return { isAnswered: true, isCorrect: true };
        } else {
          if (rawAnswer.toLowerCase() === expected.toLowerCase()) {
            return { isAnswered: true, isCorrect: true };
          }
        }

        if (tolerance !== null && isNumericActual) {
          const numericExpected = Number(expected);
          if (
            expected !== '' &&
            Number.isFinite(numericExpected) &&
            Math.abs(numericActual - numericExpected) <= tolerance
          ) {
            return { isAnswered: true, isCorrect: true };
          }
        }
      }
      return { isAnswered: true, isCorrect: false };
    }

    case QuestionType.ORDERING: {
      const submitted = Array.isArray(responsePayload.orderedItemIds)
        ? responsePayload.orderedItemIds
        : [];
      const items = Array.isArray(config?.items) ? config!.items : [];
      if (items.length === 0 || submitted.length !== items.length) {
        return { isAnswered: true, isCorrect: false };
      }
      const expectedOrder = [...items]
        .sort((a, b) => (a.correctPosition ?? 0) - (b.correctPosition ?? 0))
        .map((item) => item.id);
      const exactMatch = expectedOrder.every((id, idx) => submitted[idx] === id);
      return { isAnswered: true, isCorrect: exactMatch };
    }

    case QuestionType.MATCHING: {
      const submitted = responsePayload.matchedPairs ?? {};
      const pairs = Array.isArray(config?.pairs) ? config!.pairs : [];
      if (pairs.length === 0) {
        return { isAnswered: true, isCorrect: false };
      }
      const allMatched = pairs.every(
        (pair) =>
          typeof submitted[pair.id] === 'string' &&
          submitted[pair.id].trim().toLowerCase() === pair.right.trim().toLowerCase(),
      );
      return { isAnswered: true, isCorrect: allMatched };
    }

    case QuestionType.OPEN_ENDED: {
      const text = (responsePayload.textAnswer ?? '').trim().toLowerCase();
      const keywords = Array.isArray(config?.rubricKeywords)
        ? config!.rubricKeywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean)
        : [];
      if (keywords.length === 0) {
        // When no rubric keywords are defined, accept substantive responses (>= 10 chars)
        return { isAnswered: true, isCorrect: text.length >= 10 };
      }
      const matched = keywords.filter((kw) => text.includes(kw)).length;
      return { isAnswered: true, isCorrect: matched / keywords.length >= 0.6 };
    }

    case QuestionType.CODING: {
      const rawCode = (responsePayload.textAnswer ?? '').trim();
      const normalizedCode = rawCode.replace(/\s+/g, ' ').toLowerCase();
      const normalizedStarter = (config?.starterCode ?? '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();

      // Submitting untouched starter template code never scores full marks
      if (normalizedStarter && normalizedCode === normalizedStarter) {
        return { isAnswered: true, isCorrect: false };
      }

      const normalizedSolution = (config?.sampleSolution ?? config?.sampleAnswer ?? '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
      if (normalizedSolution && normalizedCode === normalizedSolution) {
        return { isAnswered: true, isCorrect: true };
      }

      const keywords = Array.isArray(config?.rubricKeywords)
        ? config!.rubricKeywords
            .map((k) => String(k).trim().replace(/\s+/g, ' ').toLowerCase())
            .filter(Boolean)
        : [];
      if (keywords.length > 0) {
        const matched = keywords.filter((kw) => normalizedCode.includes(kw)).length;
        return { isAnswered: true, isCorrect: matched / keywords.length >= 0.6 };
      }

      // Fallback when no rubric keywords are configured: require substantive non-starter code
      const nonWhitespaceLength = rawCode.replace(/\s+/g, '').length;
      return { isAnswered: true, isCorrect: nonWhitespaceLength >= 15 };
    }

    default:
      return { isAnswered: false, isCorrect: false };
  }
}

function deterministicShuffleStrings(items: string[], seedStr: string): string[] {
  let seed = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    seed ^= seedStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Strips all answer-key secrets (acceptedAnswers, correctPosition, right-pair mappings, sampleAnswer)
 * before sending questionConfig to an active exam learner.
 */
export function sanitizeQuestionConfigForLearner(
  questionType: QuestionType | string,
  config: RichQuestionConfig | null | undefined,
  seed: string,
): Record<string, unknown> | null {
  if (!config) return null;

  const base: Record<string, unknown> = {};
  if (config.imageUrl) {
    base.imageUrl = config.imageUrl;
  }

  switch (questionType) {
    case QuestionType.FILL_IN_BLANK:
      return {
        ...base,
        caseSensitive: Boolean(config.caseSensitive),
        isNumeric: typeof config.numericTolerance === 'number',
      };

    case QuestionType.ORDERING: {
      const items = Array.isArray(config.items) ? config.items : [];
      const shuffledIds = deterministicShuffleStrings(
        items.map((i) => i.id),
        seed,
      );
      const byId = new Map(items.map((i) => [i.id, i]));
      return {
        ...base,
        items: shuffledIds.map((id) => ({
          id,
          text: byId.get(id)?.text ?? '',
        })),
      };
    }

    case QuestionType.MATCHING: {
      const pairs = Array.isArray(config.pairs) ? config.pairs : [];
      const rightOptions = deterministicShuffleStrings(
        pairs.map((p) => p.right),
        `${seed}:right`,
      );
      return {
        ...base,
        leftItems: pairs.map((p) => ({ id: p.id, left: p.left })),
        rightOptions,
      };
    }

    case QuestionType.OPEN_ENDED:
      return {
        ...base,
        maxWords: config.maxWords ?? 250,
      };

    case QuestionType.CODING:
      return {
        ...base,
        programmingLanguage: config.programmingLanguage || 'python',
        ...(config.starterCode ? { starterCode: config.starterCode } : {}),
        ...(config.expectedOutput ? { expectedOutput: config.expectedOutput } : {}),
      };

    default:
      return Object.keys(base).length > 0 ? base : null;
  }
}
