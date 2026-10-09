import {
  ActionIcon,
  Box,
  Button,
  Drawer,
  Group,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import {
  IconBan,
  IconCash,
  IconPencil,
  IconRotate,
  IconTrash,
} from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { useDeletePayment, useSetInvoiceCancelled } from '@/api/queries';
import {
  Card,
  ConfirmModal,
  SectionLabel,
  StatusPill,
} from '@/components/common';
import { INVOICE_STATUS_LOOKS, PAYMENT_METHOD_LABELS } from '@/config';
import { useIsMobile } from '@/hooks';
import { InvoiceStatus, type IInvoice } from '@/interfaces';
import { formatDate, formatEur, pluralize } from '@/utils';

type InvoiceDrawerProps = {
  /** The open invoice; null keeps the drawer closed. */
  invoice: IInvoice | null;
  onClose: () => void;
  onEdit: (invoice: IInvoice) => void;
  onAddPayment: (invoice: IInvoice) => void;
  onDelete: (invoice: IInvoice) => void;
};

type Payment = IInvoice['payments'][number];

/** What waits for a "yes": deleting a payment, or cancelling the invoice. */
type Confirming = { kind: 'payment'; payment: Payment } | { kind: 'cancel' };

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <Box className='min-w-0'>
    <Text className='text-xs text-secondary'>{label}</Text>
    <Text className='truncate text-sm font-semibold text-default'>
      {children}
    </Text>
  </Box>
);

// One invoice: its amounts, its payments, and what can be done with it.
const InvoiceDrawer = ({
  invoice,
  onClose,
  onEdit,
  onAddPayment,
  onDelete,
}: InvoiceDrawerProps) => {
  const isMobile = useIsMobile();
  const setCancelled = useSetInvoiceCancelled();
  const deletePayment = useDeletePayment();
  const [confirming, setConfirming] = useState<Confirming | null>(null);
  const closeConfirm = () => setConfirming(null);

  const cancelled = invoice?.status === InvoiceStatus.CANCELLED;
  const canPay = invoice && !cancelled && invoice.balanceEur > 0;

  return (
    <Drawer
      opened={Boolean(invoice)}
      onClose={onClose}
      position='right'
      size={isMobile ? '100%' : 'md'}
      title={invoice ? `Fatura ${invoice.number}` : ''}
    >
      {invoice && (
        <Box className='flex flex-col gap-5'>
          <Box>
            <Title order={4} className='text-default'>
              {invoice.project.title}
            </Title>
            <Text className='text-sm text-secondary'>
              {invoice.project.partner.name}
            </Text>
            <Group gap='xs' mt='sm'>
              <StatusPill
                look={INVOICE_STATUS_LOOKS[invoice.status]}
                size='sm'
              />
              {invoice.daysOverdue > 0 && (
                <Text className='text-xs font-medium text-danger-fg'>
                  {pluralize(invoice.daysOverdue, 'ditë', 'ditë')} me vonesë
                </Text>
              )}
            </Group>
          </Box>

          <Card
            muted
            padding='none'
            className='grid grid-cols-2 gap-x-4 gap-y-3 p-4'
          >
            <Fact label='Shuma'>{formatEur(invoice.amountEur)}</Fact>
            <Fact label='Paguar'>{formatEur(invoice.paidEur)}</Fact>
            <Fact label='Mbetet'>{formatEur(invoice.balanceEur)}</Fact>
            <Fact label='Afati'>
              {formatDate(invoice.dueDate, 'd MMM yyyy')}
            </Fact>
            <Fact label='Lëshuar më'>
              {formatDate(invoice.issuedAt, 'd MMM yyyy')}
            </Fact>
            <Fact label='Krijuar nga'>
              {invoice.createdBy?.fullName ?? '–'}
            </Fact>
          </Card>

          {invoice.description && (
            <Text className='whitespace-pre-line text-sm text-default'>
              {invoice.description}
            </Text>
          )}

          <Group gap='xs'>
            {canPay && (
              <Button
                leftSection={<IconCash size={16} />}
                onClick={() => onAddPayment(invoice)}
              >
                Shto pagesë
              </Button>
            )}
            {!cancelled && (
              <Button
                variant='default'
                leftSection={<IconPencil size={16} />}
                onClick={() => onEdit(invoice)}
              >
                Ndrysho
              </Button>
            )}
            <Button
              variant='default'
              leftSection={
                cancelled ? <IconRotate size={16} /> : <IconBan size={16} />
              }
              loading={setCancelled.isPending}
              // Reopening is harmless; cancelling asks first.
              onClick={() =>
                cancelled
                  ? setCancelled.mutate({ id: invoice.id, cancelled: false })
                  : setConfirming({ kind: 'cancel' })
              }
            >
              {cancelled ? 'Rihape' : 'Anulo faturën'}
            </Button>
            {invoice.payments.length === 0 && (
              <Button
                variant='subtle'
                color='danger'
                leftSection={<IconTrash size={16} />}
                onClick={() => onDelete(invoice)}
              >
                Fshi
              </Button>
            )}
          </Group>

          <Box>
            <SectionLabel>Pagesat</SectionLabel>
            {invoice.payments.length === 0 ? (
              <Text className='text-sm text-secondary'>Asnjë pagesë ende.</Text>
            ) : (
              <Card
                padding='none'
                className='flex flex-col divide-y divide-line'
              >
                {invoice.payments.map((p) => (
                  <Box
                    key={p.id}
                    className='flex items-center justify-between gap-3 px-3 py-2.5'
                  >
                    <Box className='min-w-0'>
                      <Text className='text-sm font-semibold text-default'>
                        {formatEur(p.amountEur)}
                      </Text>
                      <Text className='truncate text-xs text-secondary'>
                        {formatDate(p.paidAt, 'd MMM yyyy')} ·{' '}
                        {PAYMENT_METHOD_LABELS[p.method]}
                        {p.note && ` · ${p.note}`}
                      </Text>
                    </Box>
                    <Tooltip label='Fshi pagesën'>
                      <ActionIcon
                        variant='subtle'
                        color='neutral'
                        aria-label={`Fshi pagesën ${formatEur(p.amountEur)}`}
                        loading={
                          deletePayment.isPending &&
                          deletePayment.variables === p.id
                        }
                        onClick={() =>
                          setConfirming({ kind: 'payment', payment: p })
                        }
                      >
                        <IconTrash size={16} />
                      </ActionIcon>
                    </Tooltip>
                  </Box>
                ))}
              </Card>
            )}
          </Box>
        </Box>
      )}

      <ConfirmModal
        opened={confirming?.kind === 'cancel'}
        title='Anulo faturën'
        message={`Të anulohet fatura ${invoice?.number ?? ''}? Ajo nuk llogaritet më në shumat e projektit. Mund ta rihapësh më vonë me «Rihape».`}
        confirmLabel='Po, anuloje faturën'
        cancelLabel='Jo, kthehu'
        loading={setCancelled.isPending}
        onClose={closeConfirm}
        onConfirm={() =>
          invoice &&
          setCancelled.mutate(
            { id: invoice.id, cancelled: true },
            { onSettled: closeConfirm },
          )
        }
      />
      <ConfirmModal
        opened={confirming?.kind === 'payment'}
        title='Fshi pagesën'
        message={
          confirming?.kind === 'payment'
            ? `Të fshihet pagesa prej ${formatEur(confirming.payment.amountEur)} më ${formatDate(confirming.payment.paidAt, 'd MMM yyyy')}? Mund ta rikthesh nga Koshi brenda 30 ditëve.`
            : ''
        }
        confirmLabel='Po, fshije'
        loading={deletePayment.isPending}
        onClose={closeConfirm}
        onConfirm={() =>
          confirming?.kind === 'payment' &&
          deletePayment.mutate(confirming.payment.id, {
            onSettled: closeConfirm,
          })
        }
      />
    </Drawer>
  );
};

export default InvoiceDrawer;
