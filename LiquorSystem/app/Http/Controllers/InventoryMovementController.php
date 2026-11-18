<?php

namespace App\Http\Controllers;

use App\Models\InventoryMovement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

// Kárdex: solo lectura. Los movimientos se insertan desde compras, ventas y anulaciones.
class InventoryMovementController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'product_id' => 'nullable|integer|exists:products,id',
            'type' => 'nullable|in:compra,venta,anulacion,baja,creacion',
        ]);

        $movements = InventoryMovement::with(['inventory.product:id,code,name', 'user:id,name'])
            ->when($filters['product_id'] ?? null, fn ($q, $id) => $q->whereHas('inventory', fn ($i) => $i->where('product_id', $id)))
            ->when($filters['type'] ?? null, fn ($q, $type) => $q->where('type', $type))
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->get();

        return response()->json(['success' => true, 'data' => $movements]);
    }
}
