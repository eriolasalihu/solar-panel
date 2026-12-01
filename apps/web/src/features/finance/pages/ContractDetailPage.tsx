import { Anchor, Box, Button, FileButton, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconCash,
  IconCircleCheck,
  IconClock,
  IconFileInvoice,
  IconDownload,
  IconFileText,
  IconPlus,
  IconUpload,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  Card,
  DayInput,
  DpPageHeader,
  EmptyState,
  LoadState,
  SectionHeader,
  StatCard,
  StatusPill,
} from '@/components/common';
import { apiFileUrl } from '@/utils';
import type { Contract, Installment } from '../api/types';
import AnnexModal from '../components/AnnexModal';
import { ContractGuaranteesCard } from '../components/ContractGuarantees';
import HistoryCard from '../components/HistoryCard';
import NewInvoiceModal from '../components/NewInvoiceModal';
import { shareText, signalSourceText } from '../components/text';
import { Bar, InstallmentPill, Money } from '../components/ui';
import { TABLE_TD, TABLE_TH } from '../components/tableStyles';
import {
  CONTRACT_STATUS,
  CONTRACT_TYPE,
  formatBp,
  formatCents,
  formatFinanceDate,
  lookOf,
  SIGNAL,
} from '../format';
import { useFinanceCan } from '../hooks/useFinanceCan';
import {
  useContract,
  useContractHistory,
  useDocumentsFor,
  useFaturo,
  useFinanceStatus,
  useLinkDocument,
  useMarkReady,
  useSetExpected,
  useUploadFinanceDocument,
} from '../queries';

const FINANCE_TAB = '/finance?tab=kontratat';

/** Kontrata · detaj (8.7, page 14). */
const ContractDetailPage = () => {
  const { id } = useParams();
  const contractId = Number(id);
  const { data: status, isLoading: statusLoading } = useFinanceStatus();
  const { data, isLoading, error } = useContract(
    Number.isInteger(contractId) ? contractId : null,
  );
  if (!statusLoading && !status?.enabled) {
    return <Navigate to='/finance' replace />;
  }
  return (
    <LoadState
      loading={isLoading || statusLoading}
      error={error ? 'Kontrata nuk u gjet ose nuk u ngarkua.' : null}
      empty={null}
      rows={5}
    >
      {data && <Detail contract={data} />}
    </LoadState>
  );
};

const Detail = ({ contract: c }: { contract: Contract }) => {
  const can = useFinanceCan();
  const [annexOpen, setAnnexOpen] = useState(false);
  const { data: docs = [] } = useDocumentsFor('FinanceContract', c.id);
  // The newest signed contract on file (documents come newest first).
  const signed = docs.find((d) => d.type === 'CONTRACT');
  const isClient = c.type === 'CLIENT';
  const invoicedRatio = c.grossWithAnnexesCents
    ? c.invoicedCents / c.grossWithAnnexesCents
    : 0;
  const annexNet = c.netWithAnnexesCents - c.netCents;
  const ready = c.installments.filter((k) => k.status === 'gati').length;
  return (
    <Box className='flex flex-col gap-5'>
      <Box>
        <Button
          component={Link}
          to={FINANCE_TAB}
          variant='default'
          size='compact-sm'
          leftSection={<IconArrowLeft size={16} />}
          className='mb-3'
        >
          Kontratat
        </Button>
        <DpPageHeader
          title={`${c.number}${c.project ? ` · ${c.project.title}` : ''}`}
          description={`${CONTRACT_TYPE[c.type] ?? c.type} · ${c.partner?.name ?? c.supplier?.name ?? ''}`}
          aside={
            <StatusPill look={lookOf(CONTRACT_STATUS, c.status)} size='sm' />
          }
          action={
            <>
              {can.writeContracts && (
                <Button
                  variant='default'
                  leftSection={<IconPlus size={16} />}
                  onClick={() => setAnnexOpen(true)}
                >
                  Shto aneks
                </Button>
              )}
              {signed && (
                <Button
                  component='a'
                  href={apiFileUrl(signed.downloadUrl)}
                  variant='light'
                  leftSection={<IconDownload size={16} />}
                >
                  Kontrata e nënshkruar
                </Button>
              )}
            </>
          }
        />
      </Box>
      <AnnexModal
        contract={c}
        opened={annexOpen}
        onClose={() => setAnnexOpen(false)}
      />

      <Box className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        <StatCard
          layout='tile'
          tone='primary'
          icon={IconFileText}
          label='Vlera e kontratës (neto)'
          value={formatCents(c.netWithAnnexesCents)}
          note={
            annexNet
              ? `${formatCents(c.netCents)} + anekset ${formatCents(annexNet)}`
              : `Me TVSH ${formatCents(c.grossWithAnnexesCents)}`
          }
        />
        {isClient && (
          <>
            <StatCard
              layout='tile'
              tone='info'
              icon={IconFileInvoice}
              label='Faturuar'
              value={formatCents(c.invoicedCents)}
              note={`${(invoicedRatio * 100).toFixed(1)}% e kontratës, me TVSH`}
            />
            <StatCard
              layout='tile'
              tone='success'
              icon={IconCash}
              label='Arkëtuar'
              value={formatCents(c.receivedCents)}
              note={`${c.paidInstallments} ${c.paidInstallments === 1 ? 'këst i paguar' : 'këste të paguara'}`}
            />
            <StatCard
              layout='tile'
              tone='warning'
              icon={IconClock}
              label='Ende pa faturuar'
              value={formatCents(c.notInvoicedCents)}
              note={ready ? `${ready} gati për faturim` : 'Me TVSH'}
            />
          </>
        )}
      </Box>

      {isClient && <Plan contract={c} ratio={invoicedRatio} />}

      <Box className='grid gap-5 lg:grid-cols-2'>
        <Terms contract={c} />
        <Documents contract={c} />
      </Box>

      <ContractGuaranteesCard contractId={c.id} contractNumber={c.number} />

      <History contractId={c.id} />
    </Box>
  );
};

// ---------- Plani i pagesave ----------

const Plan = ({
  contract: c,
  ratio,
}: {
  contract: Contract;
  ratio: number;
}) => {
  const can = useFinanceCan();
  const faturo = useFaturo();
  const markReady = useMarkReady();
  const setExpected = useSetExpected();
  const [adding, setAdding] = useState<number | null>(null);
  const th = TABLE_TH;
  const td = TABLE_TD;

  const signal = (k: Installment) => {
    const source = signalSourceText(k.readySource);
    const what =
      k.signal === 'PHASE' && k.phaseRef
        ? signalSourceText(k.phaseRef)
        : (SIGNAL[k.signal] ?? k.signal);
    return (
      <Box>
        <Text className='text-sub font-semibold text-default'>{what}</Text>
        {k.readyAt && (
          <Text className='text-caption text-secondary'>
            erdhi më {formatFinanceDate(k.readyAt.slice(0, 10), false)}
            {source && k.signal !== 'SIGNING' ? ` · ${source}` : ''}
          </Text>
        )}
      </Box>
    );
  };

  return (
    <Card padding='lg'>
      <SectionHeader
        title='Plani i pagesave'
        description='Këstet duhet të japin saktësisht vlerën e kontratës. Fatura nuk mund ta kalojë këstin.'
        order={3}
        size='sm'
        className='mb-3'
        action={
          <StatusPill
            size='sm'
            look={
              c.planOk
                ? {
                    label: '100% · përputhet me kontratën',
                    tone: 'success',
                    icon: IconCircleCheck,
                  }
                : {
                    label: c.planProblems.length
                      ? 'Plani nuk përputhet me kontratën'
                      : 'Pa plan',
                    tone: 'danger',
                    icon: IconAlertTriangle,
                  }
            }
          />
        }
      />
      {c.installments.length === 0 ? (
        <EmptyState compact>Kjo kontratë nuk ka ende këste.</EmptyState>
      ) : (
        <Box className='overflow-x-auto'>
          <table className='w-full min-w-[920px] border-collapse'>
            <thead>
              <tr className='border-b border-line'>
                <th className={th}>Kësti</th>
                <th className={th}>Pjesa</th>
                <th className={`${th} text-right`}>Shuma me TVSH</th>
                <th className={th}>Sinjali</th>
                <th className={th}>Data e pritur</th>
                <th className={th}>Statusi</th>
                <th className={th}>Fatura</th>
              </tr>
            </thead>
            <tbody>
              {c.installments.map((k) => (
                <tr
                  key={k.id}
                  className={`border-b border-line ${k.status === 'gati' ? 'bg-success-soft' : ''}`}
                >
                  <td className={`${td} font-bold text-default`}>{k.label}</td>
                  <td className={td}>{shareText(k.shareBp)}</td>
                  <td className={`${td} text-right`}>
                    <Money cents={k.amountGrossCents} strong />
                  </td>
                  <td className={td}>{signal(k)}</td>
                  <td className={`${td} min-w-[150px]`}>
                    {can.writeContracts && k.status !== 'paguar' ? (
                      <DayInput
                        clearable
                        placeholder='—'
                        aria-label={`Data e pritur për ${k.label}`}
                        value={k.expectedOn}
                        onChange={(v) =>
                          setExpected.mutate({
                            installmentId: k.id,
                            expectedOn: v,
                          })
                        }
                      />
                    ) : (
                      formatFinanceDate(k.expectedOn, false)
                    )}
                  </td>
                  <td className={td}>
                    <Box className='flex flex-col items-start gap-1.5'>
                      <InstallmentPill status={k.status} />
                      {k.status === 'gati' && can.faturo && (
                        <Button
                          size='compact-sm'
                          loading={
                            faturo.isPending && faturo.variables === k.id
                          }
                          onClick={() => faturo.mutate(k.id)}
                        >
                          Faturo
                        </Button>
                      )}
                      {k.status === 'planifikuar' &&
                        can.markReady &&
                        k.signal === 'MANUAL' && (
                          <Button
                            size='compact-xs'
                            variant='light'
                            loading={
                              markReady.isPending &&
                              markReady.variables === k.id
                            }
                            onClick={() => markReady.mutate(k.id)}
                          >
                            Shëno gati
                          </Button>
                        )}
                      {k.status === 'per_faturim' && can.writeInvoices && (
                        <Button
                          size='compact-xs'
                          onClick={() => setAdding(k.id)}
                        >
                          Shto faturën nga Pro-Data
                        </Button>
                      )}
                    </Box>
                  </td>
                  <td className={td}>
                    {k.invoices.length === 0
                      ? '—'
                      : k.invoices.map((i) => (
                          <Text key={i.id} className='text-sub text-default'>
                            {i.prodataNo ?? 'pa numër'}{' '}
                            <span className='text-caption text-secondary'>
                              · {formatFinanceDate(i.issuedOn, false)}
                            </span>
                          </Text>
                        ))}
                  </td>
                </tr>
              ))}
              <tr className='bg-surface-muted'>
                <td className={`${td} font-bold text-default`}>Gjithsej</td>
                <td className={td}>
                  {shareText(
                    c.installments.reduce((a, k) => a + (k.shareBp ?? 0), 0),
                  )}
                </td>
                <td className={`${td} text-right`}>
                  <Money cents={c.grossWithAnnexesCents} strong />
                </td>
                <td className={td} colSpan={3} />
                <td className={td}>
                  <Bar
                    ratio={ratio}
                    label={`Faturuar ${(ratio * 100).toFixed(1)}%`}
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </Box>
      )}
      <NewInvoiceModal
        opened={adding != null}
        installmentId={adding}
        onClose={() => setAdding(null)}
      />
    </Card>
  );
};

// ---------- Kushtet kryesore ----------

const Terms = ({ contract: c }: { contract: Contract }) => {
  const rows: [string, string][] = [
    [
      c.type === 'CLIENT' ? 'Klienti' : 'Pala',
      c.partner?.name ?? c.supplier?.name ?? '—',
    ],
    ['Nënshkruar', formatFinanceDate(c.signedOn)],
    ['Skadon', formatFinanceDate(c.endsOn)],
    ['TVSH', formatBp(c.vatBp)],
    ['Vlera me TVSH', formatCents(c.grossWithAnnexesCents)],
  ];
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Kushtet kryesore'
        order={3}
        size='sm'
        className='mb-2'
      />
      <Box className='divide-y divide-line'>
        {rows.map(([label, value]) => (
          <Box key={label} className='flex justify-between gap-3 py-2 text-sub'>
            <span className='text-secondary'>{label}</span>
            <span className='font-semibold text-default'>{value}</span>
          </Box>
        ))}
      </Box>
      {c.annexes.length > 0 && (
        <Box className='mt-3'>
          <Text className='mb-1 text-caption font-semibold text-secondary'>
            Anekset
          </Text>
          {c.annexes.map((a) => (
            <Text key={a.id} className='text-sub text-default'>
              Aneks {a.no} · {formatCents(a.netChangeCents)} neto ·{' '}
              {formatFinanceDate(a.signedOn)}
              {a.note ? ` · ${a.note}` : ''}
            </Text>
          ))}
        </Box>
      )}
      {c.terms && (
        <Text className='mt-3 whitespace-pre-line text-sub text-default'>
          {c.terms}
        </Text>
      )}
    </Card>
  );
};

// ---------- Dokumentet ----------

const Documents = ({ contract: c }: { contract: Contract }) => {
  const can = useFinanceCan();
  const { data: docs = [] } = useDocumentsFor('FinanceContract', c.id);
  const upload = useUploadFinanceDocument();
  const link = useLinkDocument();
  const onFile = async (file: File | null) => {
    if (!file) return;
    const doc = await upload.mutateAsync({
      file,
      type: 'CONTRACT',
      docDate: c.signedOn ?? undefined,
      projectId: c.project?.id,
      partnerId: c.partner?.id,
    });
    link.mutate({ id: doc.id, recordType: 'FinanceContract', recordId: c.id });
  };
  return (
    <Card padding='lg'>
      <SectionHeader
        title='Dokumentet'
        order={3}
        size='sm'
        className='mb-2'
        action={
          can.writeInvoices ? (
            <FileButton
              onChange={(f) => void onFile(f)}
              accept='application/pdf,image/*'
            >
              {(props) => (
                <Button
                  {...props}
                  variant='default'
                  size='compact-sm'
                  leftSection={<IconUpload size={16} />}
                  loading={upload.isPending || link.isPending}
                >
                  Ngarko
                </Button>
              )}
            </FileButton>
          ) : null
        }
      />
      {docs.length === 0 ? (
        <EmptyState compact>
          Mungon kontrata e nënshkruar. Ngarkoje që të mos dalë te «Mungojnë».
        </EmptyState>
      ) : (
        <Box className='divide-y divide-line'>
          {docs.map((d) => (
            <Box key={d.id} className='flex items-center gap-3 py-2'>
              <IconFileText
                size={18}
                aria-hidden
                className='shrink-0 text-secondary'
              />
              <Box className='min-w-0 flex-1'>
                <Text className='truncate text-sub font-semibold text-default'>
                  {d.fileName}
                </Text>
                <Text className='text-caption text-secondary'>
                  {formatFinanceDate(d.createdAt.slice(0, 10))}
                </Text>
              </Box>
              <Anchor
                href={apiFileUrl(d.url)}
                target='_blank'
                rel='noreferrer'
                className='text-sub'
              >
                Hap
              </Anchor>
            </Box>
          ))}
        </Box>
      )}
    </Card>
  );
};

const History = ({ contractId }: { contractId: number }) => {
  const { data = [], isLoading } = useContractHistory(contractId);
  return <HistoryCard entries={data} loading={isLoading} />;
};

export default ContractDetailPage;
