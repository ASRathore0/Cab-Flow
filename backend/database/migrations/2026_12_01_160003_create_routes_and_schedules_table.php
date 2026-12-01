<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('routes', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('origin_city');
            $table->string('destination_city');
            $table->unsignedInteger('distance_km')->default(0);
            $table->unsignedInteger('estimated_duration_minutes')->default(0);
            $table->decimal('base_fare', 10, 2)->default(499.00);
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('route_stops', function (Blueprint $table) {
            $table->id();
            $table->foreignId('route_id')->constrained('routes')->cascadeOnDelete();
            $table->string('stop_name');
            $table->string('city');
            $table->unsignedSmallInteger('stop_order');
            $table->unsignedInteger('arrival_offset_minutes')->default(0);
            $table->decimal('fare_from_origin', 10, 2)->default(0);
            $table->decimal('fare_to_destination', 10, 2)->default(499.00);
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->string('landmark')->nullable();
            $table->boolean('is_pickup')->default(true);
            $table->boolean('is_drop')->default(true);
            $table->timestamps();

            $table->index(['route_id', 'stop_order']);
        });

        Schema::create('schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('route_id')->constrained('routes')->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained('vehicles');
            $table->foreignId('driver_id')->nullable()->constrained('drivers')->nullOnDelete();
            $table->date('departure_date');
            $table->time('departure_time');
            $table->time('arrival_time')->nullable();
            $table->decimal('fare_per_seat', 10, 2)->default(499.00);
            $table->unsignedTinyInteger('seat_capacity');
            $table->boolean('is_recurring')->default(false);
            $table->json('recurrence_days')->nullable();
            $table->boolean('booking_closed')->default(false);
            $table->enum('status', ['scheduled', 'boarding', 'started', 'completed', 'cancelled'])->default('scheduled');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['departure_date', 'status']);
            $table->index(['route_id', 'departure_date']);
        });

        Schema::create('schedule_seats', function (Blueprint $table) {
            $table->id();
            $table->foreignId('schedule_id')->constrained('schedules')->cascadeOnDelete();
            $table->foreignId('vehicle_seat_id')->constrained('vehicle_seats')->cascadeOnDelete();
            $table->string('seat_code', 16);
            $table->enum('status', ['available', 'locked', 'booked', 'blocked'])->default('available');
            $table->string('locked_by_token', 80)->nullable()->index();
            $table->timestamp('locked_until')->nullable()->index();
            $table->unsignedBigInteger('booking_id')->nullable()->index();
            $table->timestamps();

            $table->unique(['schedule_id', 'seat_code']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('schedule_seats');
        Schema::dropIfExists('schedules');
        Schema::dropIfExists('route_stops');
        Schema::dropIfExists('routes');
    }
};
