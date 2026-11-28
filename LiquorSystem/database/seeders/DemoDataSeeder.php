<?php

namespace Database\Seeders;

use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseDetail;
use App\Models\Role;
use App\Models\Sale;
use App\Models\SaleDetail;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

// Datos de ejemplo para que la base no arranque vacía. Replica las reglas de
// PurchaseController y SaleController: costo promedio ponderado, kárdex y utilidad.
class DemoDataSeeder extends Seeder
{
    public function run(): void
    {
        // No duplicar la demo si ya hay productos cargados.
        if (Product::exists()) {
            return;
        }

        $admin = User::where('role_id', Role::where('name', 'Administrador')->value('id'))->firstOrFail();

        DB::transaction(function () use ($admin) {
            $items = [];

            foreach ($this->catalogo() as $data) {
                $product = Product::create($data);
                $inventory = Inventory::create([
                    'code_inventory' => 'INV-'.$product->code,
                    'product_id' => $product->id,
                    'stock' => 0,
                    'total_value' => 0,
                ]);
                InventoryMovement::create([
                    'type' => 'creacion',
                    'inventory_id' => $inventory->id,
                    'user_id' => $admin->id,
                    'quantity' => 0,
                    'available' => 0,
                    'total_value' => 0,
                    'description' => 'Alta de producto nuevo en el catálogo',
                    'date' => now()->subDays(40),
                ]);
                $items[$product->code] = [$product, $inventory];
            }

            foreach ($this->compras() as $c) {
                $purchase = Purchase::create([
                    'number_bill' => $c['factura'],
                    'provider' => $c['proveedor'],
                    'date_bill' => now()->subDays($c['dias'])->toDateString(),
                    'total' => 0,
                    'registered_by' => $admin->id,
                ]);
                $total = 0;

                foreach ($c['lineas'] as [$code, $quantity, $price]) {
                    [$product, $inventory] = $items[$code];
                    $lineTotal = $quantity * $price;
                    $total += $lineTotal;

                    $detail = PurchaseDetail::create([
                        'purchase_id' => $purchase->id,
                        'product_id' => $product->id,
                        'quantity' => $quantity,
                        'price' => $price,
                        'total' => $lineTotal,
                    ]);

                    $inventory->stock += $quantity;
                    $inventory->total_value = round((float) $inventory->total_value + $lineTotal, 2);
                    $inventory->save();

                    InventoryMovement::create([
                        'type' => 'compra',
                        'purchase_detail_id' => $detail->id,
                        'inventory_id' => $inventory->id,
                        'user_id' => $admin->id,
                        'quantity' => $quantity,
                        'available' => $inventory->stock,
                        'purchase_cost' => $price,
                        'sale_cost' => 0,
                        'total_purchase_cost' => $lineTotal,
                        'total_sale_cost' => 0,
                        'total_profit' => 0,
                        'total_loss' => 0,
                        'total_value' => $inventory->total_value,
                        'description' => "Compra según factura {$purchase->number_bill}",
                        'date' => now()->subDays($c['dias']),
                    ]);
                }

                $purchase->update(['total' => $total]);
            }

            foreach ($this->ventas() as $v) {
                $sale = Sale::create([
                    'client' => $v['cliente'],
                    'date_bill' => now()->subDays($v['dias'])->toDateString(),
                    'total' => 0,
                    'profit' => 0,
                    'registered_by' => $admin->id,
                ]);
                $total = 0;
                $profit = 0;

                foreach ($v['lineas'] as [$code, $quantity]) {
                    [$product, $inventory] = $items[$code];

                    if ($inventory->stock < $quantity) {
                        throw new \RuntimeException("Datos de ejemplo: stock insuficiente para {$code}.");
                    }

                    $price = (float) $product->price;
                    $lineTotal = round($quantity * $price, 2);
                    $currentValue = (float) $inventory->total_value;
                    $lineCost = $quantity === $inventory->stock
                        ? $currentValue
                        : round($currentValue / $inventory->stock * $quantity, 2);
                    $lineProfit = round($lineTotal - $lineCost, 2);

                    $detail = SaleDetail::create([
                        'sale_id' => $sale->id,
                        'product_id' => $product->id,
                        'quantity' => $quantity,
                        'price' => $price,
                        'total' => $lineTotal,
                        'profit' => $lineProfit,
                    ]);

                    $inventory->stock -= $quantity;
                    $inventory->total_value = max(round($currentValue - $lineCost, 2), 0);
                    $inventory->save();

                    InventoryMovement::create([
                        'type' => 'venta',
                        'sale_detail_id' => $detail->id,
                        'inventory_id' => $inventory->id,
                        'user_id' => $admin->id,
                        'quantity' => $quantity,
                        'available' => $inventory->stock,
                        'purchase_cost' => round($lineCost / $quantity, 2),
                        'sale_cost' => $price,
                        'total_purchase_cost' => $lineCost,
                        'total_sale_cost' => $lineTotal,
                        'total_profit' => max($lineProfit, 0),
                        'total_loss' => max(-$lineProfit, 0),
                        'total_value' => $inventory->total_value,
                        'description' => "Venta #{$sale->id} a {$sale->client}",
                        'date' => now()->subDays($v['dias']),
                    ]);

                    $total += $lineTotal;
                    $profit += $lineProfit;
                }

                $sale->update(['total' => round($total, 2), 'profit' => round($profit, 2)]);
            }
        });
    }

    private function catalogo(): array
    {
        return [
            ['code' => 'LIC-001', 'name' => 'Ron añejo 7 años', 'description' => 'Botella de ron añejo', 'unit_of_measurement' => 'Botella', 'type_of_measurement' => 'Volumen 750 ml', 'price' => 1450, 'status' => true],
            ['code' => 'LIC-002', 'name' => 'Cerveza lata', 'description' => 'Cerveza nacional en lata', 'unit_of_measurement' => 'Lata', 'type_of_measurement' => 'Volumen 355 ml', 'price' => 65, 'status' => true],
            ['code' => 'LIC-003', 'name' => 'Whisky escocés etiqueta roja', 'description' => 'Whisky blended', 'unit_of_measurement' => 'Botella', 'type_of_measurement' => 'Volumen 750 ml', 'price' => 1900, 'status' => true],
            ['code' => 'LIC-004', 'name' => 'Vodka', 'description' => 'Vodka destilado', 'unit_of_measurement' => 'Botella', 'type_of_measurement' => 'Volumen 750 ml', 'price' => 950, 'status' => true],
            ['code' => 'LIC-005', 'name' => 'Vino tinto', 'description' => 'Vino tinto de mesa', 'unit_of_measurement' => 'Botella', 'type_of_measurement' => 'Volumen 750 ml', 'price' => 780, 'status' => true],
            ['code' => 'LIC-006', 'name' => 'Aguardiente', 'description' => 'Aguardiente nacional', 'unit_of_measurement' => 'Botella', 'type_of_measurement' => 'Volumen 750 ml', 'price' => 320, 'status' => true],
            ['code' => 'LIC-007', 'name' => 'Tequila reposado', 'description' => 'Tequila reposado', 'unit_of_measurement' => 'Botella', 'type_of_measurement' => 'Volumen 750 ml', 'price' => 1100, 'status' => true],
            ['code' => 'LIC-008', 'name' => 'Agua tónica', 'description' => 'Mezclador sin alcohol', 'unit_of_measurement' => 'Botella', 'type_of_measurement' => 'Volumen 1 L', 'price' => 85, 'status' => true],
        ];
    }

    // dias: días transcurridos desde hoy. lineas: [código, cantidad, costo unitario].
    private function compras(): array
    {
        return [
            ['proveedor' => 'Distribuidora La Esperanza', 'factura' => 'F-0001', 'dias' => 30, 'lineas' => [
                ['LIC-001', 24, 1000], ['LIC-002', 48, 42], ['LIC-003', 12, 1400],
            ]],
            ['proveedor' => 'Distribuidora La Esperanza', 'factura' => 'F-0002', 'dias' => 15, 'lineas' => [
                ['LIC-004', 12, 700], ['LIC-006', 24, 230], ['LIC-008', 12, 60],
            ]],
            ['proveedor' => 'Importadora del Pacífico', 'factura' => 'A-1043', 'dias' => 10, 'lineas' => [
                ['LIC-005', 18, 560], ['LIC-007', 6, 800], ['LIC-002', 24, 45],
            ]],
        ];
    }

    // dias: días transcurridos desde hoy. lineas: [código, cantidad].
    private function ventas(): array
    {
        return [
            ['cliente' => 'Juan Pérez', 'dias' => 20, 'lineas' => [['LIC-001', 2], ['LIC-002', 6]]],
            ['cliente' => 'Bar El Rincón', 'dias' => 12, 'lineas' => [['LIC-004', 3], ['LIC-006', 6], ['LIC-008', 2]]],
            ['cliente' => 'María López', 'dias' => 5, 'lineas' => [['LIC-003', 9]]],
            ['cliente' => 'Consumidor final', 'dias' => 2, 'lineas' => [['LIC-005', 4], ['LIC-002', 12]]],
        ];
    }
}
