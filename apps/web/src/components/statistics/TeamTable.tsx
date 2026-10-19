import { Avatar, Box, Table, Text } from '@mantine/core';
import { cx } from '@/components/common/cx';
import type { TeamRow } from '@/hooks';
import { formatEuro, formatNumber } from '@/utils';

const Pill = ({
  value,
  danger = false,
}: {
  value: number;
  danger?: boolean;
}) => (
  <span
    className={cx(
      'inline-flex min-w-[28px] justify-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
      danger && value > 0
        ? 'bg-danger-soft text-danger-fg'
        : 'bg-surface-muted text-default',
    )}
  >
    {value}
  </span>
);

/**
 * "Ekipi": who carries the active projects. One row per person: how
 * many, how many late (red only when there are), their value and power,
 * and their share of all active projects as a thin bar.
 */
const TeamTable = ({ rows }: { rows: TeamRow[] }) => {
  const total = rows.reduce((sum, r) => sum + r.active, 0) || 1;
  return (
    <Table.ScrollContainer minWidth={560}>
      <Table verticalSpacing='xs' className='text-sm'>
        <Table.Thead>
          <Table.Tr className='text-xs text-secondary'>
            <Table.Th className='font-medium'>Përgjegjësi</Table.Th>
            <Table.Th className='font-medium'>Aktive</Table.Th>
            <Table.Th className='font-medium'>Me vonesë</Table.Th>
            <Table.Th className='text-right font-medium'>Vlera</Table.Th>
            <Table.Th className='text-right font-medium'>Fuqia</Table.Th>
            <Table.Th className='w-40 font-medium'>Pjesa</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((r) => (
            <Table.Tr key={r.key}>
              <Table.Td>
                <Box className='flex items-center gap-2'>
                  <Avatar
                    name={r.name}
                    color='initials'
                    radius='xl'
                    size={28}
                  />
                  <Text className='truncate text-sm font-medium text-default'>
                    {r.name}
                  </Text>
                </Box>
              </Table.Td>
              <Table.Td>
                <Pill value={r.active} />
              </Table.Td>
              <Table.Td>
                <Pill value={r.late} danger />
              </Table.Td>
              <Table.Td className='text-right tabular-nums'>
                {r.valueEur > 0 ? formatEuro(r.valueEur) : '–'}
              </Table.Td>
              <Table.Td className='text-right tabular-nums'>
                {r.capacityKw > 0 ? `${formatNumber(r.capacityKw, 1)} kW` : '–'}
              </Table.Td>
              <Table.Td>
                <Box className='flex items-center gap-2'>
                  <Box className='h-2 flex-1 rounded-full bg-surface-muted'>
                    <Box
                      className='h-full rounded-full bg-primary'
                      style={{ width: `${(r.active / total) * 100}%` }}
                    />
                  </Box>
                  <Text className='w-10 text-right text-xs tabular-nums text-secondary'>
                    {Math.round((r.active / total) * 100)}%
                  </Text>
                </Box>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
};

export default TeamTable;
