<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;

class RolesAndPermissionsSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            'Administrador' => 'Acceso completo al sistema.',
            'Vendedor' => 'Acceso a las operaciones de venta.',
            'Consulta' => 'Acceso de solo lectura a la información autorizada.',
        ];

        foreach ($roles as $name => $description) {
            Role::updateOrCreate(
                ['name' => $name],
                ['description' => $description]
            );
        }

        $permissions = [
            'dashboard.view' => 'Consultar el panel principal.',
            'users.view' => 'Consultar usuarios.',
            'users.create' => 'Crear usuarios.',
            'users.update' => 'Actualizar usuarios.',
            'users.delete' => 'Eliminar usuarios.',
            'users.deactivate' => 'Desactivar usuarios.',
            'roles.view' => 'Consultar roles y permisos.',
            'roles.manage' => 'Administrar roles y permisos.',
            'products.view' => 'Consultar productos.',
            'products.create' => 'Registrar productos.',
            'products.update' => 'Actualizar productos.',
            'products.deactivate' => 'Desactivar productos.',
            'inventory.view' => 'Consultar inventario.',
            'inventory.adjust' => 'Ajustar existencias.',
            'inventory.movements.view' => 'Consultar movimientos de inventario.',
            'suppliers.view' => 'Consultar proveedores.',
            'suppliers.manage' => 'Administrar proveedores.',
            'purchases.view' => 'Consultar compras.',
            'purchases.create' => 'Registrar compras.',
            'customers.view' => 'Consultar clientes.',
            'customers.manage' => 'Administrar clientes.',
            'sales.view' => 'Consultar ventas.',
            'sales.create' => 'Registrar ventas.',
            'sales.cancel' => 'Anular ventas según las reglas del sistema.',
            'reports.view' => 'Consultar reportes.',
            'reports.export' => 'Exportar reportes.',
            'backups.manage' => 'Administrar copias de seguridad.',
        ];

        foreach ($permissions as $name => $description) {
            Permission::updateOrCreate(
                ['name' => $name],
                ['description' => $description]
            );
        }

        $allPermissions = array_keys($permissions);

        $vendorPermissions = [
            'dashboard.view',
            'products.view',
            'inventory.view',
            'inventory.movements.view',
            'customers.view',
            'customers.manage',
            'sales.view',
            'sales.create',
            'purchases.view', // solo consulta; registrar compras es exclusivo del Administrador
        ];

        $consultationPermissions = [
            'dashboard.view',
            'products.view',
            'inventory.view',
            'inventory.movements.view',
            'suppliers.view',
            'purchases.view',
            'customers.view',
            'sales.view',
            'reports.view',
        ];

        $assignments = [
            'Administrador' => $allPermissions,
            'Vendedor' => $vendorPermissions,
            'Consulta' => $consultationPermissions,
        ];

        foreach ($assignments as $roleName => $permissionNames) {
            $role = Role::where('name', $roleName)->firstOrFail();

            $permissionIds = Permission::whereIn(
                'name',
                $permissionNames
            )->pluck('id')->all();

            $role->permissions()->sync($permissionIds);
        }
    }
}
