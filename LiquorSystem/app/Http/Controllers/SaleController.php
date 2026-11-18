<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreSaleRequest;
use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleDetail;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class SaleController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => Sale::with(['user:id,name', 'details.product:id,code,name'])->latest()->get(),
        ]);
    }

    public function store(StoreSaleRequest $request): JsonResponse
    {
        try {
            $sale = DB::transaction(function () use ($request) {
                $total = 0.0;
                $profit = 0.0;

                $sale = Sale::create([
                    'client' => $request->client,
                    'date_bill' => $request->date_bill,
                    'total' => 0,
                    'profit' => 0,
                    'registered_by' => Auth::id(),
                    'observation' => $request->observation,
                ]);

                // Orden fijo de bloqueo por product_id: evita deadlocks entre ventas concurrentes
                $details = collect($request->details)->sortBy('product_id')->values();

                foreach ($details as $item) {
                    $quantity = (int) $item['quantity'];

                    $inventory = Inventory::where('product_id', $item['product_id'])
                        ->lockForUpdate()
                        ->first();

                    if (!$inventory) {
                        throw new \DomainException("No existe inventario para el producto ID {$item['product_id']}.");
                    }

                    // Verificación definitiva de stock, ya con la fila bloqueada
                    if ($inventory->stock < $quantity) {
                        throw new \DomainException(
                            "Stock insuficiente para el producto ID {$item['product_id']}: solicitado {$quantity}, disponible {$inventory->stock}."
                        );
                    }

                    // El precio de venta lo fija el servidor (nunca el cliente)
                    $price = (float) Product::findOrFail($item['product_id'])->price;
                    $lineTotal = round($quantity * $price, 2);

                    // Costo de salida = costo promedio vigente del inventario
                    $currentValue = (float) $inventory->total_value;
                    $lineCost = $quantity === $inventory->stock
                        ? $currentValue
                        : round($currentValue / $inventory->stock * $quantity, 2);
                    $lineProfit = round($lineTotal - $lineCost, 2);

                    $saleDetail = SaleDetail::create([
                        'sale_id' => $sale->id,
                        'product_id' => $item['product_id'],
                        'quantity' => $quantity,
                        'price' => $price,
                        'total' => $lineTotal,
                        'profit' => $lineProfit,
                        'observation' => $item['observation'] ?? null,
                    ]);

                    $newStock = $inventory->stock - $quantity;
                    $inventory->stock = $newStock;
                    $inventory->total_value = max(round($currentValue - $lineCost, 2), 0);
                    $inventory->save();

                    InventoryMovement::create([
                        'type' => 'venta',
                        'purchase_detail_id' => null,
                        'sale_detail_id' => $saleDetail->id,
                        'inventory_id' => $inventory->id,
                        'user_id' => Auth::id(),
                        'quantity' => $quantity,
                        'available' => $newStock,
                        'purchase_cost' => round($lineCost / $quantity, 2),
                        'sale_cost' => $price,
                        'total_purchase_cost' => $lineCost,
                        'total_sale_cost' => $lineTotal,
                        'total_profit' => max($lineProfit, 0),
                        'total_loss' => max(-$lineProfit, 0),
                        'total_value' => $inventory->total_value,
                        'description' => "Venta #{$sale->id} a {$sale->client}",
                        'date' => now(),
                    ]);

                    $total += $lineTotal;
                    $profit += $lineProfit;
                }

                $sale->update(['total' => round($total, 2), 'profit' => round($profit, 2)]);

                // Solo id y nombre del usuario: el comprobante no debe exponer más datos de la cuenta
                return $sale->load(['details.product', 'user:id,name']);
            }, 3); // reintenta hasta 3 veces ante deadlock

            return response()->json([
                'success' => true,
                'message' => 'Venta registrada exitosamente.',
                'data' => $sale,
            ], 201);
        } catch (\DomainException $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Error interno al procesar la venta.',
            ], 500);
        }
    }

    // Anula la venta y devuelve existencias y costo al inventario, todo en una transacción.
    public function cancel(Sale $sale): JsonResponse
    {
        try {
            DB::transaction(function () use ($sale) {
                $sale = Sale::whereKey($sale->id)->lockForUpdate()->firstOrFail();
                if ($sale->status === 'anulada') {
                    throw new \DomainException('La venta ya está anulada.');
                }

                foreach ($sale->details()->orderBy('product_id')->get() as $detail) {
                    $inventory = Inventory::where('product_id', $detail->product_id)->lockForUpdate()->firstOrFail();
                    // Se devuelve el mismo costo que salió con la venta, para que el valor del inventario cuadre.
                    $saleMovement = InventoryMovement::where('sale_detail_id', $detail->id)->where('type', 'venta')->firstOrFail();
                    $restoredCost = (float) $saleMovement->total_purchase_cost;

                    $newStock = $inventory->stock + $detail->quantity;
                    $inventory->stock = $newStock;
                    $inventory->total_value = round((float) $inventory->total_value + $restoredCost, 2);
                    $inventory->save();

                    InventoryMovement::create([
                        'type' => 'anulacion',
                        'purchase_detail_id' => null,
                        'sale_detail_id' => $detail->id,
                        'inventory_id' => $inventory->id,
                        'user_id' => Auth::id(),
                        'quantity' => $detail->quantity,
                        'available' => $newStock,
                        'purchase_cost' => round($restoredCost / $detail->quantity, 2),
                        'sale_cost' => 0,
                        'total_purchase_cost' => $restoredCost,
                        'total_sale_cost' => 0,
                        'total_profit' => 0,
                        'total_loss' => 0,
                        'total_value' => $inventory->total_value,
                        'description' => "Anulación de venta #{$sale->id} a {$sale->client}",
                        'date' => now(),
                    ]);
                }

                $sale->update(['status' => 'anulada']);
            }, 3);
        } catch (\DomainException $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 422);
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['success' => false, 'message' => 'Error interno al anular la venta.'], 500);
        }

        return response()->json(['success' => true, 'message' => 'Venta anulada. El stock se devolvió al inventario.']);
    }
}
