import { useConfirmMaterialPickup } from '@/api/queries';
import { ConfirmModal } from '@/components/common';
import { ENGINEER_BUTTON } from '@/config';
import type { IMaterialRequest } from '@/interfaces';
import { formatQuantity, forProject } from '@/utils';

type ConfirmPickupModalProps = {
  /** The approved request; the dialog is open while it is set. */
  request: IMaterialRequest | null;
  onClose: () => void;
};

/**
 * The last step of the team rule (kërkesa → Besi miraton → ti
 * konfirmon): the material has left the warehouse.
 */
const ConfirmPickupModal = ({ request, onClose }: ConfirmPickupModalProps) => {
  const confirm = useConfirmMaterialPickup();
  return (
    <ConfirmModal
      opened={request !== null}
      onClose={onClose}
      onConfirm={() => {
        if (request) confirm.mutate(request.id, { onSuccess: onClose });
      }}
      title='Konfirmo shkarkimin nga depoja'
      message={
        request && (
          <>
            <p>
              Do të shkarkosh {formatQuantity(request.quantity, request.unit)}{' '}
              {request.itemName}
              {forProject(request)}. Gjendja në stok ulet me aq.
            </p>
            <p className='mt-2 text-secondary'>
              Konfirmo vetëm kur materiali është te ti ose në automjet.
            </p>
          </>
        )
      }
      confirmLabel='Konfirmo shkarkimin'
      confirmColor={ENGINEER_BUTTON.ink.color}
      loading={confirm.isPending}
    />
  );
};

export default ConfirmPickupModal;
