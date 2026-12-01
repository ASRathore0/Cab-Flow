<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\Driver;
use App\Models\NotificationLog;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\Route;
use App\Models\Schedule;
use App\Models\ScheduleSeat;
use App\Models\Vehicle;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function overview(): JsonResponse
    {
        $today = now()->format('Y-m-d');

        $totalBookings = Booking::count();
        $todayBookings = Booking::whereDate('created_at', $today)->count();
        $upcomingJourneys = Schedule::where('departure_date', '>=', $today)
            ->whereIn('status', ['scheduled', 'boarding', 'started'])
            ->count();
        $completedTrips = Schedule::where('status', 'completed')->count();
        $cancelledBookings = Booking::where('booking_status', 'cancelled')->count();

        $totalRevenue = (float) Booking::where('payment_status', 'paid')
            ->where('booking_status', '!=', 'cancelled')
            ->sum('total_amount');

        $pendingPayments = (float) Booking::where('payment_status', 'pending')
            ->where('booking_status', '!=', 'cancelled')
            ->sum('total_amount');

        // Occupancy & available seats across upcoming active schedules (next 7 days)
        $upcomingScheduleIds = Schedule::whereBetween('departure_date', [$today, now()->addDays(7)->format('Y-m-d')])
            ->whereIn('status', ['scheduled', 'boarding'])
            ->pluck('id');

        $totalUpcomingCapacity = ScheduleSeat::whereIn('schedule_id', $upcomingScheduleIds)
            ->where('status', '!=', 'blocked')
            ->count();
        $bookedUpcoming = ScheduleSeat::whereIn('schedule_id', $upcomingScheduleIds)
            ->where('status', 'booked')
            ->count();
        $availableSeats = ScheduleSeat::whereIn('schedule_id', $upcomingScheduleIds)
            ->where('status', 'available')
            ->count();

        $occupancyRate = $totalUpcomingCapacity > 0
            ? round(($bookedUpcoming / $totalUpcomingCapacity) * 100, 1)
            : 0.0;

        // Daily bookings chart (last 14 days)
        $dailyRows = Booking::select(
            DB::raw('DATE(created_at) as day'),
            DB::raw('COUNT(*) as bookings_count'),
            DB::raw('SUM(CASE WHEN booking_status != "cancelled" THEN total_amount ELSE 0 END) as revenue')
        )
            ->where('created_at', '>=', now()->subDays(13)->startOfDay())
            ->groupBy('day')
            ->orderBy('day')
            ->get()
            ->keyBy('day');

        $dailyChart = [];
        for ($i = 13; $i >= 0; $i--) {
            $d = now()->subDays($i)->format('Y-m-d');
            $dailyChart[] = [
                'date' => Carbon::parse($d)->format('d M'),
                'bookings' => (int) ($dailyRows[$d]->bookings_count ?? 0),
                'revenue' => round((float) ($dailyRows[$d]->revenue ?? 0), 2),
            ];
        }

        // Monthly revenue chart (last 6 months, portable across MySQL & SQLite)
        $sixMonthBookings = Booking::select('created_at', 'payment_status', 'booking_status', 'total_amount')
            ->where('created_at', '>=', now()->subMonths(5)->startOfMonth())
            ->get()
            ->groupBy(fn ($b) => $b->created_at->format('Y-m'));

        $monthlyChart = [];
        for ($m = 5; $m >= 0; $m--) {
            $ym = now()->subMonths($m)->format('Y-m');
            $group = $sixMonthBookings->get($ym, collect());
            $monthlyChart[] = [
                'month' => now()->subMonths($m)->format('M Y'),
                'bookings' => $group->count(),
                'revenue' => round((float) $group->where('payment_status', 'paid')->where('booking_status', '!=', 'cancelled')->sum('total_amount'), 2),
            ];
        }

        // Popular routes
        $popularRoutes = Route::withCount(['schedules'])
            ->get()
            ->map(function (Route $route) {
                $bookings = Booking::whereHas('schedule', fn ($q) => $q->where('route_id', $route->id))
                    ->where('booking_status', '!=', 'cancelled');
                return [
                    'id' => $route->id,
                    'name' => $route->name,
                    'origin_city' => $route->origin_city,
                    'destination_city' => $route->destination_city,
                    'bookings_count' => (clone $bookings)->count(),
                    'revenue' => round((float) (clone $bookings)->sum('total_amount'), 2),
                ];
            })
            ->sortByDesc('bookings_count')
            ->values();

        // Payment methods split
        $paymentSplit = Booking::where('booking_status', '!=', 'cancelled')
            ->select('payment_method', DB::raw('COUNT(*) as count'), DB::raw('SUM(total_amount) as total'))
            ->groupBy('payment_method')
            ->get();

        // Recent bookings
        $recentBookings = Booking::with(['schedule.route', 'seats'])
            ->latest()
            ->limit(8)
            ->get();

        return response()->json([
            'kpis' => [
                'total_bookings' => $totalBookings,
                'today_bookings' => $todayBookings,
                'upcoming_journeys' => $upcomingJourneys,
                'completed_trips' => $completedTrips,
                'cancelled_bookings' => $cancelledBookings,
                'total_revenue' => round($totalRevenue, 2),
                'pending_payments' => round($pendingPayments, 2),
                'occupancy_rate' => $occupancyRate,
                'available_seats' => $availableSeats,
            ],
            'charts' => [
                'daily_bookings' => $dailyChart,
                'monthly_revenue' => $monthlyChart,
                'popular_routes' => $popularRoutes,
                'payment_methods' => $paymentSplit,
            ],
            'recent_bookings' => $recentBookings,
        ]);
    }

    public function reports(Request $request): JsonResponse
    {
        $from = $request->query('from', now()->subDays(30)->format('Y-m-d'));
        $to = $request->query('to', now()->format('Y-m-d'));

        $data = $this->compileReportData($from, $to);
        return response()->json($data);
    }

    public function exportCsv(Request $request)
    {
        $from = $request->query('from', now()->subDays(30)->format('Y-m-d'));
        $to = $request->query('to', now()->format('Y-m-d'));

        $bookings = Booking::with(['schedule.route', 'schedule.vehicle', 'schedule.driver', 'seats'])
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->latest()
            ->get();

        $headers = [
            'Content-Type' => 'text/csv',
            'Content-Disposition' => "attachment; filename=\"cabflow-report-{$from}-to-{$to}.csv\"",
        ];

        $callback = function () use ($bookings) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['PNR', 'Booked At', 'Journey Date', 'Route', 'Pickup', 'Drop', 'Passenger', 'Phone', 'Seats', 'Payment Method', 'Payment Status', 'Booking Status', 'Total (INR)']);
            foreach ($bookings as $b) {
                fputcsv($out, [
                    $b->pnr,
                    $b->created_at->format('Y-m-d H:i'),
                    $b->schedule?->departure_date?->format('Y-m-d'),
                    $b->schedule?->route?->name,
                    $b->pickup_name,
                    $b->drop_name,
                    $b->contact_name,
                    $b->contact_phone,
                    $b->seats->pluck('seat_code')->implode('|'),
                    $b->payment_method,
                    $b->payment_status,
                    $b->booking_status,
                    $b->total_amount,
                ]);
            }
            fclose($out);
        };

        return response()->stream($callback, 200, $headers);
    }

    public function exportPdf(Request $request)
    {
        $from = $request->query('from', now()->subDays(30)->format('Y-m-d'));
        $to = $request->query('to', now()->format('Y-m-d'));
        $data = $this->compileReportData($from, $to);

        $pdf = Pdf::loadView('reports.summary', [
            'from' => $from,
            'to' => $to,
            'report' => $data,
        ])->setPaper('a4', 'portrait');

        return $pdf->download("cabflow-financial-report-{$from}-to-{$to}.pdf");
    }

    public function auditLogs(): JsonResponse
    {
        return response()->json(AuditLog::with('user:id,name,email')->latest()->paginate(25));
    }

    public function notifications(): JsonResponse
    {
        return response()->json(NotificationLog::latest()->paginate(25));
    }

    private function compileReportData(string $from, string $to): array
    {
        $bookingsQuery = Booking::whereBetween(DB::raw('DATE(created_at)'), [$from, $to]);

        $summary = [
            'total_bookings' => (clone $bookingsQuery)->count(),
            'confirmed_bookings' => (clone $bookingsQuery)->whereIn('booking_status', ['confirmed', 'boarded', 'completed'])->count(),
            'cancelled_bookings' => (clone $bookingsQuery)->where('booking_status', 'cancelled')->count(),
            'online_revenue' => round((float) (clone $bookingsQuery)->where('payment_method', 'razorpay')->where('payment_status', 'paid')->sum('total_amount'), 2),
            'cash_collected' => round((float) (clone $bookingsQuery)->where('payment_method', 'cash')->where('payment_status', 'paid')->sum('total_amount'), 2),
            'cash_pending' => round((float) (clone $bookingsQuery)->where('payment_method', 'cash')->where('payment_status', 'pending')->where('booking_status', '!=', 'cancelled')->sum('total_amount'), 2),
            'total_refunds' => round((float) Refund::whereBetween(DB::raw('DATE(created_at)'), [$from, $to])->sum('amount'), 2),
        ];

        $routeWise = Route::all()->map(function (Route $r) use ($from, $to) {
            $q = Booking::whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
                ->where('booking_status', '!=', 'cancelled')
                ->whereHas('schedule', fn ($sq) => $sq->where('route_id', $r->id));
            return [
                'route_name' => $r->name,
                'bookings' => (clone $q)->count(),
                'seats_sold' => (int) (clone $q)->sum('passenger_count'),
                'revenue' => round((float) (clone $q)->sum('total_amount'), 2),
            ];
        });

        $vehicleWise = Vehicle::all()->map(function (Vehicle $v) use ($from, $to) {
            $schedules = Schedule::where('vehicle_id', $v->id)
                ->whereBetween('departure_date', [$from, $to])
                ->get();
            $totalCap = $schedules->sum('seat_capacity');
            $booked = Booking::whereIn('schedule_id', $schedules->pluck('id'))
                ->where('booking_status', '!=', 'cancelled')
                ->sum('passenger_count');
            return [
                'registration_number' => $v->registration_number,
                'model' => $v->model,
                'trips_count' => $schedules->count(),
                'seats_sold' => (int) $booked,
                'occupancy_percent' => $totalCap > 0 ? round(($booked / $totalCap) * 100, 1) : 0,
            ];
        });

        $driverWise = Driver::all()->map(function (Driver $d) use ($from, $to) {
            $schedules = Schedule::where('driver_id', $d->id)
                ->whereBetween('departure_date', [$from, $to])
                ->get();
            return [
                'driver_name' => $d->full_name,
                'phone' => $d->phone,
                'total_trips' => $schedules->count(),
                'completed_trips' => $schedules->where('status', 'completed')->count(),
            ];
        });

        $daily = Booking::select(
            DB::raw('DATE(created_at) as date'),
            DB::raw('COUNT(*) as bookings'),
            DB::raw('SUM(CASE WHEN booking_status != "cancelled" THEN total_amount ELSE 0 END) as revenue')
        )
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->groupBy('date')
            ->orderBy('date', 'desc')
            ->get();

        return [
            'period' => ['from' => $from, 'to' => $to],
            'summary' => $summary,
            'route_wise' => $routeWise,
            'vehicle_wise' => $vehicleWise,
            'driver_wise' => $driverWise,
            'daily' => $daily,
        ];
    }
}
