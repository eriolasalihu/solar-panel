import { useMemo, useState } from 'react';
import type {
  GuardEffect,
  GuardScope,
  LimitCell,
  LimitRow,
  OfertatSettings,
  RuleChange,
} from '../api/ofertat';
import { decText } from './uiText';

// The unsaved state of a limits tab: the cells being edited, the settings
// being edited, what differs from the server, and the request to save it.

export interface CellDraft {
  min: string;
  max: string;
  effect: GuardEffect | null;
  active: boolean;
}

const cellKey = (key: string, scope: GuardScope) => `${key}|${scope}`;

const fromCell = (c: LimitCell | null): CellDraft => ({
  min: decText(c?.min),
  max: decText(c?.max),
  effect: c?.effect ?? null,
  active: c?.active ?? true,
});

/** The cells of a row: KULM and TOKE, or ALL. */
export const scopesOf = (row: LimitRow): GuardScope[] =>
  row.perType ? ['KULM', 'TOKE'] : ['ALL'];

const cellOf = (row: LimitRow, scope: GuardScope) =>
  scope === 'KULM' ? row.kulm : scope === 'TOKE' ? row.toke : row.all;

const UNIT_TEXT: Record<string, string> = {
  '%': '%',
  'EUR/Wp': '€',
  ditë: 'ditë',
  '°C': '°C',
  '×': '×',
};
export const unitText = (unit: string) => UNIT_TEXT[unit] ?? unit;

const show = (v: string, unit: string) =>
  v.trim() === ''
    ? 'pa kufi'
    : `${v.trim()}${unit === '%' ? '%' : unit ? ` ${unitText(unit)}` : ''}`;

const sameNum = (a: string, b: string) => {
  const x = a.trim().replace(',', '.');
  const y = b.trim().replace(',', '.');
  if (x === '' || y === '') return x === y;
  return Number(x) === Number(y);
};

export function useLimitDraft(
  rows: LimitRow[],
  settings: OfertatSettings,
  effectLabels: Record<GuardEffect, string>,
) {
  const initial = useMemo(() => {
    const m: Record<string, CellDraft> = {};
    for (const r of rows) {
      for (const s of scopesOf(r)) {
        m[cellKey(r.key, s)] = fromCell(cellOf(r, s));
      }
    }
    return m;
  }, [rows]);
  const [cells, setCells] = useState<Record<string, CellDraft>>({});
  const [set, setSet] = useState<Partial<OfertatSettings>>({});

  const cell = (key: string, scope: GuardScope): CellDraft =>
    cells[cellKey(key, scope)] ??
    initial[cellKey(key, scope)] ??
    fromCell(null);

  const update = (key: string, scope: GuardScope, patch: Partial<CellDraft>) =>
    setCells((prev) => ({
      ...prev,
      [cellKey(key, scope)]: { ...cell(key, scope), ...patch },
    }));

  /** Effect and on/off apply to the whole row (both project types). */
  const updateRow = (
    row: LimitRow,
    patch: Pick<Partial<CellDraft>, 'effect' | 'active'>,
  ) =>
    setCells((prev) => {
      const next = { ...prev };
      for (const s of scopesOf(row)) {
        next[cellKey(row.key, s)] = { ...cell(row.key, s), ...patch };
      }
      return next;
    });

  const setting = <K extends keyof OfertatSettings>(k: K): OfertatSettings[K] =>
    set[k] ?? settings[k];
  const updateSetting = <K extends keyof OfertatSettings>(
    k: K,
    v: OfertatSettings[K],
  ) => setSet((prev) => ({ ...prev, [k]: v }));

  const { rules, lines } = useMemo(() => {
    const out: RuleChange[] = [];
    const text: string[] = [];
    for (const r of rows) {
      for (const s of scopesOf(r)) {
        const k = cellKey(r.key, s);
        const d = cells[k];
        const o = initial[k];
        if (!d || !o) continue;
        const change: RuleChange = { key: r.key, scope: s };
        const parts: string[] = [];
        const where =
          s === 'KULM' ? ' për kulm' : s === 'TOKE' ? ' për tokë' : '';
        if (!sameNum(d.min, o.min)) {
          change.min = d.min.trim() === '' ? null : d.min.trim();
          parts.push(
            `${r.fields === 'range' ? 'nga ' : ''}${show(o.min, r.unit)} → ${show(d.min, r.unit)}`,
          );
        }
        if (!sameNum(d.max, o.max)) {
          change.max = d.max.trim() === '' ? null : d.max.trim();
          parts.push(
            `${r.fields === 'range' ? 'deri ' : ''}${show(o.max, r.unit)} → ${show(d.max, r.unit)}`,
          );
        }
        if (d.effect !== o.effect) {
          change.effect = d.effect;
          if (d.effect) parts.push(`pasoja: ${effectLabels[d.effect]}`);
        }
        if (d.active !== o.active) {
          change.active = d.active;
          parts.push(d.active ? 'ndizet' : 'fiket');
        }
        if (parts.length) {
          out.push(change);
          text.push(`${r.label}${where}: ${parts.join(', ')}`);
        }
      }
    }
    for (const [k, v] of Object.entries(set)) {
      const name = k as keyof OfertatSettings;
      if (JSON.stringify(v) !== JSON.stringify(settings[name])) {
        text.push(SETTING_TEXT[name]?.(settings[name], v) ?? name);
      }
    }
    return { rules: out, lines: text };
  }, [cells, initial, rows, set, settings, effectLabels]);

  const changedSettings = Object.fromEntries(
    Object.entries(set).filter(
      ([k, v]) =>
        JSON.stringify(v) !==
        JSON.stringify(settings[k as keyof OfertatSettings]),
    ),
  ) as Partial<OfertatSettings>;

  return {
    cell,
    update,
    updateRow,
    setting,
    updateSetting,
    rules,
    settings: changedSettings,
    lines,
    dirty: lines.length > 0,
    reset: () => {
      setCells({});
      setSet({});
    },
  };
}

const eur = (cents: unknown) =>
  `€${(Number(cents) / 100).toLocaleString('en-US')}`;
const SETTING_TEXT: Partial<
  Record<keyof OfertatSettings, (was: unknown, now: unknown) => string>
> = {
  level1AboveCents: (a, b) => `Vlera pa pronar, deri: ${eur(a)} → ${eur(b)}`,
  level2AboveCents: (a, b) => `Të dy pronarët, mbi: ${eur(a)} → ${eur(b)}`,
  answerWorkingDays: (a, b) =>
    `Afati i përgjigjes: ${String(a)} → ${String(b)} ditë pune`,
  standardMarginBp: (a, b) =>
    `Marzha standarde: ${Number(a) / 100}% → ${Number(b) / 100}%`,
  estimateEffect: (_a, b) =>
    `Kosto e vlerësuar në ofertë: ${b === 'warn' ? 'Vetëm vërejtje' : 'Pa vërejtje'}`,
  requiredDocuments: () => 'Dokumentet para ofertës së prerë',
};
