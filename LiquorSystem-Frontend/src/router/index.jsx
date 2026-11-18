import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { BackupsPage } from '@/pages/BackupsPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { HomePage } from '@/pages/HomePage'
import { KardexPage } from '@/pages/KardexPage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { POSPage } from '@/pages/POSPage'
import { ProductsPage } from '@/pages/ProductsPage'
import { PurchasesPage } from '@/pages/PurchasesPage'
import { SalesHistoryPage } from '@/pages/SalesHistoryPage'
import { UsersPage } from '@/pages/UsersPage'
import { ProtectedRoute } from './ProtectedRoute'

// Permisos definidos en RolesAndPermissionsSeeder.
export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <HomePage /> },
          {
            element: <ProtectedRoute permission="dashboard.view" />,
            children: [{ path: 'estadisticas', element: <DashboardPage /> }],
          },
          {
            element: <ProtectedRoute permission="products.view" />,
            children: [{ path: 'productos', element: <ProductsPage /> }],
          },
          {
            element: <ProtectedRoute permission="purchases.view" />,
            children: [{ path: 'compras', element: <PurchasesPage /> }],
          },
          {
            element: <ProtectedRoute permission="inventory.movements.view" />,
            children: [{ path: 'kardex', element: <KardexPage /> }],
          },
          {
            element: <ProtectedRoute permission="sales.view" />,
            children: [{ path: 'historial-ventas', element: <SalesHistoryPage /> }],
          },
          {
            element: <ProtectedRoute permission="sales.create" />,
            children: [{ path: 'pos', element: <POSPage /> }],
          },
          {
            element: <ProtectedRoute permission="users.view" />,
            children: [{ path: 'usuarios', element: <UsersPage /> }],
          },
          {
            element: <ProtectedRoute permission="backups.manage" />,
            children: [{ path: 'respaldos', element: <BackupsPage /> }],
          },
          // No hay registro público: las cuentas las crea el Administrador en Usuarios.
          { path: 'register', element: <Navigate to="/usuarios" replace /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
