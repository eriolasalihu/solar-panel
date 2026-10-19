import {
  ReportFieldType,
  type FieldReport,
  type FieldValue,
  type FieldZone,
  type NumberNoteValue,
  type ReportField,
  type YesNoNoteValue,
} from '@/interfaces';
import { formatDayLabel } from './formatDate';
import { formatNumber } from './formatNumber';

// "Puna në terren": a report's values in words, for the staff screens.

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const num = (n: number, unit?: string) =>
  `${formatNumber(n, 2)}${unit ? ` ${unit}` : ''}`;

const withNote = (text: string, note?: string | null) =>
  note?.trim() ? `${text} — ${note.trim()}` : text;

/** "Blloku B, rreshtat 10–14" */
export const fieldZoneText = (zone: FieldZone | null | undefined) => {
  if (!zone?.block) return null;
  const { rowsFrom: from, rowsTo: to } = zone;
  if (from == null && to == null) return `Blloku ${zone.block}`;
  if (from != null && to != null && from !== to) {
    return `Blloku ${zone.block}, rreshtat ${from}–${to}`;
  }
  return `Blloku ${zone.block}, rreshti ${from ?? to}`;
};

/**
 * One value of a report as the field's form shows it: "86 (nga 640)",
 * "Po — kufiri lindor", "DC 120 m · AC 40 m", "712, 708 V". Null when
 * the field is empty (or carries only files).
 */
export const fieldValueText = (
  field: ReportField,
  value: FieldValue | undefined,
  total?: number | null,
): string | null => {
  if (value === undefined || value === null || value === '') return null;
  switch (field.type) {
    case ReportFieldType.NUMBER_OF_TOTAL:
      return typeof value === 'number'
        ? `${num(value, field.unit)}${total ? ` (nga ${formatNumber(total)})` : ''}`
        : null;
    case ReportFieldType.NUMBER:
    case ReportFieldType.VALUE:
    case ReportFieldType.NUMBER_PHOTO:
      if (typeof value === 'number') return num(value, field.unit);
      if (isObject(value) && typeof value.value === 'number') {
        const v = value as unknown as NumberNoteValue;
        return withNote(num(v.value, field.unit), v.note);
      }
      return null;
    case ReportFieldType.KWH:
      return typeof value === 'number' ? num(value, 'kWh') : null;
    case ReportFieldType.YES_NO_NOTE: {
      if (typeof value === 'boolean') return value ? 'Po' : 'Jo';
      if (!isObject(value)) return null;
      const v = value as unknown as YesNoNoteValue;
      return withNote(v.value ? 'Po' : 'Jo', v.note);
    }
    case ReportFieldType.NUMBER_NOTE: {
      if (typeof value === 'number') return num(value, field.unit);
      if (!isObject(value)) return null;
      const v = value as unknown as NumberNoteValue;
      return withNote(num(v.value, field.unit), v.note);
    }
    case ReportFieldType.NUMBER_BY_TYPE: {
      if (!isObject(value)) return null;
      const parts = Object.entries(value)
        .filter(([, m]) => typeof m === 'number' && m > 0)
        .map(([type, m]) => `${type} ${num(m, field.unit ?? 'm')}`);
      return parts.length ? parts.join(' · ') : null;
    }
    case ReportFieldType.VALUES_LIST: {
      const list = Array.isArray(value)
        ? value
        : isObject(value) && Array.isArray(value.values)
          ? (value.values as number[])
          : [];
      return list.length
        ? `${list.map((v) => formatNumber(v, 1)).join(', ')}${field.unit ? ` ${field.unit}` : ''}`
        : null;
    }
    case ReportFieldType.DATE:
      return typeof value === 'string' ? formatDayLabel(value) : null;
    case ReportFieldType.ZONE:
      return isObject(value)
        ? fieldZoneText(value as unknown as FieldZone)
        : null;
    case ReportFieldType.TEXT:
      return typeof value === 'string' ? value : null;
    default:
      return null;
  }
};

/** "Bekim Krasniqi · NdërTech" */
export const fieldAuthorText = (report: FieldReport) =>
  [report.submittedBy.fullName, report.submittedBy.contractor?.name]
    .filter(Boolean)
    .join(' · ');

/**
 * Who reopened the report, when its latest step is a reopen (an approved
 * report sent back by staff); null otherwise. "Rroni" when the server
 * didn't say who.
 */
export const fieldReopenedBy = (report: FieldReport): string | null => {
  const last = report.history[report.history.length - 1];
  return last?.action === 'REOPENED'
    ? (last.by?.fullName ?? 'inxhinieri')
    : null;
};
