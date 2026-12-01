<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Sunny Taxi Services Financial &amp; Operational Report</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; color: #20252D; font-size: 11px; padding: 20px; }
        h1 { color: #101D35; margin: 0 0 4px; font-size: 18px; }
        .sub { color: #64748b; margin-bottom: 18px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
        th { background: #101D35; color: #fff; text-align: left; padding: 7px 8px; font-size: 10px; }
        td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; }
        .sec { font-size: 12px; font-weight: bold; color: #101D35; margin: 14px 0 6px; text-transform: uppercase; }
    </style>
</head>
<body>
    <h1>Sunny Taxi Services &mdash; Business Report</h1>
    <div class="sub">Period: {{ $from }} to {{ $to }} &bull; Generated {{ now()->format('d M Y, H:i') }}</div>

    <div class="sec">Financial Summary</div>
    <table>
        <tr><th>Total Bookings</th><th>Confirmed</th><th>Cancelled</th><th>Online (Razorpay)</th><th>Cash Collected</th><th>Cash Pending</th><th>Refunds</th></tr>
        <tr>
            <td>{{ $report['summary']['total_bookings'] }}</td>
            <td>{{ $report['summary']['confirmed_bookings'] }}</td>
            <td>{{ $report['summary']['cancelled_bookings'] }}</td>
            <td>Rs. {{ number_format($report['summary']['online_revenue'], 2) }}</td>
            <td>Rs. {{ number_format($report['summary']['cash_collected'], 2) }}</td>
            <td>Rs. {{ number_format($report['summary']['cash_pending'], 2) }}</td>
            <td>Rs. {{ number_format($report['summary']['total_refunds'], 2) }}</td>
        </tr>
    </table>

    <div class="sec">Route-wise Revenue</div>
    <table>
        <tr><th>Route</th><th>Bookings</th><th>Seats Sold</th><th>Revenue</th></tr>
        @foreach($report['route_wise'] as $row)
        <tr>
            <td>{{ $row['route_name'] }}</td>
            <td>{{ $row['bookings'] }}</td>
            <td>{{ $row['seats_sold'] }}</td>
            <td>Rs. {{ number_format($row['revenue'], 2) }}</td>
        </tr>
        @endforeach
    </table>

    <div class="sec">Vehicle Occupancy</div>
    <table>
        <tr><th>Registration</th><th>Model</th><th>Trips</th><th>Seats Sold</th><th>Occupancy %</th></tr>
        @foreach($report['vehicle_wise'] as $v)
        <tr>
            <td>{{ $v['registration_number'] }}</td>
            <td>{{ $v['model'] }}</td>
            <td>{{ $v['trips_count'] }}</td>
            <td>{{ $v['seats_sold'] }}</td>
            <td>{{ $v['occupancy_percent'] }}%</td>
        </tr>
        @endforeach
    </table>
</body>
</html>
