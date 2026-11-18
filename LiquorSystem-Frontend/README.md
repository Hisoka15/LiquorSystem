# LiquorSystem · Frontend

Interfaz web del Sistema de Control de Inventario y Facturación de Licorería, proyecto de tesis de la Universidad Nacional Autónoma de Nicaragua, León (UNAN-León), para optar al título de Ingeniería en Sistemas de Información.

Instalación general y avisos de derechos de autor: ver el [README principal](../README.md). Uso académico exclusivo; queda prohibida la comercialización o uso con fines de lucro sin autorización expresa de Carlos Horacio Briceño Betancourt.

## Stack

- React 19 + Vite
- Tailwind CSS v4 y componentes estilo Shadcn UI
- React Router, Axios, Lucide React

## Requisitos

- Node.js 20 o superior
- Backend Laravel corriendo en `http://127.0.0.1:8000` (`php artisan serve` en `../LiquorSystem`)

Para cambiar la URL de la API, crea un archivo `.env.local` con:

```
VITE_API_URL=http://127.0.0.1:8000/api
```

## Scripts

```
npm install
npm run dev      # desarrollo en http://localhost:5173
npm run build    # compilación de producción
npm run lint     # ESLint
```

## Estructura

```
src/
  api/          cliente Axios (token Bearer) y servicios por módulo
  components/   componentes Shadcn (ui/) y comprobante compartido
  context/      sesión y permisos (AuthContext, authStore)
  layouts/      layout principal con menú según permisos
  lib/          utilidades (formato, fechas)
  pages/        una página por módulo
  router/       rutas y ProtectedRoute (por permiso)
```

## Permisos

Las rutas y botones se controlan con los permisos del seeder del backend (`RolesAndPermissionsSeeder`), no con el nombre del rol.
