<?php

namespace Database\Seeders;

use App\Models\Booking;
use App\Models\BookingPassenger;
use App\Models\BookingSeat;
use App\Models\Customer;
use App\Models\Driver;
use App\Models\DriverAssignment;
use App\Models\Payment;
use App\Models\PricingRule;
use App\Models\Review;
use App\Models\Role;
use App\Models\Route;
use App\Models\RouteStop;
use App\Models\SavedPassenger;
use App\Models\Schedule;
use App\Models\ScheduleSeat;
use App\Models\Setting;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleSeat;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class CabFlowSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Roles
        $adminRole = Role::firstOrCreate(['name' => 'admin'], ['display_name' => 'Administrator', 'description' => 'Full platform access']);
        $dispatcherRole = Role::firstOrCreate(['name' => 'dispatcher'], ['display_name' => 'Dispatcher', 'description' => 'Operations & trip dispatch']);
        $driverRole = Role::firstOrCreate(['name' => 'driver'], ['display_name' => 'Driver', 'description' => 'Assigned trip & boarding management']);
        $customerRole = Role::firstOrCreate(['name' => 'customer'], ['display_name' => 'Customer', 'description' => 'Passenger account']);

        // 2. Settings
        $settings = [
            ['company_name', 'Sunny Taxi Services', 'general', 'string', 'Brand display name'],
            ['support_phone', '9006066877', 'contact', 'string', 'Primary booking & support helpline'],
            ['support_whatsapp', '919006066877', 'contact', 'string', 'WhatsApp helpline with country code'],
            ['support_email', 'support@cabflow.in', 'contact', 'string', 'Customer care email'],
            ['office_address', 'Near Jamunha Petrol Pump, Gopalganj, Bihar 841428', 'contact', 'string', 'Primary dispatch office'],
            ['allow_guest_booking', '1', 'booking', 'boolean', 'Allow booking without login'],
            ['allow_cash_payment', '1', 'payment', 'boolean', 'Allow Pay Cash to Driver'],
            ['seat_hold_minutes', '5', 'booking', 'integer', 'Minutes to temporarily hold selected seats'],
            ['free_cancellation_hours', '12', 'cancellation', 'integer', 'Hours before departure for 0% cancellation fee'],
            ['cancellation_fee_percent', '20', 'cancellation', 'integer', 'Standard cancellation fee percentage'],
            ['late_cancellation_fee_percent', '50', 'cancellation', 'integer', 'Late (<2h) cancellation fee percentage'],
            ['tax_percent', '0', 'pricing', 'integer', 'GST/Tax percentage on fare'],
            ['convenience_fee', '0', 'pricing', 'integer', 'Platform convenience fee per booking'],
        ];
        foreach ($settings as [$key, $val, $group, $type, $desc]) {
            Setting::updateOrCreate(['key' => $key], [
                'value' => $val,
                'group' => $group,
                'type' => $type,
                'description' => $desc,
            ]);
        }

        // 3. Users (Admin, Dispatcher, Customers, Drivers)
        $adminUser = User::firstOrCreate(
            ['email' => 'admin@cabflow.in'],
            [
                'role_id' => $adminRole->id,
                'name' => 'Vikramaditya Singh',
                'phone' => '9006066877',
                'password' => Hash::make('Password@123'),
                'status' => 'active',
                'email_verified_at' => now(),
                'phone_verified_at' => now(),
            ]
        );

        User::firstOrCreate(
            ['email' => 'dispatch@cabflow.in'],
            [
                'role_id' => $dispatcherRole->id,
                'name' => 'Prakash Mishra',
                'phone' => '9006066878',
                'password' => Hash::make('Password@123'),
                'status' => 'active',
                'email_verified_at' => now(),
                'phone_verified_at' => now(),
            ]
        );

        $cust1User = User::firstOrCreate(
            ['phone' => '9876543210'],
            [
                'role_id' => $customerRole->id,
                'name' => 'Ankit Sharma',
                'email' => 'ankit@example.com',
                'password' => Hash::make('Password@123'),
                'status' => 'active',
                'phone_verified_at' => now(),
            ]
        );
        $customer1 = Customer::firstOrCreate(
            ['user_id' => $cust1User->id],
            [
                'full_name' => 'Ankit Sharma',
                'phone' => '9876543210',
                'email' => 'ankit@example.com',
                'default_pickup_stop' => 'Siwan',
                'referral_code' => 'ANKIT499',
            ]
        );
        SavedPassenger::firstOrCreate(
            ['customer_id' => $customer1->id, 'name' => 'Ankit Sharma'],
            ['age' => 29, 'gender' => 'male', 'phone' => '9876543210']
        );
        SavedPassenger::firstOrCreate(
            ['customer_id' => $customer1->id, 'name' => 'Sunita Devi'],
            ['age' => 54, 'gender' => 'female', 'phone' => '9876543211']
        );

        $cust2User = User::firstOrCreate(
            ['phone' => '9934567890'],
            [
                'role_id' => $customerRole->id,
                'name' => 'Priya Verma',
                'email' => 'priya@example.com',
                'password' => Hash::make('Password@123'),
                'status' => 'active',
                'phone_verified_at' => now(),
            ]
        );
        $customer2 = Customer::firstOrCreate(
            ['user_id' => $cust2User->id],
            [
                'full_name' => 'Priya Verma',
                'phone' => '9934567890',
                'email' => 'priya@example.com',
                'default_pickup_stop' => 'Jamunha Petrol Pump',
                'referral_code' => 'PRIYA499',
            ]
        );

        // 4. Vehicles & Seat Maps
        $layout7Seater = [
            'rows' => 3,
            'cols' => 3,
            'description' => '1+1 Front (Driver + Co-Driver), 3 Middle Bench, 2 Rear Comfort',
        ];
        $layout6Seater = [
            'rows' => 3,
            'cols' => 3,
            'description' => '1+1 Front, 2 Middle Captain Seats, 2 Rear Comfort',
        ];

        $vehicle1 = Vehicle::firstOrCreate(
            ['registration_number' => 'BR28PA4521'],
            [
                'model' => 'Toyota Innova Crysta 2.4 GX',
                'vehicle_type' => 'AC SUV (6 Passenger Seats)',
                'seat_capacity' => 6,
                'has_ac' => true,
                'seat_layout_config' => $layout7Seater,
                'photo_url' => '/images/innova-crysta.jpg',
                'amenities' => ['Dual-Zone AC', 'Mineral Water Bottle', 'Mobile Charging', 'First Aid Kit', 'GPS Tracked'],
                'status' => 'active',
            ]
        );
        $this->seedVehicleSeats($vehicle1, [
            ['F1', 'Front Co-Driver (Window)', 1, 1, 'window', true, 50],
            ['DRV', 'Driver', 1, 3, 'driver', false, 0],
            ['M1', 'Middle Left (Window)', 2, 1, 'window', true, 0],
            ['M2', 'Middle Center', 2, 2, 'middle', true, 0],
            ['M3', 'Middle Right (Window)', 2, 3, 'window', true, 0],
            ['R1', 'Rear Left (Window)', 3, 1, 'window', true, 0],
            ['R2', 'Rear Right (Window)', 3, 3, 'window', true, 0],
        ]);

        $vehicle2 = Vehicle::firstOrCreate(
            ['registration_number' => 'BR29PB8834'],
            [
                'model' => 'Maruti Suzuki Ertiga ZXi+ AC',
                'vehicle_type' => 'AC MPV (6 Passenger Seats)',
                'seat_capacity' => 6,
                'has_ac' => true,
                'seat_layout_config' => $layout7Seater,
                'photo_url' => '/images/cab-hero.jpg',
                'amenities' => ['Roof AC Vents', 'Mineral Water Bottle', 'USB Charging', 'Extra Legroom'],
                'status' => 'active',
            ]
        );
        $this->seedVehicleSeats($vehicle2, [
            ['F1', 'Front Co-Driver (Window)', 1, 1, 'window', true, 50],
            ['DRV', 'Driver', 1, 3, 'driver', false, 0],
            ['M1', 'Middle Left (Window)', 2, 1, 'window', true, 0],
            ['M2', 'Middle Center', 2, 2, 'middle', true, 0],
            ['M3', 'Middle Right (Window)', 2, 3, 'window', true, 0],
            ['R1', 'Rear Left (Window)', 3, 1, 'window', true, 0],
            ['R2', 'Rear Right (Window)', 3, 3, 'window', true, 0],
        ]);

        $vehicle3 = Vehicle::firstOrCreate(
            ['registration_number' => 'BR01PC2190'],
            [
                'model' => 'Toyota Innova Crysta Captain Edition',
                'vehicle_type' => 'Executive AC MPV (5 Captain Seats)',
                'seat_capacity' => 5,
                'has_ac' => true,
                'seat_layout_config' => $layout6Seater,
                'photo_url' => '/images/ertiga-mpv.jpg',
                'amenities' => ['Captain Seats', 'Dual AC', 'Mineral Water', 'Reading Lamps', 'Charging Ports'],
                'status' => 'active',
            ]
        );
        $this->seedVehicleSeats($vehicle3, [
            ['F1', 'Front Co-Driver (Window)', 1, 1, 'window', true, 50],
            ['DRV', 'Driver', 1, 3, 'driver', false, 0],
            ['M1', 'Middle Left Captain', 2, 1, 'window', true, 0],
            ['M2', 'Middle Right Captain', 2, 3, 'window', true, 0],
            ['R1', 'Rear Left (Window)', 3, 1, 'window', true, 0],
            ['R2', 'Rear Right (Window)', 3, 3, 'window', true, 0],
        ]);

        // 5. Drivers
        $driverUsers = [
            ['driver1@cabflow.in', '9835011223', 'Ramesh Kumar Tiwari', 'BR-2820190045123', $vehicle1->id, 4.95],
            ['driver2@cabflow.in', '9835022334', 'Santosh Kumar Yadav', 'BR-2920180078901', $vehicle2->id, 4.88],
            ['driver3@cabflow.in', '9835033445', 'Manoj Singh', 'BR-2820200011229', $vehicle3->id, 4.92],
        ];
        $drivers = [];
        foreach ($driverUsers as [$email, $phone, $name, $dl, $vehId, $rating]) {
            $u = User::firstOrCreate(
                ['email' => $email],
                [
                    'role_id' => $driverRole->id,
                    'name' => $name,
                    'phone' => $phone,
                    'password' => Hash::make('Password@123'),
                    'status' => 'active',
                    'phone_verified_at' => now(),
                ]
            );
            $drivers[] = Driver::firstOrCreate(
                ['user_id' => $u->id],
                [
                    'full_name' => $name,
                    'phone' => $phone,
                    'license_number' => $dl,
                    'license_expiry' => Carbon::now()->addYears(4)->format('Y-m-d'),
                    'assigned_vehicle_id' => $vehId,
                    'status' => 'active',
                    'rating' => $rating,
                ]
            );
        }

        // 6. Routes & Stops (Exact initial business configuration)
        $morningRoute = Route::firstOrCreate(
            ['slug' => 'gopalganj-siwan-to-patna'],
            [
                'name' => 'Gopalganj / Siwan to Patna (Morning Express)',
                'origin_city' => 'Gopalganj',
                'destination_city' => 'Patna',
                'distance_km' => 155,
                'estimated_duration_minutes' => 240,
                'base_fare' => 499.00,
                'description' => 'Daily scheduled AC shared cab from Jamunha Petrol Pump via Line Bazar, Mirganj, and Siwan to Patna Gandhi Maidan.',
                'is_active' => true,
            ]
        );
        $morningStops = [
            ['Jamunha Petrol Pump', 'Gopalganj', 1, 0, 0, 499, 26.4682, 84.4397, 'NH-27 Main Highway Gate'],
            ['Line Bazar', 'Gopalganj', 2, 25, 80, 449, 26.3651, 84.4212, 'Line Bazar Chowk'],
            ['Mirganj', 'Gopalganj', 3, 45, 120, 399, 26.3688, 84.3372, 'Mirganj Station Road'],
            ['Siwan', 'Siwan', 4, 80, 180, 349, 26.2243, 84.3568, 'Babunia More / Station Road'],
            ['Patna Gandhi Maidan', 'Patna', 5, 240, 499, 0, 25.6194, 85.1413, 'Gandhi Maidan Gate No. 4'],
        ];
        foreach ($morningStops as [$sName, $city, $order, $offset, $fromO, $toD, $lat, $lng, $landmark]) {
            RouteStop::firstOrCreate(
                ['route_id' => $morningRoute->id, 'stop_order' => $order],
                [
                    'stop_name' => $sName,
                    'city' => $city,
                    'arrival_offset_minutes' => $offset,
                    'fare_from_origin' => $fromO,
                    'fare_to_destination' => $toD,
                    'latitude' => $lat,
                    'longitude' => $lng,
                    'landmark' => $landmark,
                    'is_pickup' => $order < 5,
                    'is_drop' => $order > 1,
                ]
            );
        }

        $returnRoute = Route::firstOrCreate(
            ['slug' => 'patna-to-gopalganj-siwan'],
            [
                'name' => 'Patna to Gopalganj / Siwan (Afternoon Return)',
                'origin_city' => 'Patna',
                'destination_city' => 'Gopalganj',
                'distance_km' => 155,
                'estimated_duration_minutes' => 240,
                'base_fare' => 499.00,
                'description' => 'Daily scheduled afternoon return AC cab from Patna Gandhi Maidan & R Block via Siwan, Mirganj, Line Bazar to Jamunha Petrol Pump.',
                'is_active' => true,
            ]
        );
        $returnStops = [
            ['Patna Gandhi Maidan', 'Patna', 1, 0, 0, 499, 25.6194, 85.1413, 'Gandhi Maidan Gate No. 4'],
            ['R Block', 'Patna', 2, 15, 50, 499, 25.6054, 85.1277, 'R Block Chauraha'],
            ['Siwan', 'Siwan', 3, 160, 349, 180, 26.2243, 84.3568, 'Babunia More / Station Road'],
            ['Mirganj', 'Gopalganj', 4, 195, 399, 120, 26.3688, 84.3372, 'Mirganj Station Road'],
            ['Line Bazar', 'Gopalganj', 5, 215, 449, 80, 26.3651, 84.4212, 'Line Bazar Chowk'],
            ['Jamunha Petrol Pump', 'Gopalganj', 6, 240, 499, 0, 26.4682, 84.4397, 'NH-27 Main Highway Gate'],
        ];
        foreach ($returnStops as [$sName, $city, $order, $offset, $fromO, $toD, $lat, $lng, $landmark]) {
            RouteStop::firstOrCreate(
                ['route_id' => $returnRoute->id, 'stop_order' => $order],
                [
                    'stop_name' => $sName,
                    'city' => $city,
                    'arrival_offset_minutes' => $offset,
                    'fare_from_origin' => $fromO,
                    'fare_to_destination' => $toD,
                    'latitude' => $lat,
                    'longitude' => $lng,
                    'landmark' => $landmark,
                    'is_pickup' => $order < 6,
                    'is_drop' => $order > 1,
                ]
            );
        }

        // 7. Schedules for yesterday (completed sample), today, and next 10 days
        $today = Carbon::today();
        $createdSchedules = [];

        for ($dayOffset = -1; $dayOffset <= 10; $dayOffset++) {
            $date = $today->copy()->addDays($dayOffset)->format('Y-m-d');
            $isPast = $dayOffset < 0;

            // Morning 5:00 AM Gopalganj -> Patna
            $s1 = $this->createScheduleWithSeats(
                $morningRoute,
                $vehicle1,
                $drivers[0],
                $date,
                '05:00:00',
                '09:00:00',
                499.00,
                $isPast ? 'completed' : 'scheduled'
            );
            // Second Morning option 6:30 AM (Ertiga) so search shows multiple trips
            $s2 = $this->createScheduleWithSeats(
                $morningRoute,
                $vehicle2,
                $drivers[1],
                $date,
                '06:30:00',
                '10:30:00',
                549.00,
                $isPast ? 'completed' : 'scheduled'
            );

            // Return 3:00 PM Patna -> Gopalganj
            $s3 = $this->createScheduleWithSeats(
                $returnRoute,
                $vehicle1,
                $drivers[0],
                $date,
                '15:00:00',
                '19:00:00',
                499.00,
                $isPast ? 'completed' : 'scheduled'
            );
            // Evening Return 4:30 PM (Innova Captain Edition)
            $s4 = $this->createScheduleWithSeats(
                $returnRoute,
                $vehicle3,
                $drivers[2],
                $date,
                '16:30:00',
                '20:30:00',
                599.00,
                $isPast ? 'completed' : 'scheduled'
            );

            $createdSchedules[$dayOffset] = [$s1, $s2, $s3, $s4];
        }

        // 8. Pricing Rules (Promos & Stop-pair overrides)
        PricingRule::firstOrCreate(
            ['promo_code' => 'BIHAR50'],
            [
                'name' => 'Welcome Bihar Intercity Offer',
                'rule_type' => 'promo',
                'discount_flat' => 50.00,
                'min_seats' => 1,
                'valid_from' => Carbon::today()->subDays(5)->format('Y-m-d'),
                'valid_until' => Carbon::today()->addMonths(3)->format('Y-m-d'),
                'is_active' => true,
            ]
        );
        PricingRule::firstOrCreate(
            ['promo_code' => 'FAMILY10'],
            [
                'name' => 'Family & Group 10% Discount (3+ Seats)',
                'rule_type' => 'promo',
                'discount_percent' => 10.00,
                'min_seats' => 3,
                'valid_from' => Carbon::today()->subDays(5)->format('Y-m-d'),
                'valid_until' => Carbon::today()->addMonths(3)->format('Y-m-d'),
                'is_active' => true,
            ]
        );

        // 9. Sample Real Bookings (Yesterday completed + Today/Tomorrow confirmed so dashboards are populated)
        if (Booking::count() === 0) {
            $pastMorning = $createdSchedules[-1][0];
            $todayReturn = $createdSchedules[0][2];
            $tomorrowMorning = $createdSchedules[1][0];

            $mStops = $morningRoute->stops()->orderBy('stop_order')->get();
            $rStops = $returnRoute->stops()->orderBy('stop_order')->get();

            $this->createSampleBooking(
                'CF' . $today->copy()->subDay()->format('ymd') . '101',
                $customer1,
                $cust1User->id,
                $pastMorning,
                $mStops[0],
                $mStops[4],
                ['M1', 'M3'],
                'razorpay',
                'paid',
                'completed',
                $adminUser->id
            );

            $this->createSampleBooking(
                'CF' . $today->format('ymd') . '204',
                $customer2,
                $cust2User->id,
                $todayReturn,
                $rStops[0],
                $rStops[5],
                ['F1', 'M1'],
                'cash',
                'pending',
                'confirmed',
                $adminUser->id
            );

            $this->createSampleBooking(
                'CF' . $today->copy()->addDay()->format('ymd') . '309',
                $customer1,
                $cust1User->id,
                $tomorrowMorning,
                $mStops[3],
                $mStops[4],
                ['M1'],
                'razorpay',
                'paid',
                'confirmed',
                $adminUser->id
            );
        }

        // 10. Customer Reviews
        $reviews = [
            ['Rajeshwar Prasad', 'Gopalganj', 5, 'Left Jamunha Petrol Pump sharp at 5:00 AM and reached Gandhi Maidan by 8:50 AM. Clean Innova, chilled AC, and polite driver.', $morningRoute->id],
            ['Sneha Kumari', 'Siwan', 5, 'As a solo female traveller from Siwan to Patna, Sunny Taxi Services felt completely safe and reliable. Seat confirmation on WhatsApp & PDF ticket was instant.', $morningRoute->id],
            ['Dr. Amitabh Sinha', 'Patna', 5, 'Best intercity shared taxi on the Patna-Siwan-Gopalganj corridor. Much more comfortable and punctual than crowded buses.', $returnRoute->id],
        ];
        foreach ($reviews as [$name, $city, $rating, $comment, $routeId]) {
            Review::firstOrCreate(
                ['passenger_name' => $name, 'city' => $city],
                ['route_id' => $routeId, 'rating' => $rating, 'comment' => $comment, 'is_approved' => true]
            );
        }
    }

    private function seedVehicleSeats(Vehicle $vehicle, array $seats): void
    {
        foreach ($seats as [$code, $label, $row, $col, $type, $bookable, $extra]) {
            VehicleSeat::firstOrCreate(
                ['vehicle_id' => $vehicle->id, 'seat_code' => $code],
                [
                    'seat_label' => $label,
                    'row_index' => $row,
                    'col_index' => $col,
                    'seat_type' => $type,
                    'is_bookable' => $bookable,
                    'extra_fare' => $extra,
                ]
            );
        }
    }

    private function createScheduleWithSeats(
        Route $route,
        Vehicle $vehicle,
        Driver $driver,
        string $date,
        string $depTime,
        string $arrTime,
        float $fare,
        string $status
    ): Schedule {
        $schedule = Schedule::firstOrCreate(
            ['route_id' => $route->id, 'departure_date' => $date, 'departure_time' => $depTime],
            [
                'vehicle_id' => $vehicle->id,
                'driver_id' => $driver->id,
                'arrival_time' => $arrTime,
                'fare_per_seat' => $fare,
                'seat_capacity' => $vehicle->seat_capacity,
                'is_recurring' => true,
                'recurrence_days' => ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
                'status' => $status,
            ]
        );

        foreach ($vehicle->seats as $vSeat) {
            ScheduleSeat::firstOrCreate(
                ['schedule_id' => $schedule->id, 'seat_code' => $vSeat->seat_code],
                [
                    'vehicle_seat_id' => $vSeat->id,
                    'status' => $vSeat->is_bookable ? 'available' : 'blocked',
                ]
            );
        }

        DriverAssignment::firstOrCreate(
            ['schedule_id' => $schedule->id, 'driver_id' => $driver->id],
            ['vehicle_id' => $vehicle->id, 'status' => $status === 'completed' ? 'completed' : 'active']
        );

        return $schedule;
    }

    private function createSampleBooking(
        string $pnr,
        Customer $customer,
        int $userId,
        Schedule $schedule,
        RouteStop $pickup,
        RouteStop $drop,
        array $seatCodes,
        string $paymentMethod,
        string $paymentStatus,
        string $bookingStatus,
        int $adminId
    ): void {
        $count = count($seatCodes);
        $fare = (float) $schedule->fare_per_seat;
        $subtotal = $fare * $count;

        $booking = Booking::create([
            'pnr' => $pnr,
            'customer_id' => $customer->id,
            'user_id' => $userId,
            'schedule_id' => $schedule->id,
            'pickup_stop_id' => $pickup->id,
            'drop_stop_id' => $drop->id,
            'pickup_name' => $pickup->stop_name,
            'drop_name' => $drop->stop_name,
            'contact_name' => $customer->full_name,
            'contact_phone' => $customer->phone,
            'contact_email' => $customer->email,
            'passenger_count' => $count,
            'fare_per_seat' => $fare,
            'subtotal' => $subtotal,
            'tax_amount' => 0,
            'discount_amount' => 0,
            'total_amount' => $subtotal,
            'payment_method' => $paymentMethod,
            'payment_status' => $paymentStatus,
            'booking_status' => $bookingStatus,
            'qr_token' => Str::random(40),
            'confirmed_at' => now(),
        ]);

        foreach ($seatCodes as $idx => $code) {
            $sSeat = ScheduleSeat::where('schedule_id', $schedule->id)->where('seat_code', $code)->first();
            if ($sSeat) {
                $sSeat->update(['status' => 'booked', 'booking_id' => $booking->id]);
                BookingSeat::create([
                    'booking_id' => $booking->id,
                    'schedule_seat_id' => $sSeat->id,
                    'seat_code' => $code,
                    'fare' => $fare,
                ]);
            }
            BookingPassenger::create([
                'booking_id' => $booking->id,
                'seat_code' => $code,
                'full_name' => $idx === 0 ? $customer->full_name : 'Co-Passenger ' . ($idx + 1),
                'age' => 30 + $idx * 4,
                'gender' => $idx === 0 ? 'male' : 'female',
                'phone' => $customer->phone,
                'boarding_status' => $bookingStatus === 'completed' ? 'boarded' : 'pending',
            ]);
        }

        Payment::create([
            'booking_id' => $booking->id,
            'gateway' => $paymentMethod,
            'razorpay_order_id' => $paymentMethod === 'razorpay' ? 'order_seed_' . Str::random(10) : null,
            'razorpay_payment_id' => $paymentMethod === 'razorpay' ? 'pay_seed_' . Str::random(10) : null,
            'amount' => $subtotal,
            'currency' => 'INR',
            'status' => $paymentMethod === 'razorpay' ? 'captured' : 'pending_cash',
            'paid_at' => $paymentStatus === 'paid' ? now() : null,
        ]);
    }
}
