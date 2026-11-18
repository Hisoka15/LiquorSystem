<?php

use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('rechaza con 401 el acceso sin token a los módulos', function () {
    $this->getJson('/api/products')->assertUnauthorized();
    $this->getJson('/api/purchases')->assertUnauthorized();
    $this->postJson('/api/sales', [])->assertUnauthorized();
});

it('login entrega un token Bearer que permite acceder a la API', function () {
    $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
    $user = User::factory()->create(['password' => 'secreto123', 'role_id' => \App\Models\Role::first()->id, 'status' => 'active']);

    $token = $this->postJson('/api/login', ['email' => $user->email, 'password' => 'secreto123'])
        ->assertOk()->json('token');

    $this->withToken($token)->getJson('/api/products')->assertOk();
});

it('CRUD de productos por API con validación', function () {
    Sanctum::actingAs(userWithRole('Administrador'));
    $data = ['code' => 'P1', 'name' => 'Ron', 'unit_of_measurement' => 'botella', 'type_of_measurement' => 'unidad', 'price' => 20];

    $id = $this->postJson('/api/products', $data)->assertCreated()->json('data.id');
    $this->postJson('/api/products', $data)->assertUnprocessable(); // código duplicado
    $this->putJson("/api/products/$id", [...$data, 'name' => 'Ron Añejo'])->assertOk();
    $this->getJson("/api/products/$id")->assertJsonPath('data.name', 'Ron Añejo');
    $this->deleteJson("/api/products/$id")->assertOk();
    $this->assertDatabaseHas('products', ['id' => $id, 'status' => false]); // baja lógica, no DELETE físico
});

it('crear un producto crea su inventario en cero', function () {
    Sanctum::actingAs(userWithRole('Administrador'));
    $id = $this->postJson('/api/products', ['code' => 'P1', 'name' => 'Ron', 'unit_of_measurement' => 'botella', 'type_of_measurement' => 'unidad', 'price' => 20])
        ->assertCreated()->json('data.id');

    $this->assertDatabaseHas('inventories', ['product_id' => $id, 'stock' => 0, 'total_value' => 0]);
});

it('Consulta solo lee: recibe 403 al intentar modificar', function () {
    Sanctum::actingAs(userWithRole('Consulta'));
    $p = ['code' => 'P1', 'name' => 'Ron', 'unit_of_measurement' => 'botella', 'type_of_measurement' => 'unidad', 'price' => 20];

    $this->getJson('/api/products')->assertOk();
    $this->getJson('/api/purchases')->assertOk();
    $this->postJson('/api/products', $p)->assertForbidden();
    $this->putJson('/api/products/1', $p)->assertForbidden();
    $this->deleteJson('/api/products/1')->assertForbidden();
    $this->postJson('/api/purchases', [])->assertForbidden();
    $this->postJson('/api/sales', [])->assertForbidden();
});

it('Vendedor vende y ve productos, pero no compra ni administra productos', function () {
    Sanctum::actingAs(userWithRole('Vendedor'));
    $p = ['code' => 'P1', 'name' => 'Ron', 'unit_of_measurement' => 'botella', 'type_of_measurement' => 'unidad', 'price' => 20];

    $this->getJson('/api/products')->assertOk();
    $this->postJson('/api/purchases', [])->assertForbidden(); // compras: solo Administrador
    $this->postJson('/api/sales', [])->assertUnprocessable(); // pasa el permiso, falla la validación
    $this->postJson('/api/products', $p)->assertForbidden();
    $this->putJson('/api/products/1', $p)->assertForbidden();
    $this->deleteJson('/api/products/1')->assertForbidden();
});

it('Administrador tiene acceso total a los endpoints', function () {
    Sanctum::actingAs(userWithRole('Administrador'));

    $this->getJson('/api/products')->assertOk();
    $this->postJson('/api/purchases', [])->assertUnprocessable();
    $this->postJson('/api/sales', [])->assertUnprocessable();
});

it('dar de baja un producto con stock > 0 responde 422 y no lo altera', function () {
    Sanctum::actingAs(userWithRole('Administrador'));
    $id = $this->postJson('/api/products', ['code' => 'P1', 'name' => 'Ron', 'unit_of_measurement' => 'botella', 'type_of_measurement' => 'unidad', 'price' => 20])
        ->assertCreated()->json('data.id');
    Inventory::where('product_id', $id)->update(['stock' => 3]);

    $this->deleteJson("/api/products/$id")
        ->assertUnprocessable()
        ->assertJsonPath('message', 'No se puede dar de baja al producto porque aún tiene stock disponible (3 unidades). Debe estar en 0.');
    $this->assertDatabaseHas('products', ['id' => $id, 'status' => true]);
    $this->assertDatabaseMissing('inventory_movements', ['type' => 'baja']);
});

it('dar de baja con stock 0 es lógica y registra el movimiento en el kárdex', function () {
    $admin = userWithRole('Administrador');
    Sanctum::actingAs($admin);
    $id = $this->postJson('/api/products', ['code' => 'P1', 'name' => 'Ron', 'unit_of_measurement' => 'botella', 'type_of_measurement' => 'unidad', 'price' => 20])
        ->assertCreated()->json('data.id');

    $this->deleteJson("/api/products/$id")->assertOk();
    $this->assertDatabaseHas('products', ['id' => $id, 'status' => false]);
    $this->assertDatabaseHas('inventory_movements', [
        'type' => 'baja', 'quantity' => 0, 'available' => 0, 'user_id' => $admin->id,
        'description' => 'Baja de producto del catálogo',
    ]);

    $this->deleteJson("/api/products/$id")->assertUnprocessable(); // ya está dado de baja
    expect(InventoryMovement::where('type', 'baja')->count())->toBe(1);
});

it('reactiva un producto dado de baja y no permite desactivarlo por PUT', function () {
    Sanctum::actingAs(userWithRole('Administrador'));
    $data = ['code' => 'P1', 'name' => 'Ron', 'unit_of_measurement' => 'botella', 'type_of_measurement' => 'unidad', 'price' => 20];
    $id = $this->postJson('/api/products', $data)->assertCreated()->json('data.id');
    $this->deleteJson("/api/products/$id")->assertOk();

    $this->putJson("/api/products/$id", [...$data, 'status' => true])->assertOk();
    $this->assertDatabaseHas('products', ['id' => $id, 'status' => true]);

    $this->putJson("/api/products/$id", [...$data, 'status' => false])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Para dar de baja al producto use la acción "Dar de baja".');
});

it('crear un producto registra su alta en el kárdex', function () {
    $admin = userWithRole('Administrador');
    Sanctum::actingAs($admin);
    $id = $this->postJson('/api/products', ['code' => 'P1', 'name' => 'Ron', 'unit_of_measurement' => 'botella', 'type_of_measurement' => 'unidad', 'price' => 20])
        ->assertCreated()->json('data.id');

    $inventoryId = Inventory::where('product_id', $id)->value('id');
    $this->assertDatabaseHas('inventory_movements', [
        'type' => 'creacion', 'inventory_id' => $inventoryId, 'quantity' => 0, 'available' => 0,
        'user_id' => $admin->id, 'description' => 'Alta de producto nuevo en el catálogo',
    ]);
    $this->getJson('/api/inventory-movements?type=creacion')->assertOk()->assertJsonCount(1, 'data');
});
