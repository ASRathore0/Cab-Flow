<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\PricingRule;
use App\Models\Setting;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerPricingSettingsController extends Controller
{
    public function customers(Request $request): JsonResponse
    {
        $query = Customer::with('user:id,status,last_login_at')
            ->withCount('bookings');

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('full_name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        return response()->json($query->latest()->paginate(20));
    }

    public function customerBookings(int $id): JsonResponse
    {
        $customer = Customer::with(['bookings.schedule.route', 'bookings.seats'])->findOrFail($id);
        return response()->json(['customer' => $customer]);
    }

    public function toggleCustomerBlock(int $id): JsonResponse
    {
        $customer = Customer::with('user')->findOrFail($id);
        $blocked = !$customer->is_blocked;
        $customer->update(['is_blocked' => $blocked]);
        $customer->user?->update(['status' => $blocked ? 'blocked' : 'active']);
        AuditLogger::log('admin.customer_block_toggled', 'Customer', $customer->id, null, ['is_blocked' => $blocked]);

        return response()->json(['customer' => $customer->fresh('user')]);
    }

    public function pricingRules(): JsonResponse
    {
        return response()->json(['rules' => PricingRule::with('route:id,name')->latest()->get()]);
    }

    public function storePricingRule(Request $request): JsonResponse
    {
        $data = $request->validate([
            'route_id' => ['nullable', 'exists:routes,id'],
            'pickup_stop_id' => ['nullable', 'exists:route_stops,id'],
            'drop_stop_id' => ['nullable', 'exists:route_stops,id'],
            'name' => ['required', 'string', 'max:120'],
            'rule_type' => ['required', 'in:stop_fare,seasonal,discount,promo,cancellation'],
            'fare_override' => ['nullable', 'numeric', 'min:0'],
            'discount_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'discount_flat' => ['nullable', 'numeric', 'min:0'],
            'promo_code' => ['nullable', 'string', 'max:32'],
            'min_seats' => ['nullable', 'integer', 'min:1'],
            'valid_from' => ['nullable', 'date'],
            'valid_until' => ['nullable', 'date'],
            'is_active' => ['boolean'],
        ]);

        if (!empty($data['promo_code'])) {
            $data['promo_code'] = strtoupper(trim($data['promo_code']));
        }

        $rule = PricingRule::create($data);
        AuditLogger::log('pricing.created', 'PricingRule', $rule->id, null, $data);

        return response()->json(['rule' => $rule->load('route:id,name')], 201);
    }

    public function deletePricingRule(int $id): JsonResponse
    {
        PricingRule::findOrFail($id)->delete();
        return response()->json(['message' => 'Pricing rule deleted.']);
    }

    public function getSettings(): JsonResponse
    {
        $settings = Setting::all()->mapWithKeys(fn ($s) => [$s->key => [
            'value' => Setting::getValue($s->key),
            'group' => $s->group,
            'type' => $s->type,
            'description' => $s->description,
        ]]);

        return response()->json([
            'settings' => $settings,
            'integrations' => [
                'razorpay_configured' => !empty(config('services.razorpay.key_id')) && !empty(config('services.razorpay.key_secret')),
                'whatsapp_configured' => !empty(config('services.whatsapp.phone_number_id')) && !empty(config('services.whatsapp.access_token')),
                'sms_configured' => !empty(config('services.sms.api_key')) && !empty(config('services.sms.provider')),
                'google_maps_configured' => !empty(config('services.google_maps.api_key')),
                'email_configured' => !in_array(config('mail.default'), ['log', 'array', null], true),
            ],
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $data = $request->validate([
            'settings' => ['required', 'array'],
        ]);

        foreach ($data['settings'] as $key => $val) {
            $existing = Setting::where('key', $key)->first();
            $type = $existing?->type ?? (is_bool($val) ? 'boolean' : (is_array($val) ? 'json' : 'string'));
            $group = $existing?->group ?? 'general';
            Setting::setValue($key, $val, $group, $type, $existing?->description);
        }

        AuditLogger::log('settings.updated', 'Setting', null, null, $data['settings']);

        return response()->json(['message' => 'Settings saved successfully.']);
    }
}
