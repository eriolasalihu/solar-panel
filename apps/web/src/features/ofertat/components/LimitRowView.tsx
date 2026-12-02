import { Box, Select, Switch, Text } from '@mantine/core';
import type { GuardEffect, GuardScope, LimitRow } from '../api/ofertat';
import { scopesOf, unitText, type useLimitDraft } from './limitDraft';
import { NumField, TD, TR } from '@/features/ofertat/components';

type Draft = ReturnType<typeof useLimitDraft>;

/** The value fields of one cell: "nga – deri", one bound, or the rule's words. */
const CellFields = ({
  row,
  scope,
  draft,
  disabled,
}: {
  row: LimitRow;
  scope: GuardScope;
  draft: Draft;
  disabled: boolean;
}) => {
  const c = draft.cell(row.key, scope);
  const suffix = unitText(row.unit);
  const where = scope === 'KULM' ? 'kulm' : scope === 'TOKE' ? 'tokë' : '';
  const name = `${row.label}${where ? `, ${where}` : ''}`;
  if (row.fields === 'none') {
    return <Text className='text-sub text-secondary'>{row.note ?? '–'}</Text>;
  }
  if (row.fields === 'range') {
    return (
      <Box className='flex items-center gap-1.5'>
        <NumField
          label={`${name}, nga`}
          value={c.min}
          suffix={suffix}
          disabled={disabled}
          onChange={(v) => draft.update(row.key, scope, { min: v })}
        />
        <Text className='text-secondary'>–</Text>
        <NumField
          label={`${name}, deri`}
          value={c.max}
          suffix={suffix}
          disabled={disabled}
          onChange={(v) => draft.update(row.key, scope, { max: v })}
        />
      </Box>
    );
  }
  const field = row.fields === 'max' ? 'max' : 'min';
  return (
    <Box className='flex items-center gap-2'>
      {row.fields === 'max' && row.note && row.tab === 'technical' && (
        <Text className='text-sub text-secondary'>{row.note}</Text>
      )}
      <NumField
        label={name}
        value={c[field]}
        suffix={suffix}
        disabled={disabled}
        onChange={(v) => draft.update(row.key, scope, { [field]: v })}
      />
    </Box>
  );
};

/**
 * One rule of a limits table: its name, the value(s) per project type
 * (or one for both), what happens when an offer is outside ("Pasoja") and
 * whether it is checked at all ("Aktiv").
 */
export const LimitRowView = ({
  row,
  draft,
  canEdit,
  canBlock,
  effectLabels,
  columns,
}: {
  row: LimitRow;
  draft: Draft;
  canEdit: boolean;
  canBlock: boolean;
  effectLabels: Record<GuardEffect, string>;
  /** 'types': Kulm and Tokë columns; 'one': one "Kufiri" column. */
  columns: 'types' | 'one';
}) => {
  const scopes = scopesOf(row);
  const first = draft.cell(row.key, scopes[0]!);
  const current = first.effect;
  const options = row.effects
    .filter((e) => canBlock || e !== 'BLOCK' || current === 'BLOCK')
    .map((e) => ({
      value: e,
      label: effectLabels[e],
      disabled:
        !canBlock && (e === 'BLOCK' || current === 'BLOCK') && e !== current,
    }));
  const hasCheck = row.check !== null;

  return (
    <tr className={TR}>
      <td className={TD}>
        <Text className='text-sub font-semibold text-default'>{row.label}</Text>
        {row.note &&
          row.fields !== 'none' &&
          !(row.fields === 'max' && row.tab === 'technical') && (
            <Text className='text-caption text-secondary'>{row.note}</Text>
          )}
      </td>
      {columns === 'types' && row.perType ? (
        <>
          <td className={TD}>
            <CellFields
              row={row}
              scope='KULM'
              draft={draft}
              disabled={!canEdit}
            />
          </td>
          <td className={TD}>
            <CellFields
              row={row}
              scope='TOKE'
              draft={draft}
              disabled={!canEdit}
            />
          </td>
        </>
      ) : (
        <td className={TD} colSpan={columns === 'types' ? 2 : 1}>
          <CellFields
            row={row}
            scope={scopes[0]!}
            draft={draft}
            disabled={!canEdit}
          />
        </td>
      )}
      <td className={TD}>
        {options.length > 0 ? (
          <Select
            size='sm'
            aria-label={`${row.label}, pasoja`}
            data={options}
            value={current}
            allowDeselect={false}
            disabled={!canEdit}
            onChange={(v) =>
              v && draft.updateRow(row, { effect: v as GuardEffect })
            }
            styles={{ root: { width: 170 } }}
          />
        ) : (
          <Text className='text-sub text-secondary'>
            {row.key === 'A2_margin_floor'
              ? (row.note ?? '–')
              : current
                ? effectLabels[current]
                : '–'}
          </Text>
        )}
      </td>
      <td className={TD}>
        {hasCheck ? (
          <Switch
            aria-label={`${row.label}, aktiv`}
            checked={first.active}
            disabled={!canEdit}
            onChange={(e) =>
              draft.updateRow(row, { active: e.currentTarget.checked })
            }
          />
        ) : null}
      </td>
    </tr>
  );
};
