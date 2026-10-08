import { Table } from '@mantine/core';
import { useIsMobile } from '@/hooks';
import type { IDependency } from '@/interfaces';
import WaitingRow, { type WaitingRowActions } from './WaitingRow';

type WaitingTableProps = WaitingRowActions & {
  items: IDependency[];
  selectedId: number | undefined;
  maxDays: number;
};

const COLUMNS = [
  'Duke pritur për',
  'Lloji',
  'Projekti',
  'Përgjegjësi ynë',
  'Që nga',
  'Ditë në pritje',
  'Rikujtimi i fundit',
];

// Every waiting item, longest wait first (the API's order).
const WaitingTable = ({
  items,
  selectedId,
  maxDays,
  ...actions
}: WaitingTableProps) => {
  const isMobile = useIsMobile();
  return (
    <Table.ScrollContainer minWidth={isMobile ? 820 : 900}>
      <Table highlightOnHover verticalSpacing='sm' horizontalSpacing='md'>
        <Table.Thead>
          <Table.Tr className='text-[11px] uppercase tracking-wider text-secondary'>
            {COLUMNS.map((label) => (
              <Table.Th
                key={label}
                className={label === 'Lloji' ? 'w-[110px]' : undefined}
              >
                {label}
              </Table.Th>
            ))}
            <Table.Th aria-label='Veprime' />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {items.map((item) => (
            <WaitingRow
              key={item.id}
              item={item}
              selected={item.id === selectedId}
              maxDays={maxDays}
              {...actions}
            />
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
};

export default WaitingTable;
