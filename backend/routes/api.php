<?php

use App\Http\Controllers\Api\Admin\BookingManagementController;
use App\Http\Controllers\Api\Admin\CustomerPricingSettingsController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\FleetManagementController;
use App\Http\Controllers\Api\Admin\RouteManagementController;
use App\Http\Controllers\Api\Admin\ScheduleManagementController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\DriverController;
use App\Http\Controllers\Api\PublicTripController;
use Illuminate\Support\Facades\Route;

// Public catalog & trip search
Route::get('/health', fn () => response()->json(['status' => 'ok', 'service' => 'Sunny Taxi Services API']));
Route::get('/meta', [PublicTripController::class, 'homeMeta']);
Route::get('/trips/search', [PublicTripController::class, 'searchTrips']);
Route::get('/trips/{id}', [PublicTripController::class, 'showTrip']);
Route::get('/trips/{id}/seats', [PublicTripController::class, 'getSeats']);
Route::post('/trips/{id}/seats/lock', [PublicTripController::class, 'lockSeats']);
Route::post('/trips/{id}/seats/release', [PublicTripController::class, 'releaseSeats']);
Route::post('/pricing/quote', [PublicTripController::class, 'quotePrice']);
Route::post('/reviews', [PublicTripController::class, 'submitReview']);

// Authentication (rate limited)
Route::middleware('throttle:15,1')->prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/otp/send', [AuthController::class, 'sendOtp']);
    Route::post('/otp/verify', [AuthController::class, 'verifyOtp']);
    Route::post('/password/reset', [AuthController::class, 'resetPassword']);
});

// Public / Guest-capable booking flow & PNR lookup
Route::post('/bookings', [BookingController::class, 'store']);
Route::post('/bookings/lookup', [BookingController::class, 'lookupBooking']);
Route::get('/bookings/{idOrPnr}', [BookingController::class, 'show']);
Route::get('/bookings/{idOrPnr}/ticket-pdf', [BookingController::class, 'downloadTicketPdf']);
Route::post('/bookings/{id}/razorpay/order', [BookingController::class, 'createRazorpayOrder']);
Route::post('/bookings/{id}/razorpay/verify', [BookingController::class, 'verifyRazorpayPayment']);
Route::post('/bookings/{id}/cancel', [BookingController::class, 'requestCancellation']);
Route::post('/webhooks/razorpay', [BookingController::class, 'razorpayWebhook']);

// Authenticated shared endpoints
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    // Customer portal
    Route::prefix('customer')->middleware('role:customer,admin')->group(function () {
        Route::get('/dashboard', [CustomerController::class, 'dashboard']);
        Route::get('/bookings', [CustomerController::class, 'bookings']);
        Route::get('/payments', [CustomerController::class, 'payments']);
        Route::put('/profile', [CustomerController::class, 'updateProfile']);
        Route::get('/saved-passengers', [CustomerController::class, 'savedPassengers']);
        Route::post('/saved-passengers', [CustomerController::class, 'storeSavedPassenger']);
        Route::delete('/saved-passengers/{id}', [CustomerController::class, 'deleteSavedPassenger']);
    });

    // Driver portal
    Route::prefix('driver')->middleware('role:driver')->group(function () {
        Route::get('/dashboard', [DriverController::class, 'dashboard']);
        Route::get('/trips', [DriverController::class, 'trips']);
        Route::get('/trips/{id}', [DriverController::class, 'tripDetail']);
        Route::post('/trips/{id}/verify-qr', [DriverController::class, 'verifyQr']);
        Route::patch('/trips/{scheduleId}/passengers/{passengerId}', [DriverController::class, 'updatePassengerBoarding']);
        Route::patch('/trips/{id}/status', [DriverController::class, 'updateTripStatus']);
        Route::post('/trips/{id}/issues', [DriverController::class, 'reportIssue']);
    });

    // Admin & Dispatcher portal
    Route::prefix('admin')->middleware('role:admin,dispatcher')->group(function () {
        Route::get('/overview', [DashboardController::class, 'overview']);
        Route::get('/reports', [DashboardController::class, 'reports']);
        Route::get('/reports/export-csv', [DashboardController::class, 'exportCsv']);
        Route::get('/reports/export-pdf', [DashboardController::class, 'exportPdf']);
        Route::get('/audit-logs', [DashboardController::class, 'auditLogs']);
        Route::get('/notifications', [DashboardController::class, 'notifications']);

        // Routes
        Route::get('/routes', [RouteManagementController::class, 'index']);
        Route::post('/routes', [RouteManagementController::class, 'store']);
        Route::put('/routes/{id}', [RouteManagementController::class, 'update']);
        Route::patch('/routes/{id}/toggle', [RouteManagementController::class, 'toggleActive']);
        Route::delete('/routes/{id}', [RouteManagementController::class, 'destroy']);

        // Schedules
        Route::get('/schedules', [ScheduleManagementController::class, 'index']);
        Route::post('/schedules', [ScheduleManagementController::class, 'store']);
        Route::put('/schedules/{id}', [ScheduleManagementController::class, 'update']);

        // Fleet & Drivers
        Route::get('/vehicles', [FleetManagementController::class, 'vehicles']);
        Route::post('/vehicles', [FleetManagementController::class, 'storeVehicle']);
        Route::put('/vehicles/{id}', [FleetManagementController::class, 'updateVehicle']);
        Route::get('/drivers', [FleetManagementController::class, 'drivers']);
        Route::post('/drivers', [FleetManagementController::class, 'storeDriver']);
        Route::put('/drivers/{id}', [FleetManagementController::class, 'updateDriver']);

        // Bookings, Payments & Refunds
        Route::get('/bookings', [BookingManagementController::class, 'index']);
        Route::patch('/bookings/{id}/status', [BookingManagementController::class, 'updateStatus']);
        Route::post('/bookings/{id}/resend-confirmation', [BookingManagementController::class, 'resendConfirmation']);
        Route::get('/payments', [BookingManagementController::class, 'payments']);
        Route::get('/refunds', [BookingManagementController::class, 'refunds']);
        Route::post('/refunds/{refundId}/process', [BookingManagementController::class, 'processRefund']);

        // Customers, Pricing & Settings
        Route::get('/customers', [CustomerPricingSettingsController::class, 'customers']);
        Route::get('/customers/{id}/bookings', [CustomerPricingSettingsController::class, 'customerBookings']);
        Route::patch('/customers/{id}/toggle-block', [CustomerPricingSettingsController::class, 'toggleCustomerBlock']);
        Route::get('/pricing-rules', [CustomerPricingSettingsController::class, 'pricingRules']);
        Route::post('/pricing-rules', [CustomerPricingSettingsController::class, 'storePricingRule']);
        Route::delete('/pricing-rules/{id}', [CustomerPricingSettingsController::class, 'deletePricingRule']);
        Route::get('/settings', [CustomerPricingSettingsController::class, 'getSettings']);
        Route::put('/settings', [CustomerPricingSettingsController::class, 'updateSettings']);
    });
});
