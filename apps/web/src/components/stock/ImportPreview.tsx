import { Box, Table, Text } from '@mantine/core';
import { Callout, StatusPill } from '@/components/common';
import { IMPORT_ACTION_LOOKS } from '@/config';
import type { IImportResult } from '@/interfaces';
import { pluralize } from '@/utils';

/** The dry run's answer: what each row would do, and which rows fail. */
const ImportPreview = ({ result }: { result: IImportResult }) => {
  const creates = result.preview.filter((p) => p.action === 'CREATE').length;
  const updates = result.preview.filter((p) => p.action === 'UPDATE').length;

  return (
    <Box className='flex flex-col gap-3'>
      <Text className='text-lg font-medium text-default' aria-live='polite'>
        Do të shtohen {pluralize(creates, 'produkt i ri', 'produkte të reja')}{' '}
        dhe do të ndryshohen {pluralize(updates, 'produkt', 'produkte')}
        {result.errors.length > 0 &&
          `. ${pluralize(result.errors.length, 'rresht ka gabim', 'rreshta kanë gabime')}`}
        .
      </Text>

      {result.errors.length > 0 && (
        <Callout tone='danger' title='Rreshtat me gabime' role='alert'>
          <Box component='ul' className='flex flex-col gap-1 text-base'>
            {result.errors.map((e) => (
              <li key={`${e.row}-${e.message}`}>
                Rreshti {e.row}: {e.message}
              </li>
            ))}
          </Box>
          <Text className='mt-2 text-base'>
            Rregulloni skedarin dhe zgjidheni përsëri. Asgjë nuk u ndryshua.
          </Text>
        </Callout>
      )}

      {/* A plain scroll box (both ways): Mantine's ScrollContainer only
          scrolls sideways, so rows past the height were cut off. The
          header stays on top while scrolling. */}
      <Box className='max-h-80 overflow-auto overscroll-contain rounded-lg ring-1 ring-line'>
        <Table
          striped
          stickyHeader
          verticalSpacing='sm'
          className='min-w-[460px] text-base'
        >
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Rreshti</Table.Th>
              <Table.Th>Kodi</Table.Th>
              <Table.Th>Emri</Table.Th>
              <Table.Th>Çka ndodh</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {result.preview.map((p) => (
              <Table.Tr key={p.row}>
                <Table.Td className='tabular-nums'>{p.row}</Table.Td>
                <Table.Td className='font-mono text-sm'>{p.sku}</Table.Td>
                <Table.Td>{p.name}</Table.Td>
                <Table.Td>
                  <StatusPill look={IMPORT_ACTION_LOOKS[p.action]} size='sm' />
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Box>
    </Box>
  );
};

export default ImportPreview;
