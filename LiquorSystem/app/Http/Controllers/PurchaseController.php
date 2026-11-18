<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePurchaseRequest;
use App\Models\Purchase;
use App\Models\PurchaseDetail;
use App\Models\Inventory;
use App\Models\InventoryMovement;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Database\Eloquent\ModelNotFoundException;

class PurchaseController extends Controller
{
    public function index(): JsonResponse
    {
        $purchases = Purchase::with(['user', 'details.product'])->latest()->get();
        return response()->json([
            'success' => true,
            'data' => $purchases
        ], 200);
    }

    public function show(Purchase $purchase): JsonResponse
    {
        $purchase->load(['user', 'details.product']);
        return response()->json([
            'success' => true,
            'data' => $purchase
        ], 200);
    }

    public function store(StorePurchaseRequest $request): JsonResponse
    {
        try {
            $result = DB::transaction(function () use ($request) {
                $calculatedTotal = 0;
                $warnings = [];

                // Cabecera con total inicial en 0; el total real se calcula al final
                $purchase = Purchase::create([
                    'number_bill' => $request->number_bill,
                    'provider' => $request->provider,
                    'date_bill' => $request->date_bill,
                    'total' => 0,
                    'registered_by' => Auth::id(),
                    'observation' => $request->observation,
                ]);

                // Orden fijo de bloqueo por product_id: evita deadlocks entre compras concurrentes
                $details = collect($request->details)->sortBy('product_id')->values();

                foreach ($details as $item) {
                    $quantity = $item['quantity'];
                    $price = $item['price'];
                    $lineTotal = $quantity * $price;
                    $calculatedTotal += $lineTotal;

                    // Bloqueo del inventario para prevenir concurrencia
                    $inventory = Inventory::where('product_id', $item['product_id'])
                        ->lockForUpdate()
                        ->first();

                    if (!$inventory) {
                        throw new \DomainException("No existe un registro de inventario para el producto ID {$item['product_id']}.");
                    }

                    // Snapshot del precio de compra
                    $purchaseDetail = PurchaseDetail::create([
                        'purchase_id' => $purchase->id,
                        'product_id' => $item['product_id'],
                        'quantity' => $quantity,
                        'price' => $price,
                        'total' => $lineTotal,
                        'observation' => $item['observation'] ?? null,
                    ]);

                    // Costo Promedio Ponderado: el valor se acumula, no se sobrescribe
                    $newStock = $inventory->stock + $quantity;
                    $previousValue = $inventory->total_value ?? 0;
                    $newTotalValue = round($previousValue + ($quantity * $price), 2);
                    $inventory->stock = $newStock;
                    $inventory->total_value = $newTotalValue;
                    $inventory->save();

                    // Movimiento de kárdex: toda compra debe dejar rastro
                    InventoryMovement::create([
                        'type' => 'compra',
                        'purchase_detail_id' => $purchaseDetail->id,
                        'sale_detail_id' => null,
                        'inventory_id' => $inventory->id,
                        'user_id' => Auth::id(),
                        'quantity' => $quantity,
                        'available' => $newStock,
                        'purchase_cost' => $price,
                        'sale_cost' => 0,
                        'total_purchase_cost' => $lineTotal,
                        'total_sale_cost' => 0,
                        'total_profit' => 0,
                        'total_loss' => 0,
                        'total_value' => $newTotalValue,
                        'description' => "Compra según factura {$purchase->number_bill}",
                        'date' => now(),
                    ]);

                    // Alerta de stock bajo (umbral: 5 unidades)
                    if ($newStock <= 5) {
                        $warnings[] = "El producto ID {$item['product_id']} se encuentra en nivel bajo de stock ({$newStock} unidades disponibles).";
                    }
                }

                // Total real calculado en el servidor
                $purchase->update(['total' => $calculatedTotal]);

                return [
                    'purchase' => $purchase->load('details.product'),
                    'warnings' => $warnings
                ];
            }, 3); // reintenta hasta 3 veces ante deadlock

            return response()->json([
                'success' => true,
                'message' => 'Compra registrada exitosamente.',
                'data' => $result['purchase'],
                'warnings' => $result['warnings']
            ], 201);

        } catch (\DomainException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage()
            ], 422);
        } catch (QueryException $e) {
            // 23000 = violación de integridad; 1062 = entrada duplicada (UNIQUE provider+number_bill).
            // Otras violaciones (FK, NOT NULL) son fallos reales y van al 500.
            if ($e->getCode() === '23000' && ($e->errorInfo[1] ?? null) === 1062) {
                return response()->json([
                    'success' => false,
                    'message' => 'El número de factura ya ha sido registrado para este proveedor.'
                ], 422);
            }

            return $this->serverError($e);
        } catch (\Throwable $e) {
            return $this->serverError($e);
        }
    }

    private function serverError(\Throwable $e): JsonResponse
    {
        report($e);

        return response()->json([
            'success' => false,
            'message' => 'Error interno al procesar la compra.'
        ], 500);
    }

 
}