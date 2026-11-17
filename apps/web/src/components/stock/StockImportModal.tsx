import { Box, Button, FileInput, Text } from '@mantine/core';
import { IconDownload, IconFileSpreadsheet } from '@tabler/icons-react';
import { STOCK_ACTIONS } from '@/config';
import { useStockImport } from '@/hooks';
import { pluralize } from '@/utils';
import { Callout, FormModal, NumberedSteps } from '@/components/common';
import { ImportPreview } from '@/components/stock';

type StockImportModalProps = {
  opened: boolean;
  onClose: () => void;
};

// "Importo nga Excel" in two steps: read the file and check it with a dry
// run (nothing saved), then import for real.
const StockImportModal = ({ opened, onClose }: StockImportModalProps) => {
  const wizard = useStockImport();
  const { sheet, result } = wizard;

  const close = () => {
    wizard.reset();
    onClose();
  };

  const blocked = result ? result.errors.length > 0 : !wizard.canCheck;
  const summary = result
    ? result.errors.length > 0
      ? 'Skedari ka gabime. Rregullojini dhe zgjidheni përsëri.'
      : `Gati. Shtypni «Importo produktet» për t’i ruajtur ${pluralize(result.preview.length, 'rresht', 'rreshta')}.`
    : sheet
      ? 'Shtypni «Kontrollo skedarin». Asgjë nuk ruhet ende.'
      : 'Zgjidhni skedarin me produktet.';

  return (
    <FormModal
      opened={opened}
      onClose={close}
      title={STOCK_ACTIONS.import}
      onSubmit={(e) => {
        e.preventDefault();
        if (result) wizard.commit(close);
        else wizard.check();
      }}
      submitLabel={result ? 'Importo produktet' : 'Kontrollo skedarin'}
      summary={summary}
      loading={wizard.checking || wizard.committing}
      disabled={blocked}
    >
      <NumberedSteps
        steps={[
          <>
            Shkarkoni shabllonin dhe plotësoni një rresht për çdo produkt.
            <Button
              mt='xs'
              size='md'
              variant='light'
              className='flex'
              leftSection={<IconDownload size={18} aria-hidden />}
              onClick={wizard.downloadTemplate}
            >
              Shkarko shabllonin
            </Button>
          </>,
          'Zgjidhni skedarin (.xlsx ose .csv) më poshtë.',
          'Shtypni «Kontrollo skedarin». Produktet me kod që ekziston ndryshohen, të tjerat shtohen.',
        ]}
      />

      <FileInput
        size='md'
        label='Skedari'
        description={
          wizard.reading ? 'Duke u lexuar…' : 'Excel (.xlsx) ose .csv.'
        }
        placeholder='Shtypni këtu për ta zgjedhur'
        accept='.xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        leftSection={<IconFileSpreadsheet size={20} />}
        clearable
        value={wizard.file}
        onChange={(file) => void wizard.readFile(file)}
        error={wizard.fileError}
      />

      {sheet && (
        <Box className='flex flex-col gap-3 text-base'>
          <Text className='text-base text-default'>
            U lexuan {pluralize(sheet.rows.length, 'rresht', 'rreshta')}.
          </Text>
          {sheet.missing.length > 0 && (
            <Callout tone='danger' title='Mungojnë kolona' role='alert'>
              Shtoni këto kolona në skedar: {sheet.missing.join(', ')}.
            </Callout>
          )}
          {sheet.ignored.length > 0 && (
            <Text className='text-sm text-secondary'>
              Këto kolona nuk njihen dhe nuk merren parasysh:{' '}
              {sheet.ignored.join(', ')}.
            </Text>
          )}
          {sheet.problems.length > 0 && (
            <Callout tone='warning' title='Disa qeliza u lanë bosh'>
              <Box component='ul' className='text-base'>
                {sheet.problems.map((p) => (
                  <li key={`${p.row}-${p.message}`}>
                    Rreshti {p.row}: {p.message}
                  </li>
                ))}
              </Box>
            </Callout>
          )}
        </Box>
      )}

      {result && <ImportPreview result={result} />}
    </FormModal>
  );
};

export default StockImportModal;
