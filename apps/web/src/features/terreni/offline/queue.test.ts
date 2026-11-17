import { describe, expect, it } from 'vitest';
import type { SubmitReportInput } from '@/features/terreni/shared';
import {
  EMPTY_QUEUE,
  isComplete,
  needsFixCount,
  nextToSend,
  pendingCount,
  queueReducer,
  type QueueState,
} from './queue';

const NOW = '2026-11-09T15:40:00.000Z';

const input = (id: string): SubmitReportInput => ({
  id,
  clientId: `dev:${id}`,
  phaseCode: 'F3',
  reportDate: '2026-11-09',
  lines: [{ stepCode: 'F3.1', qtyDelta: 14, checkDone: false }],
  photos: [{ clientPhotoId: 'p1' }, { clientPhotoId: 'p2' }],
});

const enqueue = (state: QueueState, id: string) =>
  queueReducer(state, {
    type: 'enqueue',
    now: NOW,
    item: {
      id,
      userId: 5,
      scope: { kind: 'my' },
      phaseLabel: '8.3 Montimi i konstruksionit',
      projectTitle: 'Parku Solar Drenas',
      input: input(id),
      photos: [
        { clientPhotoId: 'p1', name: 'a.jpg', size: 10, uploaded: false },
        { clientPhotoId: 'p2', name: 'b.jpg', size: 10, uploaded: false },
      ],
    },
  });

describe('queueReducer', () => {
  it('enqueues a pending report once (idempotent on the client UUID)', () => {
    const once = enqueue(EMPTY_QUEUE, 'r1');
    const twice = enqueue(once, 'r1');
    expect(once.items).toHaveLength(1);
    expect(once.items[0]?.status).toBe('pending');
    expect(once.items[0]?.attempts).toBe(0);
    expect(twice).toBe(once);
    expect(pendingCount(twice)).toBe(1);
  });

  it('walks a report through sending, submitted, photos, done', () => {
    let state = enqueue(EMPTY_QUEUE, 'r1');
    state = queueReducer(state, { type: 'start', id: 'r1', now: NOW });
    expect(state.items[0]?.status).toBe('sending');
    expect(state.items[0]?.attempts).toBe(1);
    expect(nextToSend(state)).toHaveLength(0);

    state = queueReducer(state, { type: 'submitted', id: 'r1', now: NOW });
    expect(state.items[0]?.submitted).toBe(true);
    expect(isComplete(state.items[0]!)).toBe(false);

    state = queueReducer(state, {
      type: 'photoUploaded',
      id: 'r1',
      clientPhotoId: 'p1',
      now: NOW,
    });
    state = queueReducer(state, {
      type: 'photoUploaded',
      id: 'r1',
      clientPhotoId: 'p2',
      now: NOW,
    });
    expect(isComplete(state.items[0]!)).toBe(true);

    state = queueReducer(state, { type: 'done', id: 'r1' });
    expect(state.items).toHaveLength(0);
  });

  it('keeps a report pending after a network error, with its progress', () => {
    let state = enqueue(EMPTY_QUEUE, 'r1');
    state = queueReducer(state, { type: 'start', id: 'r1', now: NOW });
    state = queueReducer(state, { type: 'submitted', id: 'r1', now: NOW });
    state = queueReducer(state, {
      type: 'deferred',
      id: 'r1',
      error: 'Pa internet',
      now: NOW,
    });
    const item = state.items[0]!;
    expect(item.status).toBe('pending');
    expect(item.submitted).toBe(true);
    expect(item.error).toBe('Pa internet');
    expect(nextToSend(state)).toHaveLength(1);
    expect(pendingCount(state)).toBe(1);
  });

  it('parks a refused report as "needs fix" with the server sentence', () => {
    let state = enqueue(EMPTY_QUEUE, 'r1');
    state = queueReducer(state, { type: 'start', id: 'r1', now: NOW });
    state = queueReducer(state, {
      type: 'rejected',
      id: 'r1',
      error: 'Faza 8.2 është e kryer dhe nuk pranon më raporte.',
      now: NOW,
    });
    expect(state.items[0]?.status).toBe('needs_fix');
    expect(needsFixCount(state)).toBe(1);
    expect(pendingCount(state)).toBe(0);
    expect(nextToSend(state)).toHaveLength(0);

    state = queueReducer(state, { type: 'retry', id: 'r1', now: NOW });
    expect(state.items[0]?.status).toBe('pending');
    expect(state.items[0]?.error).toBeNull();
  });

  it('sends the oldest first and removes on request', () => {
    let state = enqueue(enqueue(EMPTY_QUEUE, 'r1'), 'r2');
    expect(nextToSend(state).map((i) => i.id)).toEqual(['r1', 'r2']);
    state = queueReducer(state, { type: 'remove', id: 'r1' });
    expect(state.items.map((i) => i.id)).toEqual(['r2']);
  });

  it('turns an interrupted send back into pending on hydrate', () => {
    let state = enqueue(EMPTY_QUEUE, 'r1');
    state = queueReducer(state, { type: 'start', id: 'r1', now: NOW });
    const restored = queueReducer(EMPTY_QUEUE, {
      type: 'hydrate',
      items: state.items,
    });
    expect(restored.items[0]?.status).toBe('pending');
  });
});
