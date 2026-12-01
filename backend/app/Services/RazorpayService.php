<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class RazorpayService
{
    public function isConfigured(): bool
    {
        return !empty(config('services.razorpay.key_id')) && !empty(config('services.razorpay.key_secret'));
    }

    public function getKeyId(): ?string
    {
        return config('services.razorpay.key_id') ?: null;
    }

    public function createOrder(float $amountInr, string $receipt, array $notes = []): array
    {
        if (!$this->isConfigured()) {
            throw new RuntimeException('Razorpay API credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured.');
        }

        $keyId = config('services.razorpay.key_id');
        $keySecret = config('services.razorpay.key_secret');

        $response = Http::withBasicAuth($keyId, $keySecret)
            ->timeout(15)
            ->post('https://api.razorpay.com/v1/orders', [
                'amount' => (int) round($amountInr * 100),
                'currency' => 'INR',
                'receipt' => $receipt,
                'notes' => $notes,
            ]);

        if (!$response->successful()) {
            throw new RuntimeException('Razorpay order creation failed: ' . $response->body());
        }

        return $response->json();
    }

    public function verifyPaymentSignature(string $orderId, string $paymentId, string $signature): bool
    {
        $secret = config('services.razorpay.key_secret');
        if (empty($secret)) {
            return false;
        }
        $expected = hash_hmac('sha256', $orderId . '|' . $paymentId, $secret);
        return hash_equals($expected, $signature);
    }

    public function verifyWebhookSignature(string $payload, string $signature): bool
    {
        $secret = config('services.razorpay.webhook_secret');
        if (empty($secret) || empty($signature)) {
            return false;
        }
        $expected = hash_hmac('sha256', $payload, $secret);
        return hash_equals($expected, $signature);
    }

    public function initiateRefund(string $paymentId, float $amountInr, array $notes = []): array
    {
        if (!$this->isConfigured()) {
            throw new RuntimeException('Razorpay API credentials are not configured; cannot execute live gateway refund.');
        }

        $keyId = config('services.razorpay.key_id');
        $keySecret = config('services.razorpay.key_secret');

        $response = Http::withBasicAuth($keyId, $keySecret)
            ->timeout(15)
            ->post("https://api.razorpay.com/v1/payments/{$paymentId}/refund", [
                'amount' => (int) round($amountInr * 100),
                'notes' => $notes,
            ]);

        if (!$response->successful()) {
            throw new RuntimeException('Razorpay refund failed: ' . $response->body());
        }

        return $response->json();
    }
}
