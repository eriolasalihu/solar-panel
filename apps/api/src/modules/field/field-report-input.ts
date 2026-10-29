import { BadRequestException } from '@nestjs/common';
import { DAY } from '../stock/stock.utils';
import { FieldPhaseTemplate, ReportField } from './field-process';
import { LayoutBlock } from './field-progress';
import { NeedLine } from './field-report-view';

// Checks the JSON parts of the daily report (multipart text) against the
// phase's template. Pure: no database. Everything that isn't right answers
// 400 with an Albanian message naming the field.

export interface Zone {
  block: string;
  rowsFrom: number | null;
  rowsTo: number | null;
}

export interface PhotoMeta {
  takenAt: Date | null;
  lat: number | null;
  lng: number | null;
  fieldKey: string | null;
}

const bad = (message: string) => new BadRequestException(message);

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** JSON text (multipart) or an already-parsed value; undefined/"" = not sent. */
export function parseJson(name: string, text: string | undefined): unknown {
  if (text === undefined || text.trim() === '') return undefined;
  try {
    return JSON.parse(text);
  } catch {
    throw bad(`«${name}» nuk është JSON i vlefshëm`);
  }
}

const toNumber = (v: unknown): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)))
    return Number(v);
  return null;
};

const toBoolean = (v: unknown): boolean | null => {
  if (typeof v === 'boolean') return v;
  if (v === 'true' || v === 'po') return true;
  if (v === 'false' || v === 'jo') return false;
  return null;
};

const MAX_QTY = 1_000_000_000;

function amount(field: ReportField, v: unknown, min = 0) {
  const n = toNumber(v);
  if (n === null || n < min || n > MAX_QTY) {
    throw bad(
      `«${field.label}» duhet të jetë numër${min === 0 ? ' 0 ose më i madh' : ''}`,
    );
  }
  return Math.round(n * 100) / 100;
}

function note(field: ReportField, v: unknown) {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string' || v.length > 1000) {
    throw bad(`Shënimi te «${field.label}» nuk është i vlefshëm`);
  }
  return v.trim() || null;
}

/** "Blloku B, rreshtat 10–14": { block, rowsFrom, rowsTo }, checked against the layout. */
export function parseZone(
  value: unknown,
  blocks: LayoutBlock[],
  label = 'Zona',
): Zone | null {
  if (value === undefined || value === null || value === '') return null;
  if (!isObject(value))
    throw bad(`«${label}» duhet të jetë { block, rowsFrom, rowsTo }`);
  const block = typeof value.block === 'string' ? value.block.trim() : '';
  if (!block || block.length > 20) throw bad(`Zgjidhni bllokun te «${label}»`);
  const from =
    value.rowsFrom == null || value.rowsFrom === ''
      ? null
      : toNumber(value.rowsFrom);
  const to =
    value.rowsTo == null || value.rowsTo === '' ? from : toNumber(value.rowsTo);
  for (const n of [from, to]) {
    if (n !== null && (!Number.isInteger(n) || n < 1 || n > 10_000)) {
      throw bad(`Rreshtat te «${label}» duhet të jenë numra të plotë`);
    }
  }
  if (from !== null && to !== null && to < from) {
    throw bad(`Rreshti i fundit duhet të jetë pas të parit te «${label}»`);
  }
  if (blocks.length > 0) {
    const planned = blocks.find(
      (b) => b.name.toLowerCase() === block.toLowerCase(),
    );
    if (!planned) {
      throw bad(`Blloku "${block}" nuk është në planin e projektit`);
    }
    if (to !== null && to > planned.rows) {
      throw bad(`Blloku ${planned.name} ka vetëm ${planned.rows} rreshta`);
    }
    return { block: planned.name, rowsFrom: from, rowsTo: to };
  }
  return { block, rowsFrom: from, rowsTo: to };
}

/**
 * The phase's own fields, normalised:
 *  NUMBER, NUMBER_OF_TOTAL, KWH, NUMBER_PHOTO -> number (≥ 0)
 *  VALUE -> number
 *  YES_NO_NOTE -> { value: boolean, note } (true/false also accepted)
 *  NUMBER_NOTE -> { value: number, note } (a plain number also accepted)
 *  NUMBER_BY_TYPE -> { [option]: number }
 *  VALUES_LIST -> { value: count, values: number[] } (a plain array also accepted)
 *  DATE -> "yyyy-MM-dd"; TEXT -> string; ZONE -> { block, rowsFrom, rowsTo }
 *  PHOTO, FILE -> not stored here (the photos/files carry the fieldKey)
 * progressQty = the value of the phase's progress field.
 */
export function parseValues(
  t: FieldPhaseTemplate,
  raw: unknown,
  blocks: LayoutBlock[],
) {
  if (raw === undefined || raw === null) raw = {};
  if (!isObject(raw))
    throw bad('«values» duhet të jetë një objekt { fusha: vlera }');
  const values: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(raw)) {
    const field = t.reportFields.find((f) => f.key === key);
    if (!field) {
      throw bad(`Fusha "${key}" nuk i përket fazës ${t.number} (${t.short})`);
    }
    if (v === undefined || v === null || v === '') continue;
    switch (field.type) {
      case 'NUMBER':
      case 'NUMBER_OF_TOTAL':
      case 'KWH':
      case 'NUMBER_PHOTO':
        values[key] = amount(field, v);
        break;
      case 'VALUE':
        values[key] = amount(field, v, -MAX_QTY);
        break;
      case 'YES_NO_NOTE': {
        const answer = toBoolean(isObject(v) ? v.value : v);
        if (answer === null)
          throw bad(`Zgjidhni po ose jo te «${field.label}»`);
        values[key] = {
          value: answer,
          note: isObject(v) ? note(field, v.note) : null,
        };
        break;
      }
      case 'NUMBER_NOTE':
        values[key] = isObject(v)
          ? { value: amount(field, v.value), note: note(field, v.note) }
          : { value: amount(field, v), note: null };
        break;
      case 'NUMBER_BY_TYPE': {
        if (!isObject(v))
          throw bad(
            `«${field.label}» duhet të jetë { ${field.options!.join(', ')} }`,
          );
        const out: Record<string, number> = {};
        for (const [type, n] of Object.entries(v)) {
          if (!field.options!.includes(type)) {
            throw bad(
              `Lloji "${type}" nuk njihet te «${field.label}» (${field.options!.join(', ')})`,
            );
          }
          if (n === null || n === '' || n === undefined) continue;
          out[type] = amount(field, n);
        }
        values[key] = out;
        break;
      }
      case 'VALUES_LIST': {
        const list = Array.isArray(v)
          ? v
          : isObject(v)
            ? (v.values ?? [])
            : null;
        if (!Array.isArray(list) || list.length > 1000) {
          throw bad(`«${field.label}» duhet të jetë një listë vlerash`);
        }
        const numbers = list.map((n) => amount(field, n, -MAX_QTY));
        const count =
          isObject(v) &&
          v.value !== undefined &&
          v.value !== null &&
          v.value !== ''
            ? amount(field, v.value)
            : numbers.length;
        values[key] = { value: count, values: numbers };
        break;
      }
      case 'DATE': {
        if (
          typeof v !== 'string' ||
          !DAY.test(v) ||
          Number.isNaN(Date.parse(v))
        ) {
          throw bad(`«${field.label}» duhet të jetë datë (yyyy-MM-dd)`);
        }
        values[key] = v;
        break;
      }
      case 'TEXT':
        if (typeof v !== 'string' || v.length > 2000) {
          throw bad(
            `«${field.label}» duhet të jetë tekst (deri në 2000 shkronja)`,
          );
        }
        if (v.trim()) values[key] = v.trim();
        break;
      case 'ZONE':
        values[key] = parseZone(v, blocks, field.label);
        break;
      case 'PHOTO':
      case 'FILE':
        break;
    }
  }
  for (const field of t.reportFields) {
    if (field.required && values[field.key] === undefined) {
      throw bad(`Plotësoni fushën «${field.label}»`);
    }
  }
  const progressKey = t.progress.fieldKey;
  const progressQty =
    progressKey && typeof values[progressKey] === 'number'
      ? (values[progressKey] as number)
      : null;
  return { values, progressQty };
}

/** [{ productId, quantity }]: whole quantities ≥ 1, the same product merged. */
export function parseNeedLines(raw: unknown): NeedLine[] | null {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw) || raw.length > 30) {
    throw bad('«needLines» duhet të jetë një listë (deri në 30 rreshta)');
  }
  const merged = new Map<number, number>();
  for (const line of raw) {
    const productId = isObject(line) ? toNumber(line.productId) : null;
    const quantity = isObject(line) ? toNumber(line.quantity) : null;
    if (productId === null || !Number.isInteger(productId) || productId < 1) {
      throw bad('Zgjidhni produktin për çdo rresht materiali');
    }
    if (
      quantity === null ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 1_000_000
    ) {
      throw bad(
        'Sasia e materialit duhet të jetë numër i plotë më i madh se 0',
      );
    }
    merged.set(productId, (merged.get(productId) ?? 0) + quantity);
  }
  return [...merged].map(([productId, quantity]) => ({ productId, quantity }));
}

/**
 * Time and place of each photo, in the order of the uploaded photos.
 * fieldKey (photos[] only) must be one of the phase's fields.
 */
export function parsePhotoMeta(
  raw: unknown,
  count: number,
  t: FieldPhaseTemplate,
  name = 'photoMeta',
): PhotoMeta[] {
  if (raw === undefined || raw === null) raw = [];
  if (!Array.isArray(raw)) throw bad(`«${name}» duhet të jetë një listë`);
  if (raw.length > count) {
    throw bad(
      `«${name}» ka ${raw.length} rreshta, por u ngarkuan ${count} foto`,
    );
  }
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => {
    const m: unknown = raw[i] ?? {};
    if (!isObject(m)) throw bad(`«${name}»[${i}] nuk është i vlefshëm`);
    let takenAt: Date | null = null;
    if (m.takenAt !== undefined && m.takenAt !== null && m.takenAt !== '') {
      const ms =
        typeof m.takenAt === 'number'
          ? m.takenAt
          : Date.parse(String(m.takenAt));
      // A phone clock may be a little ahead; a day ahead is a wrong date.
      if (
        Number.isNaN(ms) ||
        ms > now + 24 * 3600_000 ||
        ms < now - 366 * 24 * 3600_000
      ) {
        throw bad(`Ora e fotos ${i + 1} nuk është e vlefshme`);
      }
      takenAt = new Date(ms);
    }
    const blank = (v: unknown) => v === undefined || v === null || v === '';
    const lat = blank(m.lat) ? null : toNumber(m.lat);
    const lng = blank(m.lng) ? null : toNumber(m.lng);
    if (
      (!blank(m.lat) && lat === null) ||
      (!blank(m.lng) && lng === null) ||
      (lat === null) !== (lng === null)
    ) {
      throw bad(`Vendndodhja e fotos ${i + 1} nuk është e plotë`);
    }
    if (lat !== null && (lat < -90 || lat > 90 || lng! < -180 || lng! > 180)) {
      throw bad(`Vendndodhja e fotos ${i + 1} nuk është e vlefshme`);
    }
    let fieldKey: string | null = null;
    if (m.fieldKey !== undefined && m.fieldKey !== null && m.fieldKey !== '') {
      if (!t.reportFields.some((f) => f.key === m.fieldKey)) {
        throw bad(
          `Fusha "${String(m.fieldKey)}" e fotos ${i + 1} nuk i përket fazës ${t.number}`,
        );
      }
      fieldKey = String(m.fieldKey);
    }
    const round6 = (n: number | null) =>
      n === null ? null : Math.round(n * 1e6) / 1e6;
    return { takenAt, lat: round6(lat), lng: round6(lng), fieldKey };
  });
}

/** [{ fieldKey }] in the order of files[]: a FILE field of the phase, or none. */
export function parseFileMeta(
  raw: unknown,
  count: number,
  t: FieldPhaseTemplate,
) {
  if (raw === undefined || raw === null) raw = [];
  if (!Array.isArray(raw)) throw bad('«fileMeta» duhet të jetë një listë');
  if (raw.length > count) {
    throw bad(
      `«fileMeta» ka ${raw.length} rreshta, por u ngarkuan ${count} skedarë`,
    );
  }
  return Array.from({ length: count }, (_, i) => {
    const m: unknown = raw[i] ?? {};
    const key = isObject(m) ? m.fieldKey : undefined;
    if (key === undefined || key === null || key === '') return null;
    if (!t.reportFields.some((f) => f.key === key && f.type === 'FILE')) {
      throw bad(
        `Fusha "${String(key)}" e skedarit ${i + 1} nuk është fushë skedari e fazës ${t.number}`,
      );
    }
    return String(key);
  });
}

/** Ids of files already on the report to delete (PATCH). */
export function parseIds(raw: unknown): number[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > 50) {
    throw bad('«removeFileIds» duhet të jetë një listë me id');
  }
  return [
    ...new Set(
      raw.map((v) => {
        const n = toNumber(v);
        if (n === null || !Number.isInteger(n) || n < 1) {
          throw bad('«removeFileIds» duhet të jetë një listë me id');
        }
        return n;
      }),
    ),
  ];
}

/** "86 shtylla të ngulura (nga 640)": the default "Çka u krye sot". */
export function defaultWorkDone(
  t: FieldPhaseTemplate,
  progressQty: number | null,
  total: number | null,
) {
  if (progressQty === null || !t.progress.unit) return '';
  const field = t.reportFields.find((f) => f.key === t.progress.fieldKey)!;
  const n = progressQty.toLocaleString('de-DE');
  const of = total ? ` (nga ${total.toLocaleString('de-DE')})` : '';
  return `${field.label}: ${n} ${field.unit ?? t.progress.unit}${of}`;
}
