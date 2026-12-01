<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->string('pnr', 24)->unique();
            $table->foreignId('customer_id')->nullable()->constrained('customers')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('schedule_id')->constrained('schedules');
            $table->foreignId('pickup_stop_id')->constrained('route_stops');
            $table->foreignId('drop_stop_id')->constrained('route_stops');
            $table->string('pickup_name');
            $table->string('drop_name');
            $table->string('contact_name');
            $table->string('contact_phone', 20)->index();
            $table->string('contact_email')->nullable();
            $table->unsignedTinyInteger('passenger_count');
            $table->decimal('fare_per_seat', 10, 2);
            $table->decimal('subtotal', 10, 2);
            $table->decimal('tax_amount', 10, 2)->default(0);
            $table->decimal('discount_amount', 10, 2)->default(0);
            $table->decimal('total_amount', 10, 2);
            $table->string('promo_code', 32)->nullable();
            $table->enum('payment_method', ['razorpay', 'cash'])->default('razorpay');
            $table->enum('payment_status', ['pending', 'paid', 'failed', 'refunded', 'partially_refunded'])->default('pending');
            $table->enum('booking_status', ['pending', 'confirmed', 'boarded', 'completed', 'cancelled', 'no_show'])->default('pending');
            $table->text('special_instructions')->nullable();
            $table->string('qr_token', 64)->unique();
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['schedule_id', 'booking_status']);
        });

        Schema::create('booking_passengers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->string('seat_code', 16);
            $table->string('full_name');
            $table->unsignedTinyInteger('age')->nullable();
            $table->enum('gender', ['male', 'female', 'other'])->nullable();
            $table->string('phone', 20)->nullable();
            $table->enum('boarding_status', ['pending', 'boarded', 'no_show'])->default('pending');
            $table->timestamps();
        });

        Schema::create('booking_seats', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->foreignId('schedule_seat_id')->constrained('schedule_seats');
            $table->string('seat_code', 16);
            $table->decimal('fare', 10, 2);
            $table->timestamps();

            $table->unique(['schedule_seat_id', 'booking_id']);
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->enum('gateway', ['razorpay', 'cash'])->default('razorpay');
            $table->string('razorpay_order_id', 80)->nullable()->index();
            $table->string('razorpay_payment_id', 80)->nullable()->index();
            $table->string('razorpay_signature', 255)->nullable();
            $table->decimal('amount', 10, 2);
            $table->string('currency', 8)->default('INR');
            $table->enum('status', ['created', 'captured', 'failed', 'pending_cash', 'collected_cash', 'refunded'])->default('created');
            $table->json('raw_payload')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
        });

        Schema::create('cancellations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->foreignId('requested_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('reason')->nullable();
            $table->decimal('cancellation_fee', 10, 2)->default(0);
            $table->decimal('refund_amount', 10, 2)->default(0);
            $table->enum('status', ['requested', 'approved', 'rejected', 'processed'])->default('requested');
            $table->text('admin_note')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();
        });

        Schema::create('refunds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cancellation_id')->nullable()->constrained('cancellations')->nullOnDelete();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->foreignId('payment_id')->nullable()->constrained('payments')->nullOnDelete();
            $table->string('gateway_refund_id', 80)->nullable();
            $table->decimal('amount', 10, 2);
            $table->enum('status', ['pending', 'initiated', 'processed', 'failed'])->default('pending');
            $table->json('gateway_response')->nullable();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('refunds');
        Schema::dropIfExists('cancellations');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('booking_seats');
        Schema::dropIfExists('booking_passengers');
        Schema::dropIfExists('bookings');
    }
};
