<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RoleSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::table('roles')->insert([
            [
                'name' => 'Administrador',
                'description' => 'Acceso total al sistema, gestión de usuarios, inventario, compras y ventas.',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Vendedor',
                'description' => 'Acceso al módulo de ventas, facturación y consulta de stock.',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Consulta',
                'description' => 'Acceso exclusivo a reportes y visualización de inventario.',
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
    }
}