<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Route;
use App\Models\RouteStop;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RouteManagementController extends Controller
{
    public function index(): JsonResponse
    {
        $routes = Route::with(['stops' => fn ($q) => $q->orderBy('stop_order')])
            ->withCount('schedules')
            ->latest()
            ->get();

        return response()->json(['routes' => $routes]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'origin_city' => ['required', 'string', 'max:80'],
            'destination_city' => ['required', 'string', 'max:80'],
            'distance_km' => ['required', 'integer', 'min:1'],
            'estimated_duration_minutes' => ['required', 'integer', 'min:10'],
            'base_fare' => ['required', 'numeric', 'min:1'],
            'description' => ['nullable', 'string'],
            'is_active' => ['boolean'],
            'stops' => ['required', 'array', 'min:2'],
            'stops.*.stop_name' => ['required', 'string', 'max:120'],
            'stops.*.city' => ['required', 'string', 'max:80'],
            'stops.*.arrival_offset_minutes' => ['nullable', 'integer', 'min:0'],
            'stops.*.fare_from_origin' => ['nullable', 'numeric', 'min:0'],
            'stops.*.fare_to_destination' => ['nullable', 'numeric', 'min:0'],
            'stops.*.latitude' => ['nullable', 'numeric'],
            'stops.*.longitude' => ['nullable', 'numeric'],
            'stops.*.landmark' => ['nullable', 'string', 'max:150'],
            'stops.*.is_pickup' => ['boolean'],
            'stops.*.is_drop' => ['boolean'],
        ]);

        $route = DB::transaction(function () use ($data) {
            $slug = Str::slug($data['name']);
            if (Route::where('slug', $slug)->exists()) {
                $slug .= '-' . Str::random(4);
            }

            $route = Route::create([
                'name' => $data['name'],
                'slug' => $slug,
                'origin_city' => $data['origin_city'],
                'destination_city' => $data['destination_city'],
                'distance_km' => $data['distance_km'],
                'estimated_duration_minutes' => $data['estimated_duration_minutes'],
                'base_fare' => $data['base_fare'],
                'description' => $data['description'] ?? null,
                'is_active' => $data['is_active'] ?? true,
            ]);

            foreach ($data['stops'] as $idx => $stop) {
                RouteStop::create([
                    'route_id' => $route->id,
                    'stop_name' => $stop['stop_name'],
                    'city' => $stop['city'],
                    'stop_order' => $idx + 1,
                    'arrival_offset_minutes' => $stop['arrival_offset_minutes'] ?? ($idx * 30),
                    'fare_from_origin' => $stop['fare_from_origin'] ?? 0,
                    'fare_to_destination' => $stop['fare_to_destination'] ?? $data['base_fare'],
                    'latitude' => $stop['latitude'] ?? null,
                    'longitude' => $stop['longitude'] ?? null,
                    'landmark' => $stop['landmark'] ?? null,
                    'is_pickup' => $stop['is_pickup'] ?? true,
                    'is_drop' => $stop['is_drop'] ?? true,
                ]);
            }

            AuditLogger::log('route.created', 'Route', $route->id, null, ['name' => $route->name]);
            return $route;
        });

        return response()->json(['route' => $route->load('stops')], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $route = Route::findOrFail($id);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'origin_city' => ['required', 'string', 'max:80'],
            'destination_city' => ['required', 'string', 'max:80'],
            'distance_km' => ['required', 'integer', 'min:1'],
            'estimated_duration_minutes' => ['required', 'integer', 'min:10'],
            'base_fare' => ['required', 'numeric', 'min:1'],
            'description' => ['nullable', 'string'],
            'is_active' => ['boolean'],
            'stops' => ['nullable', 'array', 'min:2'],
            'stops.*.id' => ['nullable', 'integer'],
            'stops.*.stop_name' => ['required', 'string', 'max:120'],
            'stops.*.city' => ['required', 'string', 'max:80'],
            'stops.*.arrival_offset_minutes' => ['nullable', 'integer', 'min:0'],
            'stops.*.fare_from_origin' => ['nullable', 'numeric', 'min:0'],
            'stops.*.fare_to_destination' => ['nullable', 'numeric', 'min:0'],
            'stops.*.latitude' => ['nullable', 'numeric'],
            'stops.*.longitude' => ['nullable', 'numeric'],
            'stops.*.landmark' => ['nullable', 'string', 'max:150'],
            'stops.*.is_pickup' => ['boolean'],
            'stops.*.is_drop' => ['boolean'],
        ]);

        DB::transaction(function () use ($route, $data) {
            $old = $route->toArray();
            $route->update([
                'name' => $data['name'],
                'origin_city' => $data['origin_city'],
                'destination_city' => $data['destination_city'],
                'distance_km' => $data['distance_km'],
                'estimated_duration_minutes' => $data['estimated_duration_minutes'],
                'base_fare' => $data['base_fare'],
                'description' => $data['description'] ?? null,
                'is_active' => $data['is_active'] ?? $route->is_active,
            ]);

            if (!empty($data['stops'])) {
                $keptIds = [];
                foreach ($data['stops'] as $idx => $stop) {
                    if (!empty($stop['id'])) {
                        $existing = RouteStop::where('route_id', $route->id)->where('id', $stop['id'])->first();
                        if ($existing) {
                            $existing->update([
                                'stop_name' => $stop['stop_name'],
                                'city' => $stop['city'],
                                'stop_order' => $idx + 1,
                                'arrival_offset_minutes' => $stop['arrival_offset_minutes'] ?? 0,
                                'fare_from_origin' => $stop['fare_from_origin'] ?? 0,
                                'fare_to_destination' => $stop['fare_to_destination'] ?? $data['base_fare'],
                                'latitude' => $stop['latitude'] ?? null,
                                'longitude' => $stop['longitude'] ?? null,
                                'landmark' => $stop['landmark'] ?? null,
                                'is_pickup' => $stop['is_pickup'] ?? true,
                                'is_drop' => $stop['is_drop'] ?? true,
                            ]);
                            $keptIds[] = $existing->id;
                            continue;
                        }
                    }

                    $created = RouteStop::create([
                        'route_id' => $route->id,
                        'stop_name' => $stop['stop_name'],
                        'city' => $stop['city'],
                        'stop_order' => $idx + 1,
                        'arrival_offset_minutes' => $stop['arrival_offset_minutes'] ?? 0,
                        'fare_from_origin' => $stop['fare_from_origin'] ?? 0,
                        'fare_to_destination' => $stop['fare_to_destination'] ?? $data['base_fare'],
                        'latitude' => $stop['latitude'] ?? null,
                        'longitude' => $stop['longitude'] ?? null,
                        'landmark' => $stop['landmark'] ?? null,
                        'is_pickup' => $stop['is_pickup'] ?? true,
                        'is_drop' => $stop['is_drop'] ?? true,
                    ]);
                    $keptIds[] = $created->id;
                }
                RouteStop::where('route_id', $route->id)->whereNotIn('id', $keptIds)->delete();
            }

            AuditLogger::log('route.updated', 'Route', $route->id, $old, $route->fresh()->toArray());
        });

        return response()->json(['route' => $route->fresh('stops')]);
    }

    public function toggleActive(int $id): JsonResponse
    {
        $route = Route::findOrFail($id);
        $route->update(['is_active' => !$route->is_active]);
        AuditLogger::log('route.toggled', 'Route', $route->id, null, ['is_active' => $route->is_active]);
        return response()->json(['route' => $route]);
    }

    public function destroy(int $id): JsonResponse
    {
        $route = Route::findOrFail($id);
        if ($route->schedules()->whereHas('bookings')->exists()) {
            $route->update(['is_active' => false]);
            return response()->json(['message' => 'Route has existing bookings; deactivated instead of deleting.', 'route' => $route]);
        }
        $route->delete();
        AuditLogger::log('route.deleted', 'Route', $id);
        return response()->json(['message' => 'Route deleted.']);
    }
}
