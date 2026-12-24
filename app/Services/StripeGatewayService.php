<?php

namespace App\Services;

use App\Models\Listing;
use App\Models\Payment;
use App\Models\PortalSetting;
use App\Models\ServiceBooking;
use App\Models\ServiceProvider;
use App\Models\User;
use Stripe\StripeClient;
use Stripe\Webhook;

class StripeGatewayService
{
    public function getRawKeys(): array
    {
        $saved = PortalSetting::getJson('stripe_keys', []) ?: [];

        $secretKey = trim((string) ($saved['secretKey'] ?? '')) ?: trim((string) env('STRIPE_SECRET_KEY', ''));
        $publishableKey = trim((string) ($saved['publishableKey'] ?? '')) ?: trim((string) env('STRIPE_PUBLISHABLE_KEY', ''));
        $webhookSecret = trim((string) ($saved['webhookSecret'] ?? '')) ?: trim((string) env('STRIPE_WEBHOOK_SECRET', ''));

        $source = ! empty($saved['secretKey']) || ! empty($saved['publishableKey'])
            ? 'admin_database_encrypted'
            : ($secretKey || $publishableKey ? 'environment' : 'none');

        return [
            'secretKey' => $secretKey,
            'publishableKey' => $publishableKey,
            'webhookSecret' => $webhookSecret,
            'source' => $source,
            'updatedAt' => $saved['updatedAt'] ?? null,
        ];
    }

    public function maskKey(string $key): string
    {
        if (! $key) {
            return '';
        }
        if (strlen($key) <= 12) {
            return str_repeat('•', max(4, strlen($key) - 4)).substr($key, -4);
        }

        return substr($key, 0, 8).'••••••••'.substr($key, -4);
    }

    public function getStatus(string $baseUrl): array
    {
        $keys = $this->getRawKeys();
        $liveConfigured = str_starts_with($keys['secretKey'], 'sk_');
        $isLiveMode = str_starts_with($keys['secretKey'], 'sk_live_');

        return [
            'liveConfigured' => $liveConfigured,
            'publishableKeyConfigured' => str_starts_with($keys['publishableKey'], 'pk_'),
            'webhookConfigured' => str_starts_with($keys['webhookSecret'], 'whsec_'),
            'mode' => $liveConfigured
                ? ($isLiveMode ? 'Stripe Live Gateway' : 'Stripe Test API Live')
                : 'Stripe Test Sandbox',
            'currency' => 'GBP',
            'webhookEndpoint' => rtrim($baseUrl, '/').'/api/payments/webhook',
            'keySource' => $keys['source'],
            'updatedAt' => $keys['updatedAt'],
            'publishableKeyPreview' => $this->maskKey($keys['publishableKey']),
            'secretKeyPreview' => $this->maskKey($keys['secretKey']),
            'webhookSecretPreview' => $this->maskKey($keys['webhookSecret']),
        ];
    }

    public function saveKeys(array $payload): array
    {
        $existing = PortalSetting::getJson('stripe_keys', []) ?: [];

        $next = [
            'publishableKey' => array_key_exists('publishableKey', $payload) && trim((string) $payload['publishableKey']) !== ''
                ? trim((string) $payload['publishableKey'])
                : ($existing['publishableKey'] ?? ''),
            'secretKey' => array_key_exists('secretKey', $payload) && trim((string) $payload['secretKey']) !== ''
                ? trim((string) $payload['secretKey'])
                : ($existing['secretKey'] ?? ''),
            'webhookSecret' => array_key_exists('webhookSecret', $payload) && trim((string) $payload['webhookSecret']) !== ''
                ? trim((string) $payload['webhookSecret'])
                : ($existing['webhookSecret'] ?? ''),
            'updatedAt' => now()->toIso8601String(),
        ];

        PortalSetting::setJson('stripe_keys', $next, true);

        return $next;
    }

    public function clearKeys(): void
    {
        PortalSetting::where('key', 'stripe_keys')->delete();
    }

    public function client(): ?StripeClient
    {
        $keys = $this->getRawKeys();
        if (! str_starts_with($keys['secretKey'], 'sk_')) {
            return null;
        }

        return new StripeClient($keys['secretKey']);
    }

    public function testConnection(): array
    {
        $client = $this->client();
        if (! $client) {
            return [
                'ok' => false,
                'mode' => 'Stripe Test Sandbox',
                'message' => 'No valid Stripe Secret Key (sk_test_... or sk_live_...) saved yet. Sandbox checkout remains active.',
            ];
        }

        try {
            $account = $client->accounts->retrieve();

            return [
                'ok' => true,
                'mode' => str_starts_with($this->getRawKeys()['secretKey'], 'sk_live_') ? 'Stripe Live Gateway' : 'Stripe Test API Live',
                'accountId' => $account->id ?? null,
                'country' => $account->country ?? 'GB',
                'message' => 'Connected to Stripe API successfully.',
            ];
        } catch (\Throwable $e) {
            return [
                'ok' => false,
                'mode' => 'Stripe Key Error',
                'message' => 'Stripe API rejected the saved key: '.$e->getMessage(),
            ];
        }
    }

    public function verifyWebhook(string $payload, string $sigHeader): ?object
    {
        $secret = $this->getRawKeys()['webhookSecret'];
        if (! $secret) {
            $decoded = json_decode($payload);

            return is_object($decoded) ? $decoded : null;
        }

        return Webhook::constructEvent($payload, $sigHeader, $secret);
    }

    public function fulfillPaymentEntitlement(Payment $payment): void
    {
        if ($payment->fulfilled) {
            return;
        }

        if ($payment->payment_type === 'membership') {
            $tier = in_array($payment->reference_id, ['free', 'plus', 'family_pro'], true)
                ? $payment->reference_id
                : 'plus';

            $profile = PortalSetting::getJson('profile', []) ?: [];
            $profile['membershipTier'] = $tier;
            if ($payment->billing_cycle) {
                $profile['billingCycle'] = $payment->billing_cycle;
            }
            PortalSetting::setJson('profile', $profile);

            if ($payment->user_id) {
                User::where('public_id', $payment->user_id)->update([
                    'membership_tier' => $tier,
                    'billing_cycle' => $payment->billing_cycle ?: 'monthly',
                ]);
            }
        } elseif ($payment->payment_type === 'listing_boost' && $payment->reference_id) {
            Listing::where('id', $payment->reference_id)->update(['featured' => true]);
        } elseif ($payment->payment_type === 'trader_spotlight' && $payment->reference_id) {
            ServiceProvider::where('id', $payment->reference_id)->update(['featured' => true]);
        } elseif ($payment->payment_type === 'service_deposit' && $payment->reference_id) {
            ServiceBooking::where('id', $payment->reference_id)->update([
                'deposit_paid' => true,
                'status' => 'Confirmed',
            ]);
        }

        $payment->fulfilled = true;
        $payment->status = 'paid';
        $payment->save();
    }
}
