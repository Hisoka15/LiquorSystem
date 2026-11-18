<?php

use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->user = userWithRole('Administrador'); // registrar compras es exclusivo del Administrador (seeder)
    $this->product = Product::create([
        'code' => 'RON-1', 'name' => 'Ron', 'unit_of_measurement' => 'botella',
        'type_of_measurement' => 'unidad', 'price' => 20,
    ]);
    $this->inventory = Inventory::create([
        'code_inventory' => 'INV-1', 'product_id' => $this->product->id,
    ]);
});

function buy($test, string $bill, int $qty, float $price, string $provider = 'Proveedor A')
{
    Sanctum::actingAs($test->user);

    return $test->postJson('/api/purchases', [
        'provider' => $provider, 'number_bill' => $bill, 'date_bill' => '2026-11-07',
        'details' => [['product_id' => $test->product->id, 'quantity' => $qty, 'price' => $price]],
    ]);
}

it('calcula el CPP exacto con compras sucesivas a precios distintos', function () {
    buy($this, 'F-1', 10, 10)->assertCreated();   // 10 u, 100.00 => CPP 10.00
    buy($this, 'F-2', 5, 16)->assertCreated();    // 15 u, 180.00 => CPP 12.00
    buy($this, 'F-3', 15, 8)->assertCreated();    // 30 u, 300.00 => CPP 10.00

    $inv = $this->inventory->refresh();
    expect($inv->stock)->toBe(30)->and((float) $inv->total_value)->toBe(300.0);
    expect(round($inv->total_value / $inv->stock, 2))->toBe(10.0);

    // El CPP intermedio se refleja en el valor del kárdex tras la 2ª compra
    expect((float) InventoryMovement::orderBy('id')->skip(1)->first()->total_value)->toBe(180.0);
});

it('rechaza con 422 la factura duplicada del mismo proveedor y no altera el inventario', function () {
    buy($this, 'F-1', 10, 10)->assertCreated();
    buy($this, 'F-1', 99, 99)->assertUnprocessable();

    expect($this->inventory->refresh()->stock)->toBe(10);
    expect(Purchase::count())->toBe(1)->and(InventoryMovement::count())->toBe(1);

    // Otro proveedor puede reutilizar el número
    buy($this, 'F-1', 1, 10, 'Proveedor B')->assertCreated();
});

it('el índice UNIQUE(provider, number_bill) rechaza duplicados en el motor, sin validación', function () {
    $row = ['number_bill' => 'F-9', 'provider' => 'X', 'date_bill' => '2026-11-07', 'total' => 1, 'registered_by' => $this->user->id];
    Purchase::create($row);

    expect(fn () => Purchase::create($row))->toThrow(\Illuminate\Database\QueryException::class);
});

it('el kárdex guarda saldos exactos y es inmutable', function () {
    buy($this, 'F-1', 10, 10);
    buy($this, 'F-2', 5, 16);

    $rows = InventoryMovement::orderBy('id')->get();
    expect($rows->pluck('available')->all())->toBe([10, 15])
        ->and($rows->pluck('quantity')->all())->toBe([10, 5])
        ->and($rows->pluck('type')->unique()->all())->toBe(['compra']);
    expect($rows->last()->available)->toBe($this->inventory->refresh()->stock);

    expect(fn () => $rows->first()->update(['available' => 999]))->toThrow(\LogicException::class);
    expect(fn () => $rows->first()->delete())->toThrow(\LogicException::class);
    expect($rows->first()->fresh()->available)->toBe(10);
});
