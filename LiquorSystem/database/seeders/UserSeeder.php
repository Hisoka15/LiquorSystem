<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Buscamos el ID del rol Administrador
        $adminRole = DB::table('roles')->where('name', 'Administrador')->first();

        // Creamos el usuario Administrador por defecto
        User::create([
            'name' => 'Administrador Principal',
            'email' => 'admin@licoreria.com',
            'password' => Hash::make('password123'), // Puedes cambiar la contraseña predeterminada aquí
            'role_id' => $adminRole ? $adminRole->id : 1, // Asegura que tome el rol correcto
        ]);
    }
}