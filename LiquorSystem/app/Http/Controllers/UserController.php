<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

// El esquema asigna un solo rol por usuario (users.role_id), por eso role_id y no un array de roles.
class UserController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['success' => true, 'data' => User::with('role')->get()]);
    }

    public function show(User $user): JsonResponse
    {
        return response()->json(['success' => true, 'data' => $user->load('role')]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users,email',
            'password' => 'required|string|min:8',
            'role_id' => 'nullable|exists:roles,id',
            'status' => 'nullable|in:active,inactive',
        ]);
        $data['password'] = Hash::make($data['password']);

        return response()->json([
            'success' => true,
            'message' => 'Usuario creado exitosamente.',
            'data' => User::create($data)->load('role'),
        ], 201);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'password' => 'nullable|string|min:8',
            'role_id' => 'nullable|exists:roles,id',
            'status' => 'nullable|in:active,inactive',
        ]);
        if (empty($data['password'])) {
            unset($data['password']);
        } else {
            $data['password'] = Hash::make($data['password']);
        }
        $user->update($data);
        if ($user->status === 'inactive') {
            $user->tokens()->delete(); // el login ya lo bloquea; esto invalida los tokens vigentes
        }

        return response()->json([
            'success' => true,
            'message' => 'Usuario actualizado exitosamente.',
            'data' => $user->load('role'),
        ]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($request->user()->is($user)) {
            return response()->json(['success' => false, 'message' => 'No puede eliminar su propio usuario.'], 422);
        }

        try {
            $user->tokens()->delete();
            $user->delete();
        } catch (QueryException $e) {
            if ($e->getCode() !== '23000') {
                throw $e;
            }

            return response()->json(['success' => false, 'message' => 'El usuario tiene registros asociados y no puede eliminarse.'], 422);
        }

        return response()->json(['success' => true, 'message' => 'Usuario eliminado exitosamente.']);
    }
}
