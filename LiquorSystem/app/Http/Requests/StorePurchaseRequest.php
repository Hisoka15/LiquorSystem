<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePurchaseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'provider' => 'required|string|max:255',
            'number_bill' => [
                'required', 'string', 'max:100',
                Rule::unique('purchases', 'number_bill')->where('provider', $this->input('provider')),
            ],
            'date_bill' => 'required|date',
            'observation' => 'nullable|string',
            'details' => 'required|array|min:1',
            // Un producto dado de baja no puede recibir stock nuevo (igual que en ventas).
            'details.*.product_id' => ['required', Rule::exists('products', 'id')->where('status', true)],
            'details.*.quantity' => 'required|integer|min:1',
            'details.*.price' => 'required|numeric|min:0',
            'details.*.observation' => 'nullable|string',
        ];
    }

    public function messages(): array
    {
        return [
            'provider.required' => 'El nombre del proveedor es obligatorio.',
            'number_bill.required' => 'El número de factura es obligatorio.',
            'number_bill.unique' => 'Este número de factura ya ha sido registrado.',
            'date_bill.required' => 'La fecha de la factura es obligatoria.',
            'details.required' => 'La compra debe contener al menos un producto.',
            'details.min' => 'La compra debe contener al menos un producto.',
            'details.*.product_id.required' => 'El producto es obligatorio en cada línea.',
            'details.*.product_id.exists' => 'El producto no existe o está dado de baja.',
            'details.*.quantity.required' => 'La cantidad es obligatoria.',
            'details.*.quantity.integer' => 'La cantidad debe ser un número entero.',
            'details.*.quantity.min' => 'La cantidad debe ser al menos 1.',
            'details.*.price.required' => 'El precio de compra unitario es obligatorio.',
            'details.*.price.min' => 'El precio no puede ser negativo.',
        ];
    }
}