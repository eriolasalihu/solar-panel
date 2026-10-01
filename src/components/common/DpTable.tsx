import { ActionIcon, Box, Table } from '@mantine/core';
import { IconPencil, IconX } from '@tabler/icons-react';
import type { ReactElement, ReactNode } from 'react';
import type { TableHeader } from '@/interfaces';

type DpTableProps<T> = {
  headers: TableHeader<T>[];
  data: T[];
  getRowKey: (row: T) => string | number;
  loading?: boolean;
  emptyText?: string;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
};

// Same look as DP-Admin's DpTable, without pagination (the API returns full lists).
function DpTable<T>({
  headers,
  data,
  getRowKey,
  loading = false,
  emptyText = 'No results found',
  onEdit,
  onDelete,
}: DpTableProps<T>): ReactElement {
  const hasActions = Boolean(onEdit || onDelete);
  const colSpan = headers.length + (hasActions ? 1 : 0);

  const renderMessageRow = (message: string) => (
    <Table.Tr>
      <Table.Td colSpan={colSpan} className='py-6 text-center text-secondary'>
        {message}
      </Table.Td>
    </Table.Tr>
  );

  return (
    <Table.ScrollContainer minWidth={640} className='mt-4'>
      <Table
        withTableBorder
        verticalSpacing='sm'
        highlightOnHover
        classNames={{ table: 'rounded-xl overflow-hidden' }}
        className='w-full bg-light'
      >
        <Table.Thead className='bg-gray-50 text-sm font-semibold text-default'>
          <Table.Tr>
            {headers.map((header) => (
              <Table.Th
                key={String(header.key)}
                className={`px-4 py-2 tracking-wide ${header.className ?? ''}`}
              >
                {header.label}
              </Table.Th>
            ))}
            {hasActions && (
              <Table.Th className='w-[100px] px-4 py-2 text-center'>
                Actions
              </Table.Th>
            )}
          </Table.Tr>
        </Table.Thead>

        <Table.Tbody className='text-sm text-default'>
          {loading
            ? renderMessageRow('Loading…')
            : data.length === 0
              ? renderMessageRow(emptyText)
              : data.map((row) => (
                  <Table.Tr key={getRowKey(row)}>
                    {headers.map((header) => (
                      <Table.Td
                        key={String(header.key)}
                        className={`px-4 py-2 ${header.className ?? ''}`}
                      >
                        {header.render
                          ? header.render(row)
                          : ((row[header.key as keyof T] as ReactNode) ?? '-')}
                      </Table.Td>
                    ))}
                    {hasActions && (
                      <Table.Td className='w-[100px] px-4 py-2'>
                        <Box className='flex justify-end gap-3'>
                          {onDelete && (
                            <ActionIcon
                              aria-label='Delete'
                              variant='transparent'
                              className='rounded-md border border-error-text p-1'
                              onClick={() => onDelete(row)}
                            >
                              <IconX size={16} className='text-error-text' />
                            </ActionIcon>
                          )}
                          {onEdit && (
                            <ActionIcon
                              aria-label='Edit'
                              variant='transparent'
                              className='rounded-md border border-info-text p-1'
                              onClick={() => onEdit(row)}
                            >
                              <IconPencil
                                size={16}
                                className='text-info-text'
                              />
                            </ActionIcon>
                          )}
                        </Box>
                      </Table.Td>
                    )}
                  </Table.Tr>
                ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

export default DpTable;
