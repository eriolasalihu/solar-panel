import { useState, type ReactNode } from 'react';
import {
  useCancelShipment,
  useDecideStockRequest,
  useDeleteDamageReport,
} from '@/api/queries';
import { ConfirmModal } from '@/components/common';
import { ProductFormModal } from '@/components/products';
import { StockActionsContext } from '@/hooks';
import type { StockDialog } from '@/interfaces';
import { damageWhat, requestWhat } from '@/utils';
import ApproveRequestModal from './ApproveRequestModal';
import DamageDetailDrawer from './DamageDetailDrawer';
import ReceiveShipmentModal from './ReceiveShipmentModal';
import RejectRequestModal from './RejectRequestModal';
import ShipmentFormModal from './ShipmentFormModal';
import StockAdjustModal from './StockAdjustModal';
import StockDamageReportModal from './StockDamageReportModal';
import StockImportModal from './StockImportModal';
import StockInModal from './StockInModal';
import StockProfileModal from './StockProfileModal';
import StockRequestModal from './StockRequestModal';

/**
 * Owns every dialog of the stock workspace, so any card, row or header
 * button can open one through `useStockActions()` without passing
 * callbacks down through the tabs. One dialog is open at a time.
 */
const StockActionsProvider = ({ children }: { children: ReactNode }) => {
  const [dialog, setDialog] = useState<StockDialog | null>(null);
  const close = () => setDialog(null);
  const decide = useDecideStockRequest();
  const cancelShipment = useCancelShipment();
  const deleteDamage = useDeleteDamageReport();

  // Narrowed views of the open dialog, one per kind.
  const productId =
    dialog &&
    (dialog.kind === 'request' ||
      dialog.kind === 'in' ||
      dialog.kind === 'adjust' ||
      dialog.kind === 'damage')
      ? dialog.productId
      : undefined;
  const cancellingRequest =
    dialog?.kind === 'cancelRequest' ? dialog.request : null;
  const cancellingShipment =
    dialog?.kind === 'cancelShipment' ? dialog.shipment : null;
  const deletingDamage = dialog?.kind === 'deleteDamage' ? dialog.report : null;

  return (
    <StockActionsContext.Provider value={setDialog}>
      {children}

      <StockRequestModal
        opened={dialog?.kind === 'request'}
        productId={productId}
        onClose={close}
      />
      <StockInModal
        opened={dialog?.kind === 'in'}
        productId={productId}
        onClose={close}
      />
      <StockAdjustModal
        opened={dialog?.kind === 'adjust'}
        productId={productId}
        onClose={close}
      />
      <StockProfileModal
        product={dialog?.kind === 'profile' ? dialog.product : null}
        onClose={close}
      />
      <ProductFormModal
        opened={dialog?.kind === 'product'}
        product={dialog?.kind === 'product' ? dialog.product : undefined}
        onClose={close}
      />
      <ApproveRequestModal
        request={dialog?.kind === 'approve' ? dialog.request : null}
        onClose={close}
      />
      <ApproveRequestModal
        mode='issue'
        request={dialog?.kind === 'issue' ? dialog.request : null}
        onClose={close}
      />
      <RejectRequestModal
        request={dialog?.kind === 'reject' ? dialog.request : null}
        onClose={close}
      />
      <ShipmentFormModal
        opened={dialog?.kind === 'shipment'}
        shipment={dialog?.kind === 'shipment' ? dialog.shipment : undefined}
        toSite={dialog?.kind === 'shipment' && dialog.toSite}
        onClose={close}
      />
      <ReceiveShipmentModal
        shipment={dialog?.kind === 'receive' ? dialog.shipment : null}
        onClose={close}
      />
      <StockImportModal opened={dialog?.kind === 'import'} onClose={close} />
      <StockDamageReportModal
        opened={dialog?.kind === 'damage'}
        productId={productId}
        onClose={close}
      />
      <DamageDetailDrawer
        report={dialog?.kind === 'damageDetails' ? dialog.report : null}
        onClose={close}
      />

      <ConfirmModal
        opened={Boolean(cancellingRequest)}
        title='Anulo kërkesën'
        message={
          cancellingRequest
            ? `Të anulohet kërkesa e ${cancellingRequest.requestedBy.fullName} për ${requestWhat(cancellingRequest)}? Nëse materiali ishte i zënë, lirohet përsëri. Kjo nuk kthehet mbrapsht.`
            : ''
        }
        submitLabel='Po, anuloje kërkesën'
        cancelLabel='Jo, kthehu'
        loading={decide.isPending}
        onClose={close}
        onConfirm={() =>
          cancellingRequest &&
          decide.mutate(
            { id: cancellingRequest.id, action: 'cancel' },
            { onSettled: close },
          )
        }
      />
      <ConfirmModal
        opened={Boolean(cancellingShipment)}
        title='Anulo dërgesën'
        message={`Të anulohet "${cancellingShipment?.name ?? ''}"? Produktet e saj nuk do të shfaqen më si «Po vjen». Kjo nuk kthehet mbrapsht.`}
        submitLabel='Po, anuloje dërgesën'
        cancelLabel='Jo, kthehu'
        loading={cancelShipment.isPending}
        onClose={close}
        onConfirm={() =>
          cancellingShipment &&
          cancelShipment.mutate(cancellingShipment.id, { onSettled: close })
        }
      />
      <ConfirmModal
        opened={Boolean(deletingDamage)}
        title='Fshi raportin'
        message={
          deletingDamage
            ? `Të fshihet raporti për ${damageWhat(deletingDamage)} të dëmtuara, bashkë me fotot? ${
                deletingDamage.affectsStock
                  ? 'Copat mund të merren përsëri nga depoja. '
                  : ''
              }Mund ta rikthesh nga Koshi brenda 30 ditëve.`
            : ''
        }
        submitLabel='Po, fshije raportin'
        cancelLabel='Jo, kthehu'
        loading={deleteDamage.isPending}
        onClose={close}
        onConfirm={() =>
          deletingDamage &&
          deleteDamage.mutate(deletingDamage.id, { onSettled: close })
        }
      />
    </StockActionsContext.Provider>
  );
};

export default StockActionsProvider;
