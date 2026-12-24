<?php

namespace App\Http\Controllers;

use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\PortalSetting;
use App\Services\PortalHelpers;
use App\Services\StripeGatewayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    public function createCheckoutSession(Request $request, StripeGatewayService $stripe): JsonResponse
    {
        $paymentType = in_array($request->input('paymentType'), ['membership', 'listing_boost', 'trader_spotlight', 'service_deposit'], true)
            ? $request->input('paymentType')
            : 'membership';
        $billingCycle = $request->input('billingCycle') === 'annual' ? 'annual' : 'monthly';
        $referenceId = PortalHelpers::cleanString($request->input('referenceId', 'plus'), 64);
        $cfg = PortalSetting::getJson('frontend_config', []) ?: [];
        $stripeCfg = $cfg['stripeConfig'] ?? [];
        $profile = PortalSetting::getJson('profile', []) ?: [];
        $user = $request->user();

        $amount = 0.0;
        $itemTitle = PortalHelpers::cleanString($request->input('itemTitle', ''), 180);

        if ($paymentType === 'membership') {
            $plan = MembershipPlan::find($referenceId) ?? MembershipPlan::find('plus');
            $amount = $billingCycle === 'annual'
                ? (float) ($plan?->annual_price ?? 49.0)
                : (float) ($plan?->monthly_price ?? 4.99);
            $itemTitle = $itemTitle ?: (($plan?->name ?? 'Home365 Plus').' Membership ('.ucfirst($billingCycle).')');
        } elseif ($paymentType === 'listing_boost') {
            $amount = (float) ($stripeCfg['listingBoostPrice'] ?? 19.99);
            $itemTitle = $itemTitle ?: 'Featured Listing Boost (14 Days)';
        } elseif ($paymentType === 'trader_spotlight') {
            $amount = (float) ($stripeCfg['traderSpotlightPrice'] ?? 29.99);
            $itemTitle = $itemTitle ?: 'Local Trader Spotlight Pro (30 Days)';
        } else {
            $amount = (float) ($stripeCfg['serviceDepositPrice'] ?? 25.00);
            $itemTitle = $itemTitle ?: 'Vetted Trader Booking Deposit';
        }

        $customerName = PortalHelpers::cleanString($request->input('customerName'), 120) ?: ($user?->name ?? $profile['memberName'] ?? 'Priya Patel');
        $customerEmail = strtolower(PortalHelpers::cleanString($request->input('customerEmail'), 160) ?: ($user?->email ?? 'priya@home365.uk'));
        $userType = $user?->user_type ?? ($profile['userType'] ?? 'member');
        $baseUrl = $request->getSchemeAndHttpHost();

        $client = $stripe->client();
        if ($client && $amount > 0) {
            try {
                $session = $client->checkout->sessions->create([
                    'mode' => 'payment',
                    'payment_method_types' => ['card'],
                    'customer_email' => $customerEmail,
                    'line_items' => [[
                        'price_data' => [
                            'currency' => 'gbp',
                            'unit_amount' => (int) round($amount * 100),
                            'product_data' => ['name' => $itemTitle],
                        ],
                        'quantity' => 1,
                    ]],
                    'success_url' => "{$baseUrl}/?payment_status=success&session_id={CHECKOUT_SESSION_ID}",
                    'cancel_url' => "{$baseUrl}/?payment_status=cancelled",
                ]);

                $payment = Payment::create([
                    'id' => PortalHelpers::makeId('pay'),
                    'session_id' => $session->id,
                    'user_id' => $user?->public_id,
                    'customer_name' => $customerName,
                    'customer_email' => $customerEmail,
                    'user_type' => $userType,
                    'payment_type' => $paymentType,
                    'item_title' => $itemTitle,
                    'amount' => $amount,
                    'currency' => 'GBP',
                    'status' => 'pending',
                    'gateway_mode' => $stripe->getStatus($baseUrl)['mode'],
                    'card_last4' => '4242',
                    'reference_id' => $referenceId,
                    'billing_cycle' => $billingCycle,
                    'fulfilled' => false,
                    'created_at_iso' => now()->toIso8601String(),
                ]);

                return response()->json([
                    'mode' => 'stripe_hosted',
                    'checkoutUrl' => $session->url,
                    'sessionId' => $session->id,
                    'payment' => $payment->toApiArray(),
                ], 201);
            } catch (\Throwable $e) {
                return response()->json(['error' => 'Stripe Checkout error: '.$e->getMessage()], 502);
            }
        }

        // Sandbox Checkout Flow (persisted in SQL)
        $sessionId = 'cs_test_'.substr(str_replace('-', '', (string) \Illuminate\Support\Str::uuid()), 0, 20);
        $payment = Payment::create([
            'id' => PortalHelpers::makeId('pay'),
            'session_id' => $sessionId,
            'user_id' => $user?->public_id,
            'customer_name' => $customerName,
            'customer_email' => $customerEmail,
            'user_type' => $userType,
            'payment_type' => $paymentType,
            'item_title' => $itemTitle,
            'amount' => $amount,
            'currency' => 'GBP',
            'status' => 'pending',
            'gateway_mode' => 'Stripe Test Sandbox',
            'card_last4' => '4242',
            'reference_id' => $referenceId,
            'billing_cycle' => $billingCycle,
            'fulfilled' => false,
            'created_at_iso' => now()->toIso8601String(),
        ]);

        return response()->json([
            'mode' => 'sandbox',
            'sessionId' => $sessionId,
            'payment' => $payment->toApiArray(),
        ], 201);
    }

    public function confirmSandbox(Request $request, StripeGatewayService $stripe): JsonResponse
    {
        $sessionId = PortalHelpers::cleanString($request->input('sessionId'), 160);
        $payment = Payment::where('session_id', $sessionId)->first();
        if (! $payment) {
            return response()->json(['error' => 'Payment session not found.'], 404);
        }
        $last4 = preg_replace('/[^\d]/', '', (string) $request->input('cardLast4', '4242'));
        $payment->card_last4 = substr($last4 ?: '4242', -4);
        $stripe->fulfillPaymentEntitlement($payment);

        return response()->json(['payment' => $payment->toApiArray()]);
    }

    public function verifySession(Request $request, StripeGatewayService $stripe): JsonResponse
    {
        $sessionId = PortalHelpers::cleanString($request->input('sessionId'), 160);
        $payment = Payment::where('session_id', $sessionId)->first();
        if (! $payment) {
            return response()->json(['error' => 'Payment session not found.'], 404);
        }

        $client = $stripe->client();
        if ($client && str_starts_with($sessionId, 'cs_') && ! str_starts_with($sessionId, 'cs_test_')) {
            $session = $client->checkout->sessions->retrieve($sessionId);
            if (($session->payment_status ?? '') === 'paid') {
                $stripe->fulfillPaymentEntitlement($payment);
            }
        } else {
            $stripe->fulfillPaymentEntitlement($payment);
        }

        return response()->json(['payment' => $payment->toApiArray()]);
    }

    public function webhook(Request $request, StripeGatewayService $stripe): JsonResponse
    {
        try {
            $event = $stripe->verifyWebhook(
                $request->getContent(),
                (string) $request->header('Stripe-Signature', '')
            );
            if (($event->type ?? '') === 'checkout.session.completed') {
                $sessionId = $event->data->object->id ?? '';
                if ($sessionId && ($payment = Payment::where('session_id', $sessionId)->first())) {
                    $stripe->fulfillPaymentEntitlement($payment);
                }
            }

            return response()->json(['received' => true]);
        } catch (\Throwable $e) {
            return response()->json(['error' => 'Webhook verification failed: '.$e->getMessage()], 400);
        }
    }
}
