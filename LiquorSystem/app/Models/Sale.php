<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Sale extends Model
{
    protected $fillable = ['client', 'date_bill', 'total', 'observation', 'registered_by', 'profit', 'status'];

    public function user()
    {
        return $this->belongsTo(User::class, 'registered_by');
    }

    public function details()
    {
        return $this->hasMany(SaleDetail::class);
    }
}