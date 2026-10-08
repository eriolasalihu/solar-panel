import { useCalcSettings, useSaveCalcSettings } from '@/api/queries';
import { DEFAULT_CALC_PARAMS, DEFAULT_CITY_YIELDS } from '@/config';
import type { ICalcParams, ICalcSettings } from '@/interfaces';

const KEYS = Object.keys(DEFAULT_CALC_PARAMS) as (keyof ICalcParams)[];

const sameAsDefaults = ({ params, cityYields }: ICalcSettings) =>
  KEYS.every((key) => params[key] === DEFAULT_CALC_PARAMS[key]) &&
  cityYields.length === DEFAULT_CITY_YIELDS.length &&
  DEFAULT_CITY_YIELDS.every(
    (c, i) =>
      cityYields[i]?.city === c.city && cityYields[i]?.yield === c.yield,
  );

/**
 * "Cilësimet": the numbers the team sets once (ratios, prices, margin,
 * the cities' yields), kept on the server so every phone calculates the
 * same. Saving keeps the cities and the cable/mounting items as they are.
 */
export function useCalcParams() {
  const { data: settings, isLoading, isError } = useCalcSettings();
  const save = useSaveCalcSettings();

  const put = (
    change: Partial<Pick<ICalcSettings, 'params' | 'cityYields'>>,
    onSuccess?: () => void,
  ) => {
    if (!settings) return;
    save.mutate(
      {
        params: change.params ?? settings.params,
        cityYields: change.cityYields ?? settings.cityYields,
        cableProductId: settings.cableProductId,
        mountingProductId: settings.mountingProductId,
      },
      { onSuccess },
    );
  };

  return {
    settings,
    loading: isLoading,
    failed: isError,
    save: (params: ICalcParams, onSuccess?: () => void) =>
      put({ params }, onSuccess),
    /** Brings back the starting numbers and the cities' table. */
    resetDefaults: () =>
      put({ params: DEFAULT_CALC_PARAMS, cityYields: DEFAULT_CITY_YIELDS }),
    saving: save.isPending,
    isDefault: settings ? sameAsDefaults(settings) : true,
  };
}
