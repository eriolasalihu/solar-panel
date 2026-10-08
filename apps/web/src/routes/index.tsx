import { createBrowserRouter } from 'react-router-dom';
import AdminLayout from '@/layouts/AdminLayout';
import Dashboard from '@/pages/Dashboard';
import NotFoundPage from '@/pages/NotFoundPage';
import PartnersPage from '@/pages/PartnersPage';
import SuppliersPage from '@/pages/SuppliersPage';
import { ROUTE_PATHS } from './paths';

export const router = createBrowserRouter([
  {
    path: ROUTE_PATHS.DASHBOARD,
    element: <AdminLayout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: ROUTE_PATHS.PARTNERS, element: <PartnersPage /> },
      { path: ROUTE_PATHS.SUPPLIERS, element: <SuppliersPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
