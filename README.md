# Sistema de Control de Inventario y Facturación de Licorería

Sistema web para el control de inventario, compras, ventas (punto de venta), kárdex, respaldos de base de datos y gestión de usuarios con permisos por rol, desarrollado para una licorería.

> **Proyecto de tesis / examen de grado** presentado en la **Universidad Nacional Autónoma de Nicaragua, León (UNAN-León)**, para optar al título de **Ingeniería en Sistemas de Información**.

---

## Tabla de contenidos

- [Arquitectura](#arquitectura)
- [Tecnologías](#tecnologías)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Requisitos previos](#requisitos-previos)
- [Puesta en marcha](#puesta-en-marcha)
- [Seguridad y configuración sensible](#seguridad-y-configuración-sensible)
- [Derechos de autor y propiedad intelectual](#derechos-de-autor-y-propiedad-intelectual)

---

## Arquitectura

El sistema se divide en dos aplicaciones independientes que se comunican mediante una API REST:

| Componente | Carpeta | Descripción |
|---|---|---|
| Backend (API) | [`LiquorSystem/`](LiquorSystem/) | API REST en Laravel con autenticación por token (Sanctum) y control de permisos por rol. |
| Frontend (SPA) | [`LiquorSystem-Frontend/`](LiquorSystem-Frontend/) | Interfaz web en React y Vite que consume la API. |

## Tecnologías

**Backend**
- PHP 8.3 o superior
- Laravel 13
- Laravel Sanctum (autenticación por token)
- Laravel Wayfinder

**Frontend**
- React 19 y Vite
- Tailwind CSS v4 con componentes de estilo Shadcn UI (Radix UI)
- React Router, Axios, Lucide React, Sonner
- SheetJS (`xlsx`) para exportación de reportes

## Estructura del repositorio

```
SistemaLiquorSystem/
├── LiquorSystem/            Backend en Laravel (API)
│   ├── app/                 Controladores, modelos, middleware de permisos
│   ├── database/            Migraciones, factories y seeders de roles y permisos
│   ├── routes/api.php       Rutas de la API
│   └── tests/               Pruebas de funcionalidad y unitarias
└── LiquorSystem-Frontend/   Frontend en React + Vite
    └── src/
        ├── api/             Cliente Axios y servicios por módulo
        ├── components/      Componentes de interfaz y componentes Shadcn (ui/)
        ├── context/         Sesión y permisos
        ├── pages/           Una página por módulo funcional
        └── router/          Rutas protegidas por permiso
```

## Requisitos previos

- PHP 8.3 o superior con Composer
- Node.js 20 o superior con npm
- Un gestor de base de datos compatible con la configuración de `.env`

## Puesta en marcha

**1. Backend**

```bash
cd LiquorSystem
composer install
cp .env.example .env          # Configurar la conexión a la base de datos en .env
php artisan key:generate
php artisan migrate --seed    # Crea tablas, roles, permisos y usuario inicial
php artisan serve             # http://127.0.0.1:8000
```

**2. Frontend**

```bash
cd LiquorSystem-Frontend
npm install
npm run dev                   # http://localhost:5173
```

Si la API no está en `http://127.0.0.1:8000/api`, crear `LiquorSystem-Frontend/.env.local` con `VITE_API_URL=<url-de-la-api>`.

## Seguridad y configuración sensible

- Los archivos `.env`, `.env.local` y similares contienen credenciales y **no se versionan**. Usar `.env.example` como plantilla.
- Los respaldos de base de datos (`.sql`, `storage/app/backups/`) contienen datos del negocio y **no se versionan**.
- Las carpetas generadas (`vendor/`, `node_modules/`, `dist/`, `build/`) y los logs se excluyen mediante los archivos `.gitignore`.
- El control de acceso se define por permisos (no por nombre de rol) en `RolesAndPermissionsSeeder`.

---

## Derechos de autor y propiedad intelectual

**Copyright ©Todos los derechos reservados.**

Este repositorio contiene el código fuente de un trabajo académico de tesis / examen de grado presentado en la UNAN-León.

1. **Uso académico y autoría exclusiva.** Este software es de uso académico y su autoría es exclusiva de Carlos Horacio Briceño Betancourt.

2. **Prohibición de uso comercial.** Queda **estrictamente prohibida** la comercialización, venta, sublicencia o cualquier uso con fines de lucro de este software, o de partes del mismo, sin autorización expresa y por escrito del autor.

3. **Sin licencia implícita.** Ninguna parte de este repositorio otorga licencia de uso, copia, modificación, distribución o redistribución más allá de lo expresamente indicado en esta sección. La lectura del código no implica permiso para reutilizarlo.


