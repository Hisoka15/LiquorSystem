<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class InventoryMovement extends Model
{
    protected $fillable = [
        'type', 'purchase_detail_id', 'sale_detail_id', 'inventory_id', 
        'user_id', 'quantity', 'available', 'purchase_cost', 'sale_cost', 
        'total_purchase_cost', 'total_sale_cost', 'total_profit', 
        'total_loss', 'total_value', 'description', 'date'
    ];

    // Kárdex inmutable: los asientos solo se insertan, nunca se modifican ni se borran.
    protected static function booted(): void
    {
        $block = fn () => throw new \LogicException('El kárdex es inmutable.');
        static::updating($block);
        static::deleting($block);
    }

    public function inventory()
    {
        return $this->belongsTo(Inventory::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function purchaseDetail()
    {
        return $this->belongsTo(PurchaseDetail::class);
    }

    public function saleDetail()
    {
        return $this->belongsTo(SaleDetail::class);
    }
}