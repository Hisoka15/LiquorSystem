<?php

use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;

function newUser(array $o = []): array
{
    return $o + ['name' => 'Ana', 'email' => 'ana@test.com', 'password' => 'secreto123', 'role_id' => Role::where('name', 'Vendedor')->value('id')];
}

beforeEach(function () {
    $this->admin = userWithRole('Administrador');
    Sanctum::actingAs($this->admin);
});

it('crea usuario con contraseña cifrada y rol, y lo lista con su rol', function () {
    $id = $this->postJson('/api/users', newUser())->assertCreated()->assertJsonPath('data.role.name', 'Vendedor')->json('data.id');

    expect(Hash::check('secreto123', User::find($id)->password))->toBeTrue();
    $this->getJson('/api/users')->assertOk()->assertJsonPath('data.1.role.name', 'Vendedor');
    $this->getJson("/api/users/$id")->assertOk();
});

it('valida email único, contraseña mínima y rol existente', function () {
    $this->postJson('/api/users', newUser(['email' => $this->admin->email]))->assertUnprocessable();
    $this->postJson('/api/users', newUser(['password' => '1234567']))->assertUnprocessable();
    $this->postJson('/api/users', newUser(['role_id' => 9999]))->assertUnprocessable();
});

it('actualiza ignorando su propio email; la contraseña es opcional', function () {
    $id = $this->postJson('/api/users', newUser())->json('data.id');
    $hash = User::find($id)->password;

    $this->putJson("/api/users/$id", ['name' => 'Ana B', 'email' => 'ana@test.com'])->assertOk()->assertJsonPath('data.name', 'Ana B');
    expect(User::find($id)->password)->toBe($hash);

    $this->putJson("/api/users/$id", ['name' => 'Ana B', 'email' => 'ana@test.com', 'password' => 'nuevaClave1'])->assertOk();
    expect(Hash::check('nuevaClave1', User::find($id)->password))->toBeTrue();
});

it('elimina usuarios pero no permite eliminarse a sí mismo (422)', function () {
    $id = $this->postJson('/api/users', newUser())->json('data.id');

    $this->deleteJson("/api/users/$id")->assertOk();
    $this->deleteJson("/api/users/{$this->admin->id}")->assertUnprocessable();
    expect(User::find($this->admin->id))->not->toBeNull();
});

it('Vendedor y Consulta reciben 403 en todos los endpoints de usuarios', function (string $role) {
    Sanctum::actingAs(userWithRole($role));

    $this->getJson('/api/users')->assertForbidden();
    $this->postJson('/api/users', newUser())->assertForbidden();
    $this->getJson("/api/users/{$this->admin->id}")->assertForbidden();
    $this->putJson("/api/users/{$this->admin->id}", newUser())->assertForbidden();
    $this->deleteJson("/api/users/{$this->admin->id}")->assertForbidden();
})->with(['Vendedor', 'Consulta']);

it('modifica los permisos de un rol y valida que existan', function () {
    $role = Role::where('name', 'Consulta')->first();
    $ids = \App\Models\Permission::whereIn('name', ['products.view', 'reports.view'])->pluck('id')->all();

    $this->getJson('/api/roles')->assertOk()->assertJsonCount(3, 'data');
    $this->putJson("/api/roles/{$role->id}", ['permissions' => $ids])->assertOk()->assertJsonCount(2, 'data.permissions');
    expect($role->permissions()->count())->toBe(2);

    $this->putJson("/api/roles/{$role->id}", ['permissions' => [9999]])->assertUnprocessable();
    expect($role->permissions()->count())->toBe(2);

    Sanctum::actingAs(userWithRole('Vendedor'));
    $this->getJson('/api/roles')->assertForbidden();
    $this->putJson("/api/roles/{$role->id}", ['permissions' => []])->assertForbidden();
});

it('activa y desactiva usuarios; el inactivo no puede iniciar sesión ni usar su token', function () {
    $id = $this->postJson('/api/users', newUser(['status' => 'inactive']))->assertCreated()->assertJsonPath('data.status', 'inactive')->json('data.id');
    $this->postJson('/api/login', ['email' => 'ana@test.com', 'password' => 'secreto123'])->assertForbidden();

    $this->putJson("/api/users/$id", ['name' => 'Ana', 'email' => 'ana@test.com', 'status' => 'active'])->assertOk()->assertJsonPath('data.status', 'active');
    $token = $this->postJson('/api/login', ['email' => 'ana@test.com', 'password' => 'secreto123'])->assertOk()->json('token');

    $this->putJson("/api/users/$id", ['name' => 'Ana', 'email' => 'ana@test.com', 'status' => 'inactive'])->assertOk();
    expect(\Laravel\Sanctum\PersonalAccessToken::count())->toBe(0);
    $this->putJson("/api/users/$id", ['name' => 'Ana', 'email' => 'ana@test.com', 'status' => 'otro'])->assertUnprocessable();
});
