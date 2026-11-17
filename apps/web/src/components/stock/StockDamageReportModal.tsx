import { useProjects, useShipments, useStockProducts } from '@/api/queries';
import { DealOutcome, ShipmentStatus } from '@/interfaces';
import { DamageReportModal } from '@/components/stock';

type StockDamageReportModalProps = {
  opened: boolean;
  /** Preselects the product when reported from its card. */
  productId?: number;
  onClose: () => void;
};

/**
 * "Raporto mall të dëmtuar" in the stock workspace: every product, the
 * open projects and the shipments (newest first) to pick from.
 */
const StockDamageReportModal = ({
  opened,
  productId,
  onClose,
}: StockDamageReportModalProps) => {
  const products = useStockProducts(opened);
  const { data: projects = [] } = useProjects({}, opened);
  const { data: shipments = [] } = useShipments(opened);

  return (
    <DamageReportModal
      opened={opened}
      onClose={onClose}
      productId={productId}
      products={products.data ?? []}
      productsLoading={products.isLoading}
      projects={projects
        .filter((p) => p.outcome === DealOutcome.OPEN)
        .map((p) => ({ id: p.id, name: p.title }))}
      shipments={shipments
        .filter((s) => s.status !== ShipmentStatus.CANCELLED)
        .sort((a, b) =>
          (b.receivedAt ?? b.expectedAt).localeCompare(
            a.receivedAt ?? a.expectedAt,
          ),
        )
        .map((s) => ({ id: s.id, name: s.name }))}
    />
  );
};

export default StockDamageReportModal;
