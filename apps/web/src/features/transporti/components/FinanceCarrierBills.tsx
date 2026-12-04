import { useTransportiMe } from '../queries';
import CarrierBills from './CarrierBills';

/**
 * L2 step 6 "Stoku → Transporti, then Financa": Erza matches a carrier's
 * bill to its trips from Financa → Faturat too, while Transporti is on.
 */
const FinanceCarrierBills = () => {
  const { on, me } = useTransportiMe();
  if (!on || !me.can.seeCost) return null;
  return <CarrierBills />;
};

export default FinanceCarrierBills;
