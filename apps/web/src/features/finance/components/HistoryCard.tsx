import { IconHistory } from '@tabler/icons-react';
import {
  HistoryTimeline,
  LoadState,
  Panel,
  PersonAvatar,
} from '@/components/common';
import { HISTORY_SHOWN } from '@/config';
import { formatDayLabel } from '@/utils';
import type { ContractHistoryEntry } from '../api/types';

/** Albanian line for each audit action (rule A-8). */
const ACTION_TEXT: Record<string, string> = {
  'contract.created': 'Kontrata u krijua',
  'contract.updated': 'Kontrata u ndryshua',
  'contract.plan': 'Plani i pagesave u ndryshua',
  'contract.cancelled': 'Kontrata u anulua',
  'annex.created': 'U shtua një aneks',
  'installment.expected': 'Data e pritur u ndryshua',
  'installment.ready': 'Kësti u bë gati për faturim',
  'installment.faturo': 'Kësti u dërgua te Erza për faturim',
  'invoice.created': 'Fatura u ruajt',
  'invoice.prodata_no': 'Numri i Pro-Data-s u ndryshua',
  'invoice.cancelled': 'Fatura u anulua',
  'receipt.created': 'U shënua një pagesë',
  'receipt.loose': 'U shënua një pagesë pa faturë',
  'receipt.cancelled': 'Pagesa u anulua',
  'bill.created': 'Fatura u ruajt dhe u kontrollua',
  'bill.contested': 'Fatura u kontestua: kalon tolerancën',
  'bill.updated': 'Fatura u ndryshua',
  'bill.note': 'Shënimi i Erzës u ruajt',
  'bill.accept_difference': 'Pronari e pranoi diferencën',
  'bill.request_credit_note': 'Pronari kërkoi notë kreditore',
  'bill.cancelled': 'Fatura u anulua',
  'credit_note.created': 'U shtua një notë kreditore',
  'credit_note.cancelled': 'Nota kreditore u anulua',
  'supplier.created': 'Furnitori u shtua',
  'supplier.updated': 'Të dhënat e furnitorit u ndryshuan',
  'bank_account.created': 'U shtua një llogari bankare',
  'bank_account.verified': 'Llogaria bankare u verifikua',
  'bank_account.cancelled': 'Llogaria bankare u hoq',
  'supplier_payment.created': 'U shënua një pagesë',
  'supplier_payment.cancelled': 'Pagesa u anulua',
};

/**
 * "Historiku": who did what, with the hour. Nothing is deleted. The same
 * look as every other history in the app (projects, stock): the shared
 * timeline in a Panel, the person's avatar on the line, the first 10 then
 * "Shfaq të gjitha". Entries keep the order they come in.
 */
const HistoryCard = ({
  entries,
  loading,
}: {
  entries: ContractHistoryEntry[];
  loading: boolean;
}) => (
  <Panel title='Historiku' compact>
    <LoadState
      loading={loading}
      empty={entries.length === 0 && 'Asnjë ndryshim ende.'}
    >
      <HistoryTimeline
        compact
        fold={HISTORY_SHOWN}
        items={entries.map((h) => ({
          key: h.id,
          date: h.at,
          icon: IconHistory,
          media: h.actor ? (
            <PersonAvatar
              person={{ id: h.actor.id, fullName: h.actor.name ?? '' }}
              size={32}
            />
          ) : undefined,
          title: ACTION_TEXT[h.action] ?? h.action,
          subtitle: [h.actor?.name ?? 'Sistemi', h.note]
            .filter(Boolean)
            .join(' · '),
          dateLabel: formatDayLabel(h.at, { time: true }),
        }))}
      />
    </LoadState>
  </Panel>
);

export default HistoryCard;
