<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $credentials['email'])->first();

        if (!$user || !Hash::check($credentials['password'], $user->password)) {
            return response()->json([
                'message' => 'Credenciales incorrectas.',
            ], 401);
        }

        if ($user->status !== 'active' || !$user->role) {
            return response()->json([
                'message' => 'La cuenta está inactiva o no tiene un rol asignado.',
            ], 403);
        }

        $user->forceFill([
            'last_login' => now(),
        ])->save();

        $user->load('role.permissions');

        $token = $user->createToken('liquor-system')->plainTextToken;

        return response()->json([
            'message' => 'Inicio de sesión correcto.',
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'status' => $user->status,
                'last_login' => $user->last_login,
                'role' => $user->role->name,
                'permissions' => $user->role->permissions
                    ->pluck('name')
                    ->values(),
            ],
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Sesión cerrada correctamente.',
        ]);
    }

    public function user(Request $request): JsonResponse
    {
        $user = $request->user();

        $user->load('role.permissions');

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'status' => $user->status,
                'last_login' => $user->last_login,
                'role' => $user->role?->name,
                'permissions' => $user->role?->permissions
                    ->pluck('name')
                    ->values() ?? [],
            ],
        ]);
    }
}
