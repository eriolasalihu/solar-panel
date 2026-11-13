import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { ProjectStage } from '@prisma/client';
import { STEP_BY_CODE } from '../../common/phases';
import type { BlueprintJson } from './shared/terreni-blueprint';
import {
  LINKED_PHASE_TITLES,
  PHASE_STAGE_LINKS,
  stageForDonePhases,
  STEP_PHASE_LINKS,
  terreniSourceLabel,
} from './terreni-stage-links';

const BLUEPRINT = join(
  __dirname,
  '../../../../..',
  'docs/terreni-toke/blueprint-toke.json',
);

describe('Terreni stage links', () => {
  it('links only real stage steps', () => {
    for (const steps of Object.values(PHASE_STAGE_LINKS)) {
      for (const step of steps) expect(STEP_BY_CODE.has(step)).toBe(true);
    }
    expect(STEP_PHASE_LINKS['4.2']).toBe('F3');
    expect(STEP_PHASE_LINKS['5.3']).toBe('F12');
  });

  it('names the phase on the step as the blueprint does', () => {
    if (!existsSync(BLUEPRINT)) return; // the API checked out alone
    const json = JSON.parse(readFileSync(BLUEPRINT, 'utf8')) as BlueprintJson;
    for (const [code, t] of Object.entries(LINKED_PHASE_TITLES)) {
      const phase = json.phases.find((p) => p.code === code);
      expect(phase).toBeDefined();
      expect({ nr: phase!.nr, title: phase!.shortTitle }).toEqual(t);
    }
    expect(terreniSourceLabel('4.2')).toBe(
      'Terreni faza 8.3 · Montimi i konstruksionit',
    );
    expect(terreniSourceLabel('2.2')).toBeNull();
  });

  it('asks for the furthest stage of the done phases', () => {
    expect(stageForDonePhases([])).toBeNull();
    expect(stageForDonePhases(['P1'])).toBe(ProjectStage.REQUEST);
    expect(stageForDonePhases(['P1', 'F3'])).toBe(ProjectStage.INSTALLATION);
    expect(stageForDonePhases(['F12'])).toBe(ProjectStage.HANDOVER);
    expect(stageForDonePhases(['F9'])).toBeNull();
  });
});
