<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Purchase extends Model
{
    protected $fillable = ['number_bill', 'provider', 'date_bill', 'total', 'registered_by', 'observation'];

    public function user()
    {
        return $this->belongsTo(User::class, 'registered_by');
    }

    public function details()
    {
        return $this->hasMany(PurchaseDetail::class);
    }
}