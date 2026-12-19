export interface OfflineQueuedAnswer {
  questionId: string;
  optionIds: string[];
  queuedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const STORAGE_PREFIX = 'inquizia_offline_answers_v1:';

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function getStorageKey(attemptId: string): string {
  return `${STORAGE_PREFIX}${attemptId}`;
}

export function loadOfflineAnswerQueue(
  attemptId: string,
  storage?: StorageLike | null,
): Record<string, OfflineQueuedAnswer> {
  const store = resolveStorage(storage);
  if (!store || !attemptId) return {};
  try {
    const raw = store.getItem(getStorageKey(attemptId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const normalized: Record<string, OfflineQueuedAnswer> = {};
    for (const [qId, item] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        item &&
        typeof item === 'object' &&
        Array.isArray((item as OfflineQueuedAnswer).optionIds)
      ) {
        normalized[qId] = {
          questionId: qId,
          optionIds: (item as OfflineQueuedAnswer).optionIds.filter(
            (id): id is string => typeof id === 'string',
          ),
          queuedAt:
            typeof (item as OfflineQueuedAnswer).queuedAt === 'string'
              ? (item as OfflineQueuedAnswer).queuedAt
              : new Date().toISOString(),
        };
      }
    }
    return normalized;
  } catch {
    return {};
  }
}

export function enqueueOfflineAnswer(
  attemptId: string,
  questionId: string,
  optionIds: string[],
  storage?: StorageLike | null,
): Record<string, OfflineQueuedAnswer> {
  const store = resolveStorage(storage);
  const current = loadOfflineAnswerQueue(attemptId, store);
  const next: Record<string, OfflineQueuedAnswer> = {
    ...current,
    [questionId]: {
      questionId,
      optionIds: [...optionIds],
      queuedAt: new Date().toISOString(),
    },
  };
  if (store && attemptId) {
    try {
      store.setItem(getStorageKey(attemptId), JSON.stringify(next));
    } catch {
      // Storage quota full — keep in-memory state working
    }
  }
  return next;
}

export function dequeueOfflineAnswer(
  attemptId: string,
  questionId: string,
  storage?: StorageLike | null,
): Record<string, OfflineQueuedAnswer> {
  const store = resolveStorage(storage);
  const current = loadOfflineAnswerQueue(attemptId, store);
  if (!(questionId in current)) return current;

  const next = { ...current };
  delete next[questionId];

  if (store && attemptId) {
    try {
      if (Object.keys(next).length === 0) {
        store.removeItem(getStorageKey(attemptId));
      } else {
        store.setItem(getStorageKey(attemptId), JSON.stringify(next));
      }
    } catch {
      // Ignore storage write errors
    }
  }
  return next;
}

export function clearOfflineAnswerQueue(
  attemptId: string,
  storage?: StorageLike | null,
): void {
  const store = resolveStorage(storage);
  if (!store || !attemptId) return;
  try {
    store.removeItem(getStorageKey(attemptId));
  } catch {
    // Ignore storage removal errors
  }
}
