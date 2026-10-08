import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useDecideDamageReport } from '@/api/queries';
import { DAMAGE_DECISIONS, DAMAGE_STATUS_LOOKS, toneToMantine } from '@/config';
import type { IDamageReport } from '@/interfaces';
import { damageDecisionSchema, type DamageDecisionFormValues } from '@/schema';

const EMPTY: DamageDecisionFormValues = { decision: '', note: '' };

/**
 * "Vendos" for a waiting report: one of three choices, each saying what
 * happens to the stock; returning or writing off needs a note (it goes
 * into the stock history). The reporter is notified either way.
 */
export function useDamageDecision(report: IDamageReport) {
  const decide = useDecideDamageReport();
  const form = useForm<DamageDecisionFormValues>({
    resolver: zodResolver(damageDecisionSchema),
    defaultValues: EMPTY,
  });
  const { reset, watch, handleSubmit } = form;

  useEffect(() => {
    reset(EMPTY);
  }, [report.id, reset]);

  const chosen = DAMAGE_DECISIONS.find((d) => d.value === watch('decision'));
  const affects = report.affectsStock;
  const look = chosen && DAMAGE_STATUS_LOOKS[chosen.value];

  const options = DAMAGE_DECISIONS.map((d) => ({
    value: d.value,
    label: DAMAGE_STATUS_LOOKS[d.value].label,
    description: affects ? d.stock : d.away,
    icon: DAMAGE_STATUS_LOOKS[d.value].icon,
    tone: DAMAGE_STATUS_LOOKS[d.value].tone,
  }));

  const summary =
    chosen && look
      ? `${look.label}: ${affects ? chosen.stock : chosen.away} ${report.reportedBy.fullName} do të njoftohet.`
      : 'Zgjidhni çka do të bëhet me mallin e dëmtuar.';

  const submit = handleSubmit(
    (v) =>
      v.decision !== '' &&
      decide.mutate({
        id: report.id,
        payload: { decision: v.decision, note: v.note.trim() || null },
      }),
  );

  return {
    form,
    options,
    chosen,
    summary,
    submitLabel: look ? `Ruaj: ${look.label}` : 'Ruaj vendimin',
    submitColor: look ? toneToMantine(look.tone) : undefined,
    submit,
    saving: decide.isPending,
  };
}
