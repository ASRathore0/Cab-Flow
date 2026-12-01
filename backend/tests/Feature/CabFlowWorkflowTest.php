<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Payment;
use App\Models\Schedule;
use App\Models\ScheduleSeat;
use App\Models\User;
use Database\Seeders\CabFlowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CabFlowWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CabFlowSeeder::class);
    }

    public function test_public_meta_and_trip_search_return_seeded_routes_and_schedules(): void
    {
        $metaRes = $this->getJson('/api/meta');
        $metaRes->assertStatus(200)
            ->assertJsonFragment(['origin_city' => 'Gopalganj', 'destination_city' => 'Patna'])
            ->assertJsonFragment(['origin_city' => 'Patna', 'destination_city' => 'Gopalganj']);

        $today = now()->format('Y-m-d');
        $searchRes = $this->getJson("/api/trips/search?from=Jamunha+Petrol+Pump&to=Patna+Gandhi+Maidan&date={$today}&passengers=1");
        $searchRes->assertStatus(200);
        $this->assertGreaterThanOrEqual(1, $searchRes->json('count'));
    }

    public function test_seat_locking_prevents_double_booking_and_cash_booking_generates_pdf(): void
    {
        $tomorrow = now()->addDay()->format('Y-m-d');
        $schedule = Schedule::with('route.stops')
            ->where('departure_date', $tomorrow)
            ->where('departure_time', '05:00:00')
            ->firstOrFail();

        $stops = $schedule->route->stops->sortBy('stop_order')->values();

        // User 1 locks seat M2
        $lock1 = $this->postJson("/api/trips/{$schedule->id}/seats/lock", [
            'seat_codes' => ['M2'],
        ]);
        $lock1->assertStatus(200)->assertJsonStructure(['lock_token', 'locked_until']);
        $token1 = $lock1->json('lock_token');

        // User 2 tries to lock same seat M2 -> 409 Conflict
        $lock2 = $this->postJson("/api/trips/{$schedule->id}/seats/lock", [
            'seat_codes' => ['M2'],
        ]);
        $lock2->assertStatus(409);

        // User 1 completes cash booking
        $bookRes = $this->postJson('/api/bookings', [
            'schedule_id' => $schedule->id,
            'pickup_stop_id' => $stops[0]->id,
            'drop_stop_id' => $stops[4]->id,
            'seat_codes' => ['M2'],
            'lock_token' => $token1,
            'contact_name' => 'Ravi Kumar',
            'contact_phone' => '9876501234',
            'promo_code' => 'BIHAR50',
            'payment_method' => 'cash',
            'passengers' => [
                ['seat_code' => 'M2', 'full_name' => 'Ravi Kumar', 'age' => 31, 'gender' => 'male'],
            ],
        ]);
        $bookRes->assertStatus(201);
        $pnr = $bookRes->json('booking.pnr');
        $bookingId = $bookRes->json('booking.id');
        $qrToken = $bookRes->json('booking.qr_token');
        $this->assertEquals(449.0, (float) $bookRes->json('booking.total_amount')); // 499 - 50 promo

        // Seat M2 must now be booked
        $this->assertDatabaseHas('schedule_seats', [
            'schedule_id' => $schedule->id,
            'seat_code' => 'M2',
            'status' => 'booked',
            'booking_id' => $bookingId,
        ]);

        // PDF Ticket endpoint streams valid PDF
        $pdfRes = $this->get("/api/bookings/{$pnr}/ticket-pdf?token={$qrToken}");
        $pdfRes->assertStatus(200);
        $this->assertStringContainsString('application/pdf', (string) $pdfRes->headers->get('Content-Type'));

        // Guest lookup works with PNR + Phone
        $lookupRes = $this->postJson('/api/bookings/lookup', [
            'pnr' => $pnr,
            'phone' => '9876501234',
        ]);
        $lookupRes->assertStatus(200)->assertJsonPath('booking.pnr', $pnr);

        // Cancellation releases seat M2 back to available
        $cancelRes = $this->postJson("/api/bookings/{$bookingId}/cancel", [
            'reason' => 'Plan changed',
            'phone' => '9876501234',
        ]);
        $cancelRes->assertStatus(200);
        $this->assertDatabaseHas('schedule_seats', [
            'schedule_id' => $schedule->id,
            'seat_code' => 'M2',
            'status' => 'available',
            'booking_id' => null,
        ]);
    }

    public function test_role_based_access_and_driver_trip_workflow(): void
    {
        $customer = User::where('phone', '9876543210')->firstOrFail();
        $driver = User::where('phone', '9835011223')->firstOrFail();
        $admin = User::where('email', 'admin@cabflow.in')->firstOrFail();

        // Customer blocked from admin & driver endpoints
        $this->actingAs($customer, 'sanctum')->getJson('/api/admin/overview')->assertStatus(403);
        $this->actingAs($customer, 'sanctum')->getJson('/api/driver/dashboard')->assertStatus(403);

        // Admin can fetch overview KPIs
        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/overview')
            ->assertStatus(200)
            ->assertJsonStructure(['kpis' => ['total_bookings', 'total_revenue', 'occupancy_rate']]);

        // Driver advances today's assigned trip workflow: scheduled -> boarding -> started -> completed
        $today = now()->format('Y-m-d');
        $driverTrip = Schedule::where('driver_id', $driver->driver->id)
            ->where('departure_date', $today)
            ->firstOrFail();

        $this->actingAs($driver, 'sanctum')
            ->patchJson("/api/driver/trips/{$driverTrip->id}/status", ['status' => 'boarding'])
            ->assertStatus(200);
        $this->actingAs($driver, 'sanctum')
            ->patchJson("/api/driver/trips/{$driverTrip->id}/status", ['status' => 'started'])
            ->assertStatus(200);
        $this->actingAs($driver, 'sanctum')
            ->patchJson("/api/driver/trips/{$driverTrip->id}/status", ['status' => 'completed'])
            ->assertStatus(200);

        $this->assertDatabaseHas('schedules', ['id' => $driverTrip->id, 'status' => 'completed']);
    }

    public function test_razorpay_signature_verification_enforces_hmac(): void
    {
        config(['services.razorpay.key_id' => 'rzp_test_key', 'services.razorpay.key_secret' => 'rzp_test_secret']);

        $booking = Booking::where('payment_method', 'cash')->firstOrFail();
        $payment = Payment::create([
            'booking_id' => $booking->id,
            'gateway' => 'razorpay',
            'razorpay_order_id' => 'order_test_123',
            'amount' => $booking->total_amount,
            'currency' => 'INR',
            'status' => 'created',
        ]);

        // Invalid signature rejected
        $this->postJson("/api/bookings/{$booking->id}/razorpay/verify", [
            'razorpay_order_id' => 'order_test_123',
            'razorpay_payment_id' => 'pay_test_456',
            'razorpay_signature' => 'bad_signature',
        ])->assertStatus(400);

        // Valid HMAC-SHA256 signature accepted
        $validSig = hash_hmac('sha256', 'order_test_123|pay_test_456', 'rzp_test_secret');
        $this->postJson("/api/bookings/{$booking->id}/razorpay/verify", [
            'razorpay_order_id' => 'order_test_123',
            'razorpay_payment_id' => 'pay_test_456',
            'razorpay_signature' => $validSig,
        ])->assertStatus(200);

        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'status' => 'captured']);
    }
}
