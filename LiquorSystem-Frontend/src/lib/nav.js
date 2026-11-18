import {
  BarChart3,
  ClipboardList,
  DatabaseBackup,
  Home,
  Package,
  Receipt,
  ShoppingCart,
  Truck,
  Users,
} from 'lucide-react'

// Secciones del sidebar. permission = null → visible para cualquier usuario autenticado.
export const NAV_SECTIONS = [
  {
    title: 'General',
    items: [
      { to: '/', label: 'Inicio', icon: Home, permission: null },
      { to: '/estadisticas', label: 'Estadísticas', icon: BarChart3, permission: 'dashboard.view' },
    ],
  },
  {
    title: 'Operación',
    items: [
      { to: '/pos', label: 'Venta (POS)', icon: ShoppingCart, permission: 'sales.create' },
      { to: '/historial-ventas', label: 'Historial de ventas', icon: Receipt, permission: 'sales.view' },
      { to: '/productos', label: 'Productos e inventario', icon: Package, permission: 'products.view' },
      { to: '/compras', label: 'Compras', icon: Truck, permission: 'purchases.view' },
      { to: '/kardex', label: 'Kardex', icon: ClipboardList, permission: 'inventory.movements.view' },
    ],
  },
  {
    title: 'Administración',
    items: [
      { to: '/usuarios', label: 'Usuarios y roles', icon: Users, permission: 'users.view' },
      { to: '/respaldos', label: 'Copias de seguridad', icon: DatabaseBackup, permission: 'backups.manage' },
    ],
  },
]
