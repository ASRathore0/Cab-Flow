<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('full_name');
            $table->string('phone', 20)->index();
            $table->string('email')->nullable();
            $table->string('emergency_contact', 20)->nullable();
            $table->string('default_pickup_stop')->nullable();
            $table->string('referral_code', 24)->nullable()->unique();
            $table->string('referred_by', 24)->nullable();
            $table->boolean('is_blocked')->default(false);
            $table->timestamps();
        });

        Schema::create('saved_passengers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained('customers')->cascadeOnDelete();
            $table->string('name');
            $table->unsignedTinyInteger('age')->nullable();
            $table->enum('gender', ['male', 'female', 'other'])->nullable();
            $table->string('phone', 20)->nullable();
            $table->timestamps();
        });

        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->string('registration_number', 32)->unique();
            $table->string('model');
            $table->string('vehicle_type', 64); // e.g., SUV / 7-Seater MPV, 6-Seater Luxury MPV
            $table->unsignedTinyInteger('seat_capacity');
            $table->boolean('has_ac')->default(true);
            $table->json('seat_layout_config'); // rows/columns definition
            $table->string('photo_url')->nullable();
            $table->json('amenities')->nullable();
            $table->enum('status', ['active', 'maintenance', 'inactive'])->default('active');
            $table->timestamps();
        });

        Schema::create('vehicle_seats', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->string('seat_code', 16); // e.g., F1, M1, M2, M3, R1, R2
            $table->string('seat_label', 64);
            $table->unsignedTinyInteger('row_index');
            $table->unsignedTinyInteger('col_index');
            $table->enum('seat_type', ['driver', 'window', 'middle', 'aisle'])->default('window');
            $table->boolean('is_bookable')->default(true);
            $table->decimal('extra_fare', 10, 2)->default(0);
            $table->timestamps();

            $table->unique(['vehicle_id', 'seat_code']);
        });

        Schema::create('drivers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('full_name');
            $table->string('phone', 20)->unique();
            $table->string('license_number', 64)->unique();
            $table->date('license_expiry')->nullable();
            $table->foreignId('assigned_vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
            $table->enum('status', ['active', 'on_leave', 'inactive'])->default('active');
            $table->decimal('rating', 3, 2)->default(4.90);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('drivers');
        Schema::dropIfExists('vehicle_seats');
        Schema::dropIfExists('vehicles');
        Schema::dropIfExists('saved_passengers');
        Schema::dropIfExists('customers');
    }
};
