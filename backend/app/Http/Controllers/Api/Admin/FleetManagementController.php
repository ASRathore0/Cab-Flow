<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Driver;
use App\Models\Role;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleSeat;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class FleetManagementController extends Controller
{
    public function vehicles(): JsonResponse
    {
        return response()->json(['vehicles' => Vehicle::with('seats')->latest()->get()]);
    }

    public function storeVehicle(Request $request): JsonResponse
    {
        $data = $request->validate([
            'registration_number' => ['required', 'string', 'max:32', 'unique:vehicles,registration_number'],
            'model' => ['required', 'string', 'max:120'],
            'vehicle_type' => ['required', 'string', 'max:64'],
            'seat_capacity' => ['required', 'integer', 'min:2', 'max:20'],
            'has_ac' => ['boolean'],
            'photo_url' => ['nullable', 'string'],
            'amenities' => ['nullable', 'array'],
            'status' => ['in:active,maintenance,inactive'],
            'seats' => ['nullable', 'array'],
        ]);

        $vehicle = DB::transaction(function () use ($data) {
            $vehicle = Vehicle::create([
                'registration_number' => strtoupper($data['registration_number']),
                'model' => $data['model'],
                'vehicle_type' => $data['vehicle_type'],
                'seat_capacity' => $data['seat_capacity'],
                'has_ac' => $data['has_ac'] ?? true,
                'seat_layout_config' => ['rows' => 3, 'cols' => 3, 'description' => 'Standard MPV Cabin'],
                'photo_url' => $data['photo_url'] ?: '/images/innova-crysta.jpg',
                'amenities' => $data['amenities'] ?? ['AC', 'Drinking Water', 'Charging Port'],
                'status' => $data['status'] ?? 'active',
            ]);

            $seats = $data['seats'] ?? $this->defaultSeatsForCapacity((int) $data['seat_capacity']);
            foreach ($seats as $s) {
                VehicleSeat::create([
                    'vehicle_id' => $vehicle->id,
                    'seat_code' => $s['seat_code'],
                    'seat_label' => $s['seat_label'],
                    'row_index' => $s['row_index'],
                    'col_index' => $s['col_index'],
                    'seat_type' => $s['seat_type'],
                    'is_bookable' => $s['is_bookable'] ?? true,
                    'extra_fare' => $s['extra_fare'] ?? 0,
                ]);
            }

            AuditLogger::log('vehicle.created', 'Vehicle', $vehicle->id, null, ['reg' => $vehicle->registration_number]);
            return $vehicle;
        });

        return response()->json(['vehicle' => $vehicle->load('seats')], 201);
    }

    public function updateVehicle(Request $request, int $id): JsonResponse
    {
        $vehicle = Vehicle::findOrFail($id);
        $data = $request->validate([
            'registration_number' => ['sometimes', 'string', 'max:32', 'unique:vehicles,registration_number,' . $id],
            'model' => ['sometimes', 'string', 'max:120'],
            'vehicle_type' => ['sometimes', 'string', 'max:64'],
            'seat_capacity' => ['sometimes', 'integer', 'min:2', 'max:20'],
            'has_ac' => ['sometimes', 'boolean'],
            'photo_url' => ['nullable', 'string'],
            'amenities' => ['nullable', 'array'],
            'status' => ['sometimes', 'in:active,maintenance,inactive'],
        ]);

        $vehicle->update($data);
        AuditLogger::log('vehicle.updated', 'Vehicle', $vehicle->id, null, $data);

        return response()->json(['vehicle' => $vehicle->fresh('seats')]);
    }

    public function drivers(): JsonResponse
    {
        return response()->json(['drivers' => Driver::with(['user:id,email,status', 'assignedVehicle'])->latest()->get()]);
    }

    public function storeDriver(Request $request): JsonResponse
    {
        $data = $request->validate([
            'full_name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'regex:/^[6-9]\d{9}$/', 'unique:drivers,phone', 'unique:users,phone'],
            'email' => ['nullable', 'email', 'unique:users,email'],
            'license_number' => ['required', 'string', 'max:64', 'unique:drivers,license_number'],
            'license_expiry' => ['nullable', 'date'],
            'assigned_vehicle_id' => ['nullable', 'exists:vehicles,id'],
            'password' => ['required', 'string', 'min:6'],
        ]);

        $driverRole = Role::where('name', 'driver')->firstOrFail();

        $driver = DB::transaction(function () use ($data, $driverRole) {
            $user = User::create([
                'role_id' => $driverRole->id,
                'name' => $data['full_name'],
                'phone' => $data['phone'],
                'email' => $data['email'] ?? null,
                'password' => Hash::make($data['password']),
                'status' => 'active',
                'phone_verified_at' => now(),
            ]);

            $driver = Driver::create([
                'user_id' => $user->id,
                'full_name' => $data['full_name'],
                'phone' => $data['phone'],
                'license_number' => strtoupper($data['license_number']),
                'license_expiry' => $data['license_expiry'] ?? null,
                'assigned_vehicle_id' => $data['assigned_vehicle_id'] ?? null,
                'status' => 'active',
            ]);

            AuditLogger::log('driver.created', 'Driver', $driver->id, null, ['name' => $driver->full_name]);
            return $driver;
        });

        return response()->json(['driver' => $driver->load(['user', 'assignedVehicle'])], 201);
    }

    public function updateDriver(Request $request, int $id): JsonResponse
    {
        $driver = Driver::findOrFail($id);
        $data = $request->validate([
            'full_name' => ['sometimes', 'string', 'max:120'],
            'license_number' => ['sometimes', 'string', 'max:64', 'unique:drivers,license_number,' . $id],
            'license_expiry' => ['nullable', 'date'],
            'assigned_vehicle_id' => ['nullable', 'exists:vehicles,id'],
            'status' => ['sometimes', 'in:active,on_leave,inactive'],
        ]);

        $driver->update($data);
        if (isset($data['full_name'])) {
            $driver->user?->update(['name' => $data['full_name']]);
        }

        return response()->json(['driver' => $driver->fresh(['user', 'assignedVehicle'])]);
    }

    private function defaultSeatsForCapacity(int $capacity): array
    {
        $seats = [
            ['seat_code' => 'DRV', 'seat_label' => 'Driver', 'row_index' => 1, 'col_index' => 3, 'seat_type' => 'driver', 'is_bookable' => false, 'extra_fare' => 0],
            ['seat_code' => 'F1', 'seat_label' => 'Front Co-Driver', 'row_index' => 1, 'col_index' => 1, 'seat_type' => 'window', 'is_bookable' => true, 'extra_fare' => 50],
            ['seat_code' => 'M1', 'seat_label' => 'Middle Left', 'row_index' => 2, 'col_index' => 1, 'seat_type' => 'window', 'is_bookable' => true, 'extra_fare' => 0],
            ['seat_code' => 'M2', 'seat_label' => 'Middle Center', 'row_index' => 2, 'col_index' => 2, 'seat_type' => 'middle', 'is_bookable' => true, 'extra_fare' => 0],
            ['seat_code' => 'M3', 'seat_label' => 'Middle Right', 'row_index' => 2, 'col_index' => 3, 'seat_type' => 'window', 'is_bookable' => true, 'extra_fare' => 0],
            ['seat_code' => 'R1', 'seat_label' => 'Rear Left', 'row_index' => 3, 'col_index' => 1, 'seat_type' => 'window', 'is_bookable' => true, 'extra_fare' => 0],
            ['seat_code' => 'R2', 'seat_label' => 'Rear Right', 'row_index' => 3, 'col_index' => 3, 'seat_type' => 'window', 'is_bookable' => true, 'extra_fare' => 0],
        ];
        if ($capacity <= 5) {
            return array_values(array_filter($seats, fn ($s) => $s['seat_code'] !== 'M2'));
        }
        return $seats;
    }
}
