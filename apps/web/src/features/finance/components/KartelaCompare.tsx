import { Box, Button, FileButton, Table, Text } from '@mantine/core';
import { IconScale } from '@tabler/icons-react';
import { useState } from 'react';
import { Callout, Sheet, SheetFooter } from '@/components/common';
import type { KartelaCompare } from '../api/bank';
import { formatCents, formatFinanceDate } from '../format';
import { useUploadFinanceDocument } from '../queries';
import { useCompareKartela } from '../queries/bank';
import { FinanceTable, Money } from './ui';

const XLSX =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.xlsx';

/** "Krahaso me Pro-Data" (7.4): the kartela Excel beside the app's ledger.
 *  Nothing is written except the stored file. */
const KartelaCompareButton = ({ supplierId }: { supplierId: number }) => {
  const upload = useUploadFinanceDocument();
  const compare = useCompareKartela();
  const [result, setResult] = useState<KartelaCompare | null>(null);
  const pick = async (file: File | null) => {
    if (!file) return;
    const doc = await upload.mutateAsync({ file, type: 'KARTELA' });
    setResult(await compare.mutateAsync({ supplierId, documentId: doc.id }));
  };
  return (
    <>
      <FileButton onChange={(f) => void pick(f)} accept={XLSX}>
        {(props) => (
          <Button
            {...props}
            variant='default'
            leftSection={<IconScale size={16} />}
            loading={upload.isPending || compare.isPending}
          >
            Krahaso me Pro-Data
          </Button>
        )}
      </FileButton>
      <Sheet
        opened={result != null}
        onClose={() => setResult(null)}
        title='Krahasimi me Pro-Data'
        size='lg'
      >
        {result && <Result r={result} onClose={() => setResult(null)} />}
      </Sheet>
    </>
  );
};

const Result = ({ r, onClose }: { r: KartelaCompare; onClose: () => void }) => {
  const same = r.differenceCents === 0;
  return (
    <>
      <Box className='mb-3 grid grid-cols-3 gap-3'>
        <Box className='rounded-card-sm bg-surface-muted p-3'>
          <Text className='text-caption text-secondary'>Në aplikacion</Text>
          <Money cents={r.app.balanceCents} strong />
        </Box>
        <Box className='rounded-card-sm bg-surface-muted p-3'>
          <Text className='text-caption text-secondary'>Në Pro-Data</Text>
          <Money cents={r.prodata.balanceCents} strong />
        </Box>
        <Box className='rounded-card-sm bg-surface-muted p-3'>
          <Text className='text-caption text-secondary'>Diferenca</Text>
          <Money cents={r.differenceCents} strong />
        </Box>
      </Box>
      {same ? (
        <Callout tone='success' title='Përputhen'>
          Borxhi te {r.supplier.name} është i njëjtë në të dyja.
        </Callout>
      ) : (
        <Callout tone='warning' title='Nuk përputhen'>
          Kontrollo faturat dhe pagesat më poshtë kundrejt kartelës.
          Aplikacioni: fatura {formatCents(r.app.billsCents)}, nota kreditore{' '}
          {formatCents(r.app.creditNotesCents)}, pagesa{' '}
          {formatCents(r.app.paymentsCents)}. Pro-Data: kredi{' '}
          {formatCents(r.prodata.creditCents)}, debi{' '}
          {formatCents(r.prodata.debitCents)}.
        </Callout>
      )}
      {r.prodata.badRows.length > 0 && (
        <Text className='mt-2 text-caption text-secondary'>
          Rreshta të palexuar: {r.prodata.badRows.join(', ')}
        </Text>
      )}
      <Box className='mt-3 max-h-[40vh] overflow-auto'>
        <FinanceTable stickyHeader className='text-sub'>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Data</Table.Th>
              <Table.Th>Dokumenti</Table.Th>
              <Table.Th className='text-right'>Debi</Table.Th>
              <Table.Th className='text-right'>Kredi</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {r.prodata.lines.map((l) => (
              <Table.Tr key={l.rowNo}>
                <Table.Td className='whitespace-nowrap'>
                  {formatFinanceDate(l.date, false)}
                </Table.Td>
                <Table.Td>
                  {l.document}
                  {l.description ? (
                    <Text className='text-caption text-secondary'>
                      {l.description}
                    </Text>
                  ) : null}
                </Table.Td>
                <Table.Td className='text-right'>
                  {l.debitCents ? <Money cents={l.debitCents} /> : ''}
                </Table.Td>
                <Table.Td className='text-right'>
                  {l.creditCents ? <Money cents={l.creditCents} /> : ''}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </FinanceTable>
      </Box>
      <Text className='mt-2 text-caption text-secondary'>
        Asgjë nuk u ndryshua. Kartela u ruajt te dokumentet e furnitorit.
      </Text>
      <SheetFooter>
        <Button size='md' onClick={onClose}>
          Mbyll
        </Button>
      </SheetFooter>
    </>
  );
};

export default KartelaCompareButton;
