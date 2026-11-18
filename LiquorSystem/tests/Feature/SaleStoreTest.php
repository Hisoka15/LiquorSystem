<?php

use App\Models\Inventory;
use App\Models\Product;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->user = userWithRole('Vendedor');
    $this->product = Product::create([
        'code' => 'RON-1', 'name' => 'Ron', 'unit_of_measurement' => 'botella',
        'type_of_measurement' => 'unidad', 'price' => 20,
    ]);
    // 10 unidades valoradas en 100.00 => costo promedio 10.00
    $this->inventory = Inventory::create([
        'code_inventory' => 'INV-1', 'product_id' => $this->product->id,
        'stock' => 10, 'total_value' => 100,
    ]);
});

function salePayload(int $productId, int $quantity): array
{
    return [
        'client' => 'Cliente', 'date_bill' => '2026-11-07',
        'details' => [['product_id' => $productId, 'quantity' => $quantity]],
    ];
}

it('descuenta stock, calcula ganancia y registra el kárdex', function () {
    Sanctum::actingAs($this->user);
    $this->postJson('/api/sales', salePayload($this->product->id, 4))
        ->assertCreated()
        ->assertJsonPath('data.total', 80)
        ->assertJsonPath('data.profit', 40);

    $this->inventory->refresh();
    expect($this->inventory->stock)->toBe(6)
        ->and((float) $this->inventory->total_value)->toBe(60.0);

    $this->assertDatabaseHas('inventory_movements', [
        'type' => 'venta', 'inventory_id' => $this->inventory->id, 'quantity' => 4, 'available' => 6,
    ]);
});

it('rechaza con 422 una venta que supera el stock y no cambia nada', function () {
    Sanctum::actingAs($this->user);
    $this->postJson('/api/sales', salePayload($this->product->id, 11))
        ->assertUnprocessable();

    expect($this->inventory->refresh()->stock)->toBe(10);
    $this->assertDatabaseCount('sales', 0);
});

it('anular una venta devuelve stock y costo, y no se puede anular dos veces', function () {
    Sanctum::actingAs(userWithRole('Administrador')); // Vendedor no tiene sales.cancel
    $saleId = $this->postJson('/api/sales', salePayload($this->product->id, 4))->assertCreated()->json('data.id');

    $this->patchJson("/api/sales/$saleId/cancel")->assertOk();
    $this->inventory->refresh();
    expect($this->inventory->stock)->toBe(10)
        ->and((float) $this->inventory->total_value)->toBe(100.0);
    $this->assertDatabaseHas('sales', ['id' => $saleId, 'status' => 'anulada']);

    $this->patchJson("/api/sales/$saleId/cancel")->assertUnprocessable();
});
