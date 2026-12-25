import { describe, expect, it } from 'vitest';
import { ProjectStage } from '@/interfaces';
import {
  activeNav,
  initialView,
  ownerViewReducer as reduce,
  type OwnerViewState,
} from './ownerView';

const card: OwnerViewState = { shell: 'card', section: null, phase: null };

describe('initialView', () => {
  it('opens the compact card by default', () => {
    expect(initialView(null)).toEqual(card);
    expect(initialView('')).toEqual(card);
    expect(initialView('kartela')).toEqual(card);
  });

  it('opens a section a link names', () => {
    expect(initialView('permbledhja')).toEqual({
      shell: 'overview',
      section: null,
      phase: null,
    });
    expect(initialView('Problemet').section).toBe('issues');
    expect(initialView('parate').section).toBe('money');
  });

  it('sends a stale link (the removed permit section) to the summary', () => {
    expect(initialView('leja')).toEqual({
      shell: 'overview',
      section: null,
      phase: null,
    });
    expect(initialView('leja-kycja').section).toBeNull();
  });
});

describe('the bottom strip', () => {
  it('highlights Përmbledhja at first, and it stays clickable', () => {
    expect(activeNav(card)).toBe('summary');
    const s = reduce(card, { type: 'summary' });
    expect(s.shell).toBe('overview');
    expect(activeNav(s)).toBe('summary');
  });

  it('opens a section inside the current shell and keeps the chosen phase', () => {
    const inspecting = reduce(card, {
      type: 'phase',
      stage: ProjectStage.MATERIAL,
    });
    const docs = reduce(inspecting, { type: 'section', section: 'documents' });
    expect(docs).toEqual({
      shell: 'card',
      section: 'documents',
      phase: ProjectStage.MATERIAL,
    });
    expect(activeNav(docs)).toBe('documents');
    // Another section, then closing it: still on the same phase.
    const money = reduce(docs, { type: 'section', section: 'money' });
    expect(money.phase).toBe(ProjectStage.MATERIAL);
    expect(reduce(money, { type: 'closeSection' })).toEqual(inspecting);

    const overview = reduce(card, { type: 'summary' });
    const inOverview = reduce(overview, { type: 'section', section: 'money' });
    expect(inOverview.shell).toBe('overview');
    expect(activeNav(inOverview)).toBe('money');
  });

  it('closes back to the shell it was opened from', () => {
    const fromCard = reduce(
      reduce(card, { type: 'section', section: 'issues' }),
      { type: 'closeSection' },
    );
    expect(fromCard).toEqual(card);
    const overview = reduce(card, { type: 'summary' });
    const back = reduce(
      reduce(overview, { type: 'section', section: 'issues' }),
      { type: 'closeSection' },
    );
    expect(back).toEqual(overview);
  });

  it('Përmbledhja closes an open section', () => {
    const overview = reduce(card, { type: 'summary' });
    const docs = reduce(overview, { type: 'section', section: 'documents' });
    expect(reduce(docs, { type: 'summary' })).toEqual(overview);
  });

  it('highlights a phase tab when it is open, Hapat on a phase', () => {
    const overview = reduce(card, { type: 'summary' });
    expect(
      activeNav(reduce(overview, { type: 'section', section: 'transport' })),
    ).toBe('transport');
    const phase = reduce(card, { type: 'phase', stage: ProjectStage.HANDOVER });
    expect(activeNav(phase)).toBe('steps');
    const field = reduce(phase, { type: 'section', section: 'field' });
    expect(activeNav(field)).toBe('field');
    expect(field.phase).toBe(ProjectStage.HANDOVER);
  });

  it('Kartela returns to the compact card', () => {
    const overview = reduce(card, { type: 'summary' });
    expect(reduce(overview, { type: 'card' })).toEqual(card);
  });
});

describe('phases', () => {
  it('opens any phase for inspection and closes back to the card', () => {
    const s = reduce(card, { type: 'phase', stage: ProjectStage.HANDOVER });
    expect(s).toEqual({
      shell: 'card',
      section: null,
      phase: ProjectStage.HANDOVER,
    });
    const other = reduce(s, { type: 'phase', stage: ProjectStage.REQUEST });
    expect(other.phase).toBe(ProjectStage.REQUEST);
    expect(reduce(other, { type: 'closePhase' })).toEqual(card);
  });
});

describe('a change of project', () => {
  it('starts from a clean state (the page is keyed by the id)', () => {
    // A new key mounts the page again: the state comes from initialView.
    const busy = reduce(reduce(card, { type: 'summary' }), {
      type: 'section',
      section: 'money',
    });
    expect(busy).not.toEqual(card);
    expect(initialView(null)).toEqual(card);
  });
});
