import { lazy, Suspense } from 'react';
import { Navigate } from 'react-router-dom';
import { PageLoader } from '@/components/common';
import { useOfertatMe } from '../queries';
import { OFERTAT_PATHS } from '../routes';

const EngineerCalcPage = lazy(
  () => import('@/pages/engineer/EngineerCalcPage'),
);

/**
 * /engineer/calc and /kalkulo. With OFERTAT_V1 on they open Ofertat (B-3);
 * off, or while the server can't be asked, the calculator exactly as today.
 */
const KalkuloGate = () => {
  const { me, pending } = useOfertatMe();
  if (pending) return <PageLoader />;
  if (me.enabled && me.access !== 'NONE') {
    return <Navigate to={OFERTAT_PATHS.LIST} replace />;
  }
  return (
    <Suspense fallback={<PageLoader />}>
      <EngineerCalcPage />
    </Suspense>
  );
};

export default KalkuloGate;
