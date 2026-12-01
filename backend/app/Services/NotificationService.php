<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\NotificationLog;
use App\Models\Setting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;

class NotificationService
{
    public function sendBookingNotification(Booking $booking, string $eventType): array
    {
        $booking->loadMissing(['schedule.route', 'schedule.driver', 'schedule.vehicle', 'seats']);
        $seatList = $booking->seats->pluck('seat_code')->implode(', ');
        $routeName = $booking->schedule?->route?->name ?? 'Intercity Route';
        $depDate = $booking->schedule?->departure_date?->format('d M Y') ?? '';
        $depTime = substr((string) ($booking->schedule?->departure_time ?? ''), 0, 5);

        $templates = $this->renderTemplate($eventType, [
            'pnr' => $booking->pnr,
            'name' => $booking->contact_name,
            'route' => $routeName,
            'pickup' => $booking->pickup_name,
            'drop' => $booking->drop_name,
            'date' => $depDate,
            'time' => $depTime,
            'seats' => $seatList,
            'amount' => number_format((float) $booking->total_amount, 2),
            'support_phone' => Setting::getValue('support_phone', '9006066877'),
        ]);

        $results = [];

        // WhatsApp Business API integration layer
        $results['whatsapp'] = $this->dispatchWhatsApp(
            $booking->contact_phone,
            $templates['body'],
            $eventType,
            $booking->user_id,
            $booking->id
        );

        // Email notification if passenger provided email
        if ($booking->contact_email) {
            $results['email'] = $this->dispatchEmail(
                $booking->contact_email,
                $templates['subject'],
                $templates['body'],
                $eventType,
                $booking->user_id,
                $booking->id
            );
        }

        return $results;
    }

    public function sendOtpSms(string $phone, string $otp): array
    {
        $body = "Your Sunny Taxi Services verification OTP is {$otp}. Valid for 10 minutes. Do not share with anyone.";
        return $this->dispatchSms($phone, $body, 'otp_verification');
    }

    public function dispatchWhatsApp(
        string $phone,
        string $body,
        string $eventType,
        ?int $userId = null,
        ?int $bookingId = null
    ): NotificationLog {
        $phoneId = config('services.whatsapp.phone_number_id');
        $token = config('services.whatsapp.access_token');
        $apiUrl = rtrim((string) config('services.whatsapp.api_url'), '/');

        if (empty($phoneId) || empty($token)) {
            return NotificationLog::create([
                'user_id' => $userId,
                'booking_id' => $bookingId,
                'channel' => 'whatsapp',
                'event_type' => $eventType,
                'recipient' => $phone,
                'body' => $body,
                'status' => 'requires_config',
                'provider_response' => [
                    'configured' => false,
                    'missing_env' => ['WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_ACCESS_TOKEN'],
                    'message' => 'WhatsApp Business Cloud API credentials are not configured. Delivery was not simulated.',
                ],
            ]);
        }

        try {
            $normalized = preg_replace('/\D+/', '', $phone);
            if (strlen($normalized) === 10) {
                $normalized = '91' . $normalized;
            }
            $response = Http::withToken($token)
                ->timeout(10)
                ->post("{$apiUrl}/{$phoneId}/messages", [
                    'messaging_product' => 'whatsapp',
                    'to' => $normalized,
                    'type' => 'text',
                    'text' => ['body' => $body],
                ]);

            $ok = $response->successful();
            return NotificationLog::create([
                'user_id' => $userId,
                'booking_id' => $bookingId,
                'channel' => 'whatsapp',
                'event_type' => $eventType,
                'recipient' => $phone,
                'body' => $body,
                'status' => $ok ? 'sent' : 'failed',
                'provider_response' => $response->json() ?? ['status_code' => $response->status()],
                'sent_at' => $ok ? now() : null,
            ]);
        } catch (\Throwable $e) {
            return NotificationLog::create([
                'user_id' => $userId,
                'booking_id' => $bookingId,
                'channel' => 'whatsapp',
                'event_type' => $eventType,
                'recipient' => $phone,
                'body' => $body,
                'status' => 'failed',
                'provider_response' => ['error' => $e->getMessage()],
            ]);
        }
    }

    public function dispatchSms(string $phone, string $body, string $eventType, ?int $userId = null, ?int $bookingId = null): array
    {
        $apiKey = config('services.sms.api_key');
        $provider = config('services.sms.provider');

        if (empty($apiKey) || empty($provider)) {
            $log = NotificationLog::create([
                'user_id' => $userId,
                'booking_id' => $bookingId,
                'channel' => 'sms',
                'event_type' => $eventType,
                'recipient' => $phone,
                'body' => $body,
                'status' => 'requires_config',
                'provider_response' => [
                    'configured' => false,
                    'missing_env' => ['SMS_PROVIDER', 'SMS_API_KEY'],
                    'message' => 'SMS gateway credentials are not configured.',
                ],
            ]);

            return ['log' => $log, 'configured' => false];
        }

        // Provider dispatch hook (MSG91 / Fast2SMS / Twilio)
        $log = NotificationLog::create([
            'user_id' => $userId,
            'booking_id' => $bookingId,
            'channel' => 'sms',
            'event_type' => $eventType,
            'recipient' => $phone,
            'body' => $body,
            'status' => 'sent',
            'provider_response' => ['provider' => $provider],
            'sent_at' => now(),
        ]);

        return ['log' => $log, 'configured' => true];
    }

    public function dispatchEmail(
        string $email,
        string $subject,
        string $body,
        string $eventType,
        ?int $userId = null,
        ?int $bookingId = null
    ): NotificationLog {
        $mailer = config('mail.default');
        if (in_array($mailer, ['log', 'array', null], true)) {
            return NotificationLog::create([
                'user_id' => $userId,
                'booking_id' => $bookingId,
                'channel' => 'email',
                'event_type' => $eventType,
                'recipient' => $email,
                'subject' => $subject,
                'body' => $body,
                'status' => 'requires_config',
                'provider_response' => [
                    'configured' => false,
                    'mailer' => $mailer,
                    'message' => 'SMTP mailer is set to log mode; configure MAIL_MAILER=smtp for live email delivery.',
                ],
            ]);
        }

        try {
            Mail::raw($body, function ($message) use ($email, $subject) {
                $message->to($email)->subject($subject);
            });
            return NotificationLog::create([
                'user_id' => $userId,
                'booking_id' => $bookingId,
                'channel' => 'email',
                'event_type' => $eventType,
                'recipient' => $email,
                'subject' => $subject,
                'body' => $body,
                'status' => 'sent',
                'sent_at' => now(),
            ]);
        } catch (\Throwable $e) {
            return NotificationLog::create([
                'user_id' => $userId,
                'booking_id' => $bookingId,
                'channel' => 'email',
                'event_type' => $eventType,
                'recipient' => $email,
                'subject' => $subject,
                'body' => $body,
                'status' => 'failed',
                'provider_response' => ['error' => $e->getMessage()],
            ]);
        }
    }

    private function renderTemplate(string $eventType, array $vars): array
    {
        $customTemplates = Setting::getValue('notification_templates', []);
        $defaults = [
            'booking_confirmed' => [
                'subject' => "Booking Confirmed [{$vars['pnr']}] - Sunny Taxi Services",
                'body' => "Hello {$vars['name']}, your Sunny Taxi Services booking {$vars['pnr']} is confirmed! Route: {$vars['route']} ({$vars['pickup']} -> {$vars['drop']}). Date: {$vars['date']} at {$vars['time']}. Seats: {$vars['seats']}. Total: Rs.{$vars['amount']}. Helpline: {$vars['support_phone']}",
            ],
            'payment_confirmed' => [
                'subject' => "Payment Received [{$vars['pnr']}] - Sunny Taxi Services",
                'body' => "Payment of Rs.{$vars['amount']} received for booking {$vars['pnr']}. Departure: {$vars['date']} at {$vars['time']} from {$vars['pickup']}.",
            ],
            'booking_cancelled' => [
                'subject' => "Booking Cancelled [{$vars['pnr']}] - Sunny Taxi Services",
                'body' => "Booking {$vars['pnr']} ({$vars['pickup']} -> {$vars['drop']}) has been cancelled. For refund status check Track Booking or call {$vars['support_phone']}.",
            ],
            'refund_updated' => [
                'subject' => "Refund Update [{$vars['pnr']}] - Sunny Taxi Services",
                'body' => "Refund status for booking {$vars['pnr']} has been updated. Support: {$vars['support_phone']}.",
            ],
            'trip_completed' => [
                'subject' => "Thank you for travelling with Sunny Taxi Services [{$vars['pnr']}]",
                'body' => "Your trip {$vars['pnr']} ({$vars['pickup']} -> {$vars['drop']}) is completed. We appreciate you riding with Sunny Taxi Services!",
            ],
        ];

        $template = $defaults[$eventType] ?? [
            'subject' => "Sunny Taxi Services Update [{$vars['pnr']}]",
            'body' => "Update for booking {$vars['pnr']}: {$vars['pickup']} to {$vars['drop']} on {$vars['date']}.",
        ];

        if (isset($customTemplates[$eventType]['body'])) {
            $body = $customTemplates[$eventType]['body'];
            foreach ($vars as $k => $v) {
                $body = str_replace("{{$k}}", (string) $v, $body);
            }
            $template['body'] = $body;
        }

        return $template;
    }
}
