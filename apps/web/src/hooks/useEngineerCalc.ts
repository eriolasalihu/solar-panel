import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useEngineerProjects, useSolarCatalog } from '@/api/queries';
import { CALC_EXAMPLE, ENGINEER_LOAD_ERRORS } from '@/config';
import type {
  ICityYield,
  ISolarCalcInput,
  SolarCalculationPayload,
} from '@/interfaces';
import { calcInputSchema, type CalcInputFormValues } from '@/schema';
import { calculateSystem, parseDecimal } from '@/utils';
import { useCalcActions } from './useCalcActions';
import { useCalcParams } from './useCalcParams';
import { useEngineerProjectParam } from './useEngineerProjectParam';

/** The six inputs (numbers parsed), once step 1 is valid. */
type CalcFacts = Omit<ISolarCalcInput, 'panelId' | 'inverterId'> &
  Pick<CalcInputFormValues, 'client' | 'city' | 'roofType'>;

const toFacts = (
  v: CalcInputFormValues,
  cityYields: ICityYield[],
): CalcFacts => ({
  client: v.client.trim(),
  city: v.city,
  roofType: v.roofType,
  annualKwh: parseDecimal(v.annualKwh) ?? 0,
  cityYield: cityYields.find((c) => c.city === v.city)?.yield ?? 0,
  roofAreaM2: parseDecimal(v.roofAreaM2) ?? 0,
  distanceM: parseDecimal(v.distanceM) ?? 0,
});

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * "Kalkulo" in two steps: the six inputs (the PDF's example numbers to
 * start with, or the client from `?project=`), then the result, where
 * the panel and inverter can be changed and everything recalculates at
 * once on the phone. The offer and the reservation save it on the server.
 */
export function useEngineerCalc() {
  const settings = useCalcParams();
  const catalog = useSolarCatalog();
  const { data: projects = [] } = useEngineerProjects();
  const { projectId } = useEngineerProjectParam();
  const [facts, setFacts] = useState<CalcFacts | null>(null);
  const [panelId, setPanelId] = useState<number | null>(null);
  // Null: the smallest inverter in stock that is big enough.
  const [inverterId, setInverterId] = useState<number | null>(null);
  const params = settings.settings?.params;
  const cityYields = settings.settings?.cityYields ?? [];

  const form = useForm<CalcInputFormValues>({
    resolver: zodResolver(calcInputSchema),
    defaultValues: CALC_EXAMPLE,
  });

  // Opened for a project ("Hap ofertën"): its client goes in.
  const preset = projects.find((p) => p.id === projectId);
  const { setValue } = form;
  useEffect(() => {
    if (preset) setValue('client', preset.name);
  }, [preset, setValue]);

  const result = useMemo(
    () =>
      facts && catalog.data && params
        ? calculateSystem(
            { ...facts, panelId, inverterId },
            params,
            catalog.data,
          )
        : null,
    [facts, panelId, inverterId, params, catalog.data],
  );

  // The project the client is: the one opened, else the one of that name.
  const project = facts
    ? preset && sameName(preset.name, facts.client)
      ? preset
      : projects.find((p) => !p.finished && sameName(p.name, facts.client))
    : undefined;

  // What the server saves: the inputs with the panel and inverter as shown.
  const draft: Omit<SolarCalculationPayload, 'projectId'> | null =
    facts && result
      ? {
          clientName: facts.client,
          city: facts.city,
          roofType: facts.roofType,
          input: {
            annualKwh: facts.annualKwh,
            cityYield: facts.cityYield,
            roofAreaM2: facts.roofAreaM2,
            distanceM: facts.distanceM,
            panelId: result.panel?.id ?? null,
            inverterId: result.inverter?.id ?? null,
          },
        }
      : null;
  const actions = useCalcActions(draft, project);

  return {
    form,
    /** Sends step 1; `facts` is set from then on (step 2). */
    calculate: form.handleSubmit((v) => setFacts(toFacts(v, cityYields))),
    back: () => setFacts(null),
    /** The six inputs as numbers; null while on step 1. */
    facts,
    result,
    params,
    cityYields,
    catalog: catalog.data,
    /** Step 1 waits for both the stock's panels and the team's settings. */
    loading: catalog.isLoading || settings.loading,
    loadError: catalog.isError
      ? ENGINEER_LOAD_ERRORS.catalog
      : settings.failed
        ? ENGINEER_LOAD_ERRORS.settings
        : null,
    clientOptions: projects.filter((p) => !p.finished).map((p) => p.name),
    /** Open projects, for "Rezervo materialin" when the client has none. */
    projects,
    project,
    panelId: result?.panel.id ?? null,
    setPanelId,
    inverterId,
    setInverterId,
    actions,
  };
}
