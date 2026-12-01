<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Payment;
use App\Models\SavedPassenger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class CustomerController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $user = $request->user();
        $customer = $this->ensureCustomer($user);

        $baseQuery = Booking::where(function ($q) use ($user, $customer) {
            $q->where('user_id', $user->id)
                ->orWhere('customer_id', $customer->id)
                ->orWhere('contact_phone', $user->phone);
        });

        $upcoming = (clone $baseQuery)
            ->with(['schedule.route', 'schedule.vehicle', 'schedule.driver', 'seats', 'passengers'])
            ->whereIn('booking_status', ['pending', 'confirmed', 'boarded'])
            ->whereHas('schedule', fn ($q) => $q->where('departure_date', '>=', now()->format('Y-m-d')))
            ->latest()
            ->get();

        $pastCount = (clone $baseQuery)->where('booking_status', 'completed')->count();
        $cancelledCount = (clone $baseQuery)->where('booking_status', 'cancelled')->count();
        $totalSpent = (clone $baseQuery)->where('payment_status', 'paid')->sum('total_amount');

        return response()->json([
            'stats' => [
                'upcoming_count' => $upcoming->count(),
                'completed_count' => $pastCount,
                'cancelled_count' => $cancelledCount,
                'total_spent' => round((float) $totalSpent, 2),
                'saved_passengers_count' => $customer->savedPassengers()->count(),
            ],
            'upcoming_trips' => $upcoming,
            'customer' => $customer,
        ]);
    }

    public function bookings(Request $request): JsonResponse
    {
        $user = $request->user();
        $customer = $this->ensureCustomer($user);

        $bookings = Booking::with([
            'schedule.route',
            'schedule.vehicle',
            'schedule.driver:id,full_name,phone',
            'seats',
            'passengers',
            'latestPayment',
            'cancellation.refund',
        ])
            ->where(function ($q) use ($user, $customer) {
                $q->where('user_id', $user->id)
                    ->orWhere('customer_id', $customer->id)
                    ->orWhere('contact_phone', $user->phone);
            })
            ->latest()
            ->paginate(15);

        return response()->json($bookings);
    }

    public function payments(Request $request): JsonResponse
    {
        $user = $request->user();
        $customer = $this->ensureCustomer($user);

        $payments = Payment::with('booking:id,pnr,pickup_name,drop_name,booking_status,created_at')
            ->whereHas('booking', function ($q) use ($user, $customer) {
                $q->where('user_id', $user->id)
                    ->orWhere('customer_id', $customer->id)
                    ->orWhere('contact_phone', $user->phone);
            })
            ->latest()
            ->paginate(20);

        return response()->json($payments);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();
        $customer = $this->ensureCustomer($user);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:150', 'unique:users,email,' . $user->id],
            'emergency_contact' => ['nullable', 'string', 'max:20'],
            'default_pickup_stop' => ['nullable', 'string', 'max:120'],
            'new_password' => ['nullable', 'string', 'min:6'],
        ]);

        $userUpdate = [
            'name' => $data['name'],
            'email' => $data['email'] ?? $user->email,
        ];
        if (!empty($data['new_password'])) {
            $userUpdate['password'] = Hash::make($data['new_password']);
        }
        $user->update($userUpdate);

        $customer->update([
            'full_name' => $data['name'],
            'email' => $data['email'] ?? $customer->email,
            'emergency_contact' => $data['emergency_contact'] ?? $customer->emergency_contact,
            'default_pickup_stop' => $data['default_pickup_stop'] ?? $customer->default_pickup_stop,
        ]);

        return response()->json([
            'message' => 'Profile updated successfully.',
            'customer' => $customer->fresh(),
        ]);
    }

    public function savedPassengers(Request $request): JsonResponse
    {
        $customer = $this->ensureCustomer($request->user());
        return response()->json(['passengers' => $customer->savedPassengers()->latest()->get()]);
    }

    public function storeSavedPassenger(Request $request): JsonResponse
    {
        $customer = $this->ensureCustomer($request->user());
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'age' => ['nullable', 'integer', 'min:1', 'max:110'],
            'gender' => ['nullable', 'in:male,female,other'],
            'phone' => ['nullable', 'string', 'max:20'],
        ]);

        $saved = $customer->savedPassengers()->create($data);
        return response()->json(['passenger' => $saved], 201);
    }

    public function deleteSavedPassenger(Request $request, int $id): JsonResponse
    {
        $customer = $this->ensureCustomer($request->user());
        $customer->savedPassengers()->where('id', $id)->delete();
        return response()->json(['message' => 'Saved passenger removed.']);
    }

    private function ensureCustomer($user): Customer
    {
        return Customer::firstOrCreate(
            ['user_id' => $user->id],
            [
                'full_name' => $user->name,
                'phone' => $user->phone ?? '',
                'email' => $user->email,
                'referral_code' => strtoupper(Str::random(8)),
            ]
        );
    }
}
