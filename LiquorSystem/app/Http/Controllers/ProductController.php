<?php

namespace App\Http\Controllers;

use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class ProductController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['success' => true, 'data' => Product::with('inventories')->get()]);
    }

    public function show(Product $product): JsonResponse
    {
        return response()->json(['success' => true, 'data' => $product]);
    }

    public function store(Request $request): JsonResponse
    {
        $product = DB::transaction(function () use ($request) {
            $product = Product::create($this->validated($request));
            $inventory = Inventory::create([
                'code_inventory' => 'INV-' . $product->code,
                'product_id' => $product->id,
                'stock' => 0,
                'total_value' => 0,
            ]);

            // Alta en el kárdex: deja trazabilidad desde que el producto existe.
            InventoryMovement::create([
                'type' => 'creacion',
                'purchase_detail_id' => null,
                'sale_detail_id' => null,
                'inventory_id' => $inventory->id,
                'user_id' => Auth::id(),
                'quantity' => 0,
                'available' => 0,
                'total_value' => 0,
                'description' => 'Alta de producto nuevo en el catálogo',
                'date' => now(),
            ]);

            return $product;
        });

        return response()->json(['success' => true, 'message' => 'Producto creado exitosamente.', 'data' => $product], 201);
    }

    public function update(Request $request, Product $product): JsonResponse
    {
        $data = $this->validated($request, $product);
        // Solo la baja (destroy) desactiva: así se valida el stock y se registra en el kárdex.
        if (($data['status'] ?? true) === false && $product->status) {
            return response()->json(['success' => false, 'message' => 'Para dar de baja al producto use la acción "Dar de baja".'], 422);
        }
        $product->update($data);

        return response()->json(['success' => true, 'message' => 'Producto actualizado exitosamente.', 'data' => $product]);
    }

    public function destroy(Product $product): JsonResponse
    {
        if (!$product->status) {
            return response()->json(['success' => false, 'message' => 'El producto ya está dado de baja.'], 422);
        }

        return DB::transaction(function () use ($product) {
            // Bloquea el inventario: una venta no puede colarse entre la verificación del stock y la baja.
            $inventory = $product->inventory()->lockForUpdate()->firstOrFail();
            if ($inventory->stock > 0) {
                return response()->json([
                    'success' => false,
                    'message' => "No se puede dar de baja al producto porque aún tiene stock disponible ({$inventory->stock} unidades). Debe estar en 0.",
                ], 422);
            }

            // Baja lógica: nunca DELETE físico (compras y ventas referencian el producto, FK 1451).
            $product->update(['status' => false]);

            InventoryMovement::create([
                'type' => 'baja',
                'purchase_detail_id' => null,
                'sale_detail_id' => null,
                'inventory_id' => $inventory->id,
                'user_id' => Auth::id(),
                'quantity' => 0,
                'available' => 0,
                'total_value' => 0,
                'description' => 'Baja de producto del catálogo',
                'date' => now(),
            ]);

            return response()->json(['success' => true, 'message' => 'Producto dado de baja. Su historial se conserva en el kárdex.']);
        });
    }

    private function validated(Request $request, ?Product $product = null): array
    {
        $data = $request->validate([
            'code' => 'required|string|max:255|unique:products,code' . ($product ? ',' . $product->id : ''),
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'unit_of_measurement' => 'required|string|max:255',
            'type_of_measurement' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
            'status' => 'sometimes|boolean',
        ]);
        if (array_key_exists('status', $data)) {
            $data['status'] = $request->boolean('status'); // "0" y "false" deben ser falso
        }

        return $data;
    }
}
