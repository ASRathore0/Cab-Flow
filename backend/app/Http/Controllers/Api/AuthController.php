<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\OtpCode;
use App\Models\Role;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'regex:/^[6-9]\d{9}$/', 'unique:users,phone'],
            'email' => ['nullable', 'email', 'max:150', 'unique:users,email'],
            'password' => ['required', 'string', 'min:6'],
        ]);

        $customerRole = Role::where('name', 'customer')->firstOrFail();

        $user = User::create([
            'role_id' => $customerRole->id,
            'name' => $data['name'],
            'phone' => $data['phone'],
            'email' => $data['email'] ?? null,
            'password' => Hash::make($data['password']),
            'status' => 'active',
        ]);

        Customer::create([
            'user_id' => $user->id,
            'full_name' => $data['name'],
            'phone' => $data['phone'],
            'email' => $data['email'] ?? null,
            'referral_code' => strtoupper(Str::random(8)),
        ]);

        $token = $user->createToken('web-auth')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->formatUser($user->load('role', 'customer', 'driver')),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'identifier' => ['required', 'string'], // phone or email
            'password' => ['required', 'string'],
            'expected_role' => ['nullable', 'string'],
        ]);

        $identifier = trim($data['identifier']);
        $user = User::with(['role', 'customer', 'driver'])
            ->where('email', $identifier)
            ->orWhere('phone', $identifier)
            ->first();

        if (!$user || !$user->password || !Hash::check($data['password'], $user->password)) {
            return response()->json(['message' => 'Invalid credentials.'], 401);
        }

        if ($user->status === 'blocked' || $user->customer?->is_blocked) {
            return response()->json(['message' => 'Account is blocked. Contact support at 9006066877.'], 403);
        }

        if (!empty($data['expected_role'])) {
            $allowed = explode(',', $data['expected_role']);
            if (!$user->hasRole($allowed)) {
                return response()->json(['message' => 'This account does not have access to this portal.'], 403);
            }
        }

        $user->update(['last_login_at' => now()]);
        $token = $user->createToken('web-auth')->plainTextToken;

        AuditLogger::log('auth.login', 'User', $user->id, null, ['role' => $user->role?->name], $user->id, $request);

        return response()->json([
            'token' => $token,
            'user' => $this->formatUser($user),
        ]);
    }

    public function sendOtp(Request $request, NotificationService $notifications): JsonResponse
    {
        $data = $request->validate([
            'phone' => ['required', 'string', 'regex:/^[6-9]\d{9}$/'],
            'purpose' => ['nullable', 'in:login,register,reset_password,booking_lookup'],
        ]);

        $otp = (string) random_int(100000, 999999);

        OtpCode::create([
            'phone' => $data['phone'],
            'code_hash' => Hash::make($otp),
            'purpose' => $data['purpose'] ?? 'login',
            'expires_at' => now()->addMinutes(10),
        ]);

        $smsResult = $notifications->sendOtpSms($data['phone'], $otp);

        $response = [
            'message' => $smsResult['configured']
                ? 'OTP sent to your mobile number.'
                : 'SMS gateway is not configured in environment. Configure SMS_PROVIDER and SMS_API_KEY for live SMS.',
            'sms_configured' => $smsResult['configured'],
            'expires_in_seconds' => 600,
        ];

        // In local debug mode only, expose dev preview so QA & local testing works cleanly
        if (!$smsResult['configured'] && config('app.debug') && config('app.env') === 'local') {
            $response['dev_otp_preview'] = $otp;
        }

        return response()->json($response);
    }

    public function verifyOtp(Request $request): JsonResponse
    {
        $data = $request->validate([
            'phone' => ['required', 'string', 'regex:/^[6-9]\d{9}$/'],
            'otp' => ['required', 'string', 'size:6'],
            'name' => ['nullable', 'string', 'max:120'],
        ]);

        $record = OtpCode::where('phone', $data['phone'])
            ->whereNull('verified_at')
            ->where('expires_at', '>', now())
            ->latest()
            ->first();

        if (!$record || $record->attempts >= 5) {
            return response()->json(['message' => 'OTP expired or too many invalid attempts. Request a new OTP.'], 422);
        }

        $record->increment('attempts');

        if (!Hash::check($data['otp'], $record->code_hash)) {
            return response()->json(['message' => 'Invalid OTP code.'], 422);
        }

        $record->update(['verified_at' => now()]);

        $customerRole = Role::where('name', 'customer')->firstOrFail();
        $user = User::with(['role', 'customer', 'driver'])->where('phone', $data['phone'])->first();

        if (!$user) {
            $name = $data['name'] ?: 'CabFlow Traveller';
            $user = User::create([
                'role_id' => $customerRole->id,
                'name' => $name,
                'phone' => $data['phone'],
                'status' => 'active',
                'phone_verified_at' => now(),
            ]);
            Customer::firstOrCreate(
                ['phone' => $data['phone']],
                [
                    'user_id' => $user->id,
                    'full_name' => $name,
                    'referral_code' => strtoupper(Str::random(8)),
                ]
            );
            $user->load(['role', 'customer', 'driver']);
        } else {
            if ($user->status === 'blocked' || $user->customer?->is_blocked) {
                return response()->json(['message' => 'Account is blocked.'], 403);
            }
            $user->update(['phone_verified_at' => now(), 'last_login_at' => now()]);
        }

        $token = $user->createToken('otp-auth')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->formatUser($user),
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'phone' => ['required', 'string', 'regex:/^[6-9]\d{9}$/'],
            'otp' => ['required', 'string', 'size:6'],
            'password' => ['required', 'string', 'min:6'],
        ]);

        $record = OtpCode::where('phone', $data['phone'])
            ->whereNull('verified_at')
            ->where('expires_at', '>', now())
            ->latest()
            ->first();

        if (!$record || !Hash::check($data['otp'], $record->code_hash)) {
            return response()->json(['message' => 'Invalid or expired OTP.'], 422);
        }

        $user = User::where('phone', $data['phone'])->first();
        if (!$user) {
            return response()->json(['message' => 'No account found for this mobile number.'], 404);
        }

        $record->update(['verified_at' => now()]);
        $user->update(['password' => Hash::make($data['password'])]);

        return response()->json(['message' => 'Password updated successfully. You can now log in.']);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load(['role', 'customer', 'driver.assignedVehicle']);
        return response()->json(['user' => $this->formatUser($user)]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();
        return response()->json(['message' => 'Logged out successfully.']);
    }

    private function formatUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'role' => $user->role?->name,
            'role_display' => $user->role?->display_name,
            'status' => $user->status,
            'customer' => $user->customer,
            'driver' => $user->driver,
        ];
    }
}
