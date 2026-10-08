import { useMemo } from 'react';
import { useFieldProcess } from '@/api/queries';
import type { FieldPhaseKey, FieldPhaseTemplate } from '@/interfaces';

/**
 * The field process template (GET /field/process), by phase: goal, who,
 * equipment, sub-phases, checks, report fields, risks. `phase(key)` is
 * undefined until it loads.
 */
export function useFieldTemplate() {
  const { data, isLoading, isError } = useFieldProcess();
  const byKey = useMemo(
    () =>
      new Map<FieldPhaseKey, FieldPhaseTemplate>(
        (data?.phases ?? []).map((p) => [p.key, p]),
      ),
    [data],
  );
  return {
    loading: isLoading,
    failed: isError,
    phase: (key: FieldPhaseKey) => byKey.get(key),
  };
}
