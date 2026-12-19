import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearOfflineAnswerQueue,
  dequeueOfflineAnswer,
  enqueueOfflineAnswer,
  loadOfflineAnswerQueue,
  type StorageLike,
} from '../src/features/attempts/utils/offline-answer-queue.ts';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('Phase 2 — Offline Answer Queue for Flaky Android Networks', async (t) => {
  await t.test('enqueues, loads, overwrites latest selection, and dequeues cleanly', () => {
    const storage = createMemoryStorage();
    const attemptId = 'att-mobile-1';

    enqueueOfflineAnswer(attemptId, 'q1', ['opt-a'], storage);
    enqueueOfflineAnswer(attemptId, 'q2', ['opt-b', 'opt-c'], storage);
    // Overwrite q1 with newer selection
    enqueueOfflineAnswer(attemptId, 'q1', ['opt-d'], storage);

    const loaded = loadOfflineAnswerQueue(attemptId, storage);
    assert.deepEqual(loaded.q1.optionIds, ['opt-d']);
    assert.deepEqual(loaded.q2.optionIds, ['opt-b', 'opt-c']);
    assert.equal(Object.keys(loaded).length, 2);

    dequeueOfflineAnswer(attemptId, 'q1', storage);
    const afterDequeue = loadOfflineAnswerQueue(attemptId, storage);
    assert.equal(afterDequeue.q1, undefined);
    assert.deepEqual(afterDequeue.q2.optionIds, ['opt-b', 'opt-c']);

    dequeueOfflineAnswer(attemptId, 'q2', storage);
    assert.deepEqual(loadOfflineAnswerQueue(attemptId, storage), {});
  });

  await t.test('isolates queues by attemptId and clears completely on submission', () => {
    const storage = createMemoryStorage();
    enqueueOfflineAnswer('att-1', 'q1', ['a'], storage);
    enqueueOfflineAnswer('att-2', 'q1', ['b'], storage);

    clearOfflineAnswerQueue('att-1', storage);
    assert.deepEqual(loadOfflineAnswerQueue('att-1', storage), {});
    assert.deepEqual(loadOfflineAnswerQueue('att-2', storage).q1.optionIds, ['b']);
  });
});
