<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\PricingRule;
use App\Models\RouteStop;
use App\Models\Schedule;
use App\Models\Setting;
use Illuminate\Support\Carbon;

class BookingPricingService
{
    public function calculateFare(
        Schedule $schedule,
        RouteStop $pickupStop,
        RouteStop $dropStop,
        int $seatCount,
        ?string $promoCode = null
    ): array {
        $baseSeatFare = (float) $schedule->fare_per_seat;

        // 1. Check specific stop-pair pricing rule
        $stopRule = PricingRule::where('route_id', $schedule->route_id)
            ->where('rule_type', 'stop_fare')
            ->where('pickup_stop_id', $pickupStop->id)
            ->where('drop_stop_id', $dropStop->id)
            ->where('is_active', true)
            ->first();

        if ($stopRule && $stopRule->fare_override !== null) {
            $baseSeatFare = (float) $stopRule->fare_override;
        } elseif ($pickupStop->stop_order > 1 || $dropStop->fare_from_origin > 0) {
            // Segment fare delta if configured on stops
            $diff = abs((float) $dropStop->fare_from_origin - (float) $pickupStop->fare_from_origin);
            if ($diff > 0 && $diff <= $baseSeatFare * 2) {
                $baseSeatFare = $diff;
            }
        }

        // 2. Check active seasonal surcharge/discount on the departure date
        $depDate = Carbon::parse($schedule->departure_date)->format('Y-m-d');
        $seasonalRule = PricingRule::where(function ($q) use ($schedule) {
            $q->where('route_id', $schedule->route_id)->orWhereNull('route_id');
        })
            ->where('rule_type', 'seasonal')
            ->where('is_active', true)
            ->where(function ($q) use ($depDate) {
                $q->whereNull('valid_from')->orWhere('valid_from', '<=', $depDate);
            })
            ->where(function ($q) use ($depDate) {
                $q->whereNull('valid_until')->orWhere('valid_until', '>=', $depDate);
            })
            ->first();

        if ($seasonalRule && $seasonalRule->fare_override !== null) {
            $baseSeatFare = (float) $seasonalRule->fare_override;
        }

        $subtotal = round($baseSeatFare * $seatCount, 2);

        // 3. Promo / discount code
        $discountAmount = 0.0;
        $appliedPromo = null;

        if ($promoCode) {
            $promo = PricingRule::where('rule_type', 'promo')
                ->where('promo_code', strtoupper(trim($promoCode)))
                ->where('is_active', true)
                ->where('min_seats', '<=', $seatCount)
                ->where(function ($q) use ($schedule) {
                    $q->where('route_id', $schedule->route_id)->orWhereNull('route_id');
                })
                ->where(function ($q) use ($depDate) {
                    $q->whereNull('valid_from')->orWhere('valid_from', '<=', $depDate);
                })
                ->where(function ($q) use ($depDate) {
                    $q->whereNull('valid_until')->orWhere('valid_until', '>=', $depDate);
                })
                ->first();

            if ($promo) {
                if ($promo->discount_percent > 0) {
                    $discountAmount = round($subtotal * ((float) $promo->discount_percent / 100), 2);
                } elseif ($promo->discount_flat > 0) {
                    $discountAmount = min($subtotal, (float) $promo->discount_flat);
                }
                $appliedPromo = $promo->promo_code;
            }
        }

        $taxPercent = (float) Setting::getValue('tax_percent', 0);
        $taxable = max(0, $subtotal - $discountAmount);
        $taxAmount = round($taxable * ($taxPercent / 100), 2);
        $convenienceFee = (float) Setting::getValue('convenience_fee', 0);
        $totalAmount = round($taxable + $taxAmount + $convenienceFee, 2);

        return [
            'fare_per_seat' => round($baseSeatFare, 2),
            'seat_count' => $seatCount,
            'subtotal' => $subtotal,
            'discount_amount' => $discountAmount,
            'promo_code' => $appliedPromo,
            'tax_percent' => $taxPercent,
            'tax_amount' => $taxAmount,
            'convenience_fee' => $convenienceFee,
            'total_amount' => $totalAmount,
        ];
    }

    public function calculateCancellationRefund(Booking $booking): array
    {
        $booking->loadMissing('schedule');
        $departureDateTime = Carbon::parse(
            $booking->schedule->departure_date->format('Y-m-d') . ' ' . $booking->schedule->departure_time
        );
        $hoursBeforeDeparture = now()->diffInHours($departureDateTime, false);

        if ($hoursBeforeDeparture < 0) {
            return [
                'eligible' => false,
                'reason' => 'Trip has already departed.',
                'cancellation_fee' => (float) $booking->total_amount,
                'refund_amount' => 0.0,
                'hours_before_departure' => $hoursBeforeDeparture,
            ];
        }

        $freeCancelHours = (int) Setting::getValue('free_cancellation_hours', 12);
        $standardFeePercent = (float) Setting::getValue('cancellation_fee_percent', 20);
        $lateFeePercent = (float) Setting::getValue('late_cancellation_fee_percent', 50);

        $paidAmount = $booking->payment_status === 'paid' ? (float) $booking->total_amount : 0.0;

        if ($hoursBeforeDeparture >= $freeCancelHours) {
            $feePercent = 0;
        } elseif ($hoursBeforeDeparture >= 2) {
            $feePercent = $standardFeePercent;
        } else {
            $feePercent = $lateFeePercent;
        }

        $cancellationFee = round($paidAmount * ($feePercent / 100), 2);
        $refundAmount = max(0.0, round($paidAmount - $cancellationFee, 2));

        return [
            'eligible' => true,
            'fee_percent' => $feePercent,
            'cancellation_fee' => $cancellationFee,
            'refund_amount' => $refundAmount,
            'hours_before_departure' => round($hoursBeforeDeparture, 1),
        ];
    }
}
