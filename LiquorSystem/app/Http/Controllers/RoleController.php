<?php

namespace App\Http\Controllers;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RoleController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => Role::with('permissions')->get(),
            // Catálogo completo para dibujar las casillas de permisos.
            'permissions' => Permission::orderBy('name')->get(['id', 'name', 'description']),
        ]);
    }

    public function update(Request $request, Role $role): JsonResponse
    {
        $data = $request->validate([
            'permissions' => 'present|array',
            'permissions.*' => 'integer|exists:permissions,id',
        ]);
        $role->permissions()->sync($data['permissions']);

        return response()->json([
            'success' => true,
            'message' => 'Permisos del rol actualizados.',
            'data' => $role->load('permissions'),
        ]);
    }
}
