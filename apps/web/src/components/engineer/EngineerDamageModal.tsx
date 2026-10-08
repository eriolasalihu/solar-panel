import { useEngineerProjects, useEngineerStock } from '@/api/queries';
import { DamageReportModal } from '@/components/stock';
import { ENGINEER_BUTTON } from '@/config';
import { ProductCategory, type DamageLocation } from '@/interfaces';
import { freeOf } from '@/utils';

type EngineerDamageModalProps = {
  opened: boolean;
  onClose: () => void;
  /** "Terreni": the project the engineer is on, and "Në objekt". */
  projectId?: number;
  location?: DamageLocation;
};

/**
 * "Raporto mall të dëmtuar" from the Inxhinieri screens: the same report
 * as in the stock workspace, with the engineer's items and projects.
 */
const EngineerDamageModal = ({
  opened,
  onClose,
  projectId,
  location,
}: EngineerDamageModalProps) => {
  const stock = useEngineerStock();
  const { data: projects = [] } = useEngineerProjects();

  return (
    <DamageReportModal
      opened={opened}
      onClose={onClose}
      projectId={projectId}
      location={location}
      submitColor={ENGINEER_BUTTON.ink.color}
      productsLoading={stock.isLoading}
      products={(stock.data?.items ?? []).map((item) => ({
        id: item.id,
        name: item.name,
        unit: item.unit,
        imageUrl: item.imageUrl,
        imageCredit: item.imageCredit,
        category: item.kind && ProductCategory[item.kind],
        free: freeOf(item),
      }))}
      projects={projects
        .filter((p) => !p.finished || p.id === projectId)
        .map((p) => ({ id: p.id, name: p.name }))}
    />
  );
};

export default EngineerDamageModal;
