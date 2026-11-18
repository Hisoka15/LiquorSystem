<?php

namespace App\Http\Requests;

use App\Models\Inventory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreSaleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // shortcut: RBAC (sales.create) se aplica en el bloque de permisos
    }

    public function rules(): array
    {
        return [
            'client' => 'required|string|max:255',
            'date_bill' => 'required|date',
            'observation' => 'nullable|string',
            'details' => 'required|array|min:1',
            'details.*.product_id' => [
                'required', 'integer',
                Rule::exists('products', 'id')->where('status', true),
            ],
            'details.*.quantity' => 'required|integer|min:1',
            'details.*.observation' => 'nullable|string',
        ];
    }

    /**
     * Pre-chequeo de stock (sin bloqueo, solo para fallar rápido con 422).
     * La verificación definitiva ocurre dentro de la transacción con lockForUpdate().
     */
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $requested = collect($this->input('details'))
                ->groupBy('product_id')
                ->map(fn ($lines) => $lines->sum('quantity'));

            $stocks = Inventory::whereIn('product_id', $requested->keys())->pluck('stock', 'product_id');

            foreach ($requested as $productId => $quantity) {
                if (!$stocks->has($productId)) {
                    $validator->errors()->add('details', "No existe inventario para el producto ID {$productId}.");
                } elseif ($quantity > $stocks[$productId]) {
                    $validator->errors()->add(
                        'details',
                        "Stock insuficiente para el producto ID {$productId}: solicitado {$quantity}, disponible {$stocks[$productId]}."
                    );
                }
            }
        }];
    }

    public function messages(): array
    {
        return [
            'client.required' => 'El nombre del cliente es obligatorio.',
            'date_bill.required' => 'La fecha de la venta es obligatoria.',
            'details.required' => 'La venta debe contener al menos un producto.',
            'details.min' => 'La venta debe contener al menos un producto.',
            'details.*.product_id.required' => 'El producto es obligatorio en cada línea.',
            'details.*.product_id.exists' => 'El producto no existe o está inactivo.',
            'details.*.quantity.required' => 'La cantidad es obligatoria.',
            'details.*.quantity.integer' => 'La cantidad debe ser un número entero.',
            'details.*.quantity.min' => 'La cantidad debe ser al menos 1.',
        ];
    }
}
