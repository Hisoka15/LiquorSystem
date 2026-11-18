<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inventory_movements', function (Blueprint $table) {
            $table->id();
            $table->string('type'); // 'in' o 'out'
            $table->foreignId('purchase_detail_id')->nullable()->constrained('purchase_details')->nullOnDelete();
            $table->foreignId('sale_detail_id')->nullable()->constrained('sale_details')->nullOnDelete();
            $table->foreignId('inventory_id')->constrained('inventories')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users');
            $table->integer('quantity');
            $table->integer('available')->default(0);
            $table->decimal('purchase_cost', 10, 2)->nullable();
            $table->decimal('sale_cost', 10, 2)->nullable();
            $table->decimal('total_purchase_cost', 12, 2)->nullable();
            $table->decimal('total_sale_cost', 12, 2)->nullable();
            $table->decimal('total_profit', 12, 2)->nullable();
            $table->decimal('total_loss', 12, 2)->nullable();
            $table->decimal('total_value', 12, 2)->nullable();
            $table->text('description')->nullable();
            $table->timestamp('date');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_movements');
    }
};