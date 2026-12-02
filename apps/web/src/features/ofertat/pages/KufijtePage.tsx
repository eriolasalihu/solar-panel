import { useLocation } from 'react-router-dom';
import {
  CatalogTab,
  CommercialLimitsTab,
  OfertatGate,
  OfertatShell,
  RecipesTab,
  TechnicalLimitsTab,
} from '../components';
import { OFERTAT_PATHS } from '../routes';

const TITLES: Record<string, string> = {
  [OFERTAT_PATHS.LIMITS]: 'Kufijtë e rojës',
  [OFERTAT_PATHS.LIMITS_TECHNICAL]: 'Kufijtë e rojës',
  [OFERTAT_PATHS.RECIPES]: 'Recetat',
  [OFERTAT_PATHS.CATALOG]: 'Katalogu',
};

/** "Kufijtë e rojës" and its four sub-tabs (8.8), one per address. */
const KufijtePage = () => {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/$/, '');
  const Content =
    path === OFERTAT_PATHS.LIMITS_TECHNICAL
      ? TechnicalLimitsTab
      : path === OFERTAT_PATHS.RECIPES
        ? RecipesTab
        : path === OFERTAT_PATHS.CATALOG
          ? CatalogTab
          : CommercialLimitsTab;
  return (
    <OfertatGate>
      <OfertatShell title={TITLES[path] ?? 'Kufijtë e rojës'}>
        <Content />
      </OfertatShell>
    </OfertatGate>
  );
};

export default KufijtePage;
