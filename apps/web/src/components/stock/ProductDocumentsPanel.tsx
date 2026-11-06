import {
  ActionIcon,
  Box,
  Button,
  FileButton,
  Text,
  UnstyledButton,
} from '@mantine/core';
import {
  IconFileInvoice,
  IconFileUpload,
  IconTrash,
} from '@tabler/icons-react';
import { useState } from 'react';
import {
  useDeleteProductDocument,
  useProductDocuments,
  useUploadProductDocument,
} from '@/api/queries';
import {
  ConfirmModal,
  LoadState,
  Panel,
  UploadProgress,
} from '@/components/common';
import { DOCUMENT_ACCEPT, STOCK_LOAD_ERRORS } from '@/config';
import { useStockPermissions } from '@/hooks';
import type { IProductDocument, IStockProduct } from '@/interfaces';
import { apiFileUrl, fileTypeLabel, formatDate, formatQuantity } from '@/utils';

/**
 * "Dokumentet" on a product's page: the suppliers' invoices that came with
 * "Shto mall në stok" (each says which entry: "+20 copë, 6 nën"), and any
 * other paper about the product. A tap opens one in a new tab; the stock
 * manager adds or deletes (deleted ones come back from the Koshi).
 */
const ProductDocumentsPanel = ({ product }: { product: IStockProduct }) => {
  const { canManage } = useStockPermissions();
  const {
    data: docs = [],
    isLoading,
    isError,
  } = useProductDocuments(product.id);
  const upload = useUploadProductDocument();
  const remove = useDeleteProductDocument();
  const [deleting, setDeleting] = useState<IProductDocument | null>(null);

  return (
    <Panel
      title={`Dokumentet (${docs.length})`}
      compact
      action={
        canManage && (
          <FileButton
            accept={DOCUMENT_ACCEPT}
            onChange={(file) =>
              file && upload.mutate({ productId: product.id, file })
            }
          >
            {(props) => (
              <Button
                {...props}
                size='xs'
                variant='default'
                loading={upload.isPending}
                leftSection={<IconFileUpload size={14} aria-hidden />}
              >
                Ngarko faturë
              </Button>
            )}
          </FileButton>
        )
      }
    >
      <UploadProgress percent={upload.progress} />
      <LoadState
        loading={isLoading}
        error={isError ? STOCK_LOAD_ERRORS.products : null}
        empty={
          docs.length === 0 &&
          'Ende pa dokumente. Fatura shtohet kur shtoni mall në stok, ose me «Ngarko faturë».'
        }
      >
        <Box component='ul' className='-mx-2 flex flex-col'>
          {docs.map((doc) => (
            <Box
              component='li'
              key={doc.id}
              className='flex items-center gap-1'
            >
              <UnstyledButton
                component='a'
                href={apiFileUrl(doc.url)}
                target='_blank'
                rel='noopener noreferrer'
                className='flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
              >
                <IconFileInvoice
                  size={22}
                  className='shrink-0 text-primary-fg'
                  aria-hidden
                />
                <Box className='min-w-0'>
                  <Text className='truncate text-sm font-medium text-default'>
                    {doc.name}
                  </Text>
                  <Text className='text-xs text-secondary'>
                    {[
                      fileTypeLabel(doc.name),
                      doc.movement &&
                        `me hyrjen ${formatQuantity(doc.movement.quantity, product.unit, { signed: true })}, ${formatDate(doc.movement.occurredAt, 'd MMM')}`,
                      formatDate(doc.createdAt, 'dd.MM'),
                      doc.uploadedBy?.fullName,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </Box>
              </UnstyledButton>
              {canManage && (
                <ActionIcon
                  size={32}
                  variant='subtle'
                  color='danger'
                  aria-label={`Fshi «${doc.name}»`}
                  onClick={() => setDeleting(doc)}
                >
                  <IconTrash size={16} />
                </ActionIcon>
              )}
            </Box>
          ))}
        </Box>
      </LoadState>
      <ConfirmModal
        opened={Boolean(deleting)}
        title='Fshi dokumentin'
        submitLabel='Fshi'
        message={`Të fshihet «${deleting?.name ?? ''}»? Mund ta rikthesh nga Koshi brenda 30 ditëve.`}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })
        }
      />
    </Panel>
  );
};

export default ProductDocumentsPanel;
