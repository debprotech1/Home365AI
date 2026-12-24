<?php

namespace App\Http\Controllers;

use App\Models\AdminAuditLog;
use App\Models\CommunityEvent;
use App\Models\ContentGuide;
use App\Models\Deal;
use App\Models\Discussion;
use App\Models\GovtBenefit;
use App\Models\LatestUpdate;
use App\Models\Listing;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\PortalSetting;
use App\Models\SecurityAlert;
use App\Models\ServiceProvider;
use App\Models\TravelIdea;
use App\Models\User;
use App\Models\WhatsappMessage;
use App\Services\AiContentService;
use App\Services\PortalHelpers;
use App\Services\SitemapService;
use App\Services\StripeGatewayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminController extends Controller
{
    public function overview(Request $request, SitemapService $sitemaps, StripeGatewayService $stripe): JsonResponse
    {
        $baseUrl = $request->getSchemeAndHttpHost();
        $users = User::orderBy('id')->get();
        $payments = Payment::orderByDesc('created_at_iso')->get();
        $paid = $payments->where('status', 'paid');
        $refunded = $payments->where('status', 'refunded');

        $revByRole = [];
        $revByType = [];
        foreach ($paid as $p) {
            $revByRole[$p->user_type] = round(($revByRole[$p->user_type] ?? 0) + (float) $p->amount, 2);
            $revByType[$p->payment_type] = round(($revByType[$p->payment_type] ?? 0) + (float) $p->amount, 2);
        }

        $usersByRole = [];
        foreach ($users as $u) {
            $usersByRole[$u->user_type] = ($usersByRole[$u->user_type] ?? 0) + 1;
        }

        $sqlitePath = config('database.connections.sqlite.database');
        $datastoreBytes = (config('database.default') === 'sqlite' && is_string($sqlitePath) && file_exists($sqlitePath))
            ? (int) filesize($sqlitePath)
            : 0;

        $sitemapSummary = $sitemaps->getSummary($baseUrl);
        $stripeGateway = $stripe->getStatus($baseUrl);

        return response()->json([
            'metrics' => [
                'totalRevenue' => round((float) $paid->sum('amount'), 2),
                'refundedAmount' => round((float) $refunded->sum('amount'), 2),
                'paidCount' => $paid->count(),
                'totalPayments' => $payments->count(),
                'totalUsers' => $users->count(),
                'activePaidMembers' => $users->where('membership_tier', '!=', 'free')->count(),
                'suspendedUsers' => $users->where('suspended', true)->count(),
                'verifiedTraders' => ServiceProvider::where('warranty_partner', true)->count(),
                'totalListings' => Listing::count(),
                'totalTraders' => ServiceProvider::count(),
                'totalDeals' => Deal::count(),
                'totalGuides' => ContentGuide::count(),
                'revenueByRole' => $revByRole,
                'revenueByType' => $revByType,
                'usersByRole' => $usersByRole,
            ],
            'users' => $users->map(fn (User $u) => $u->toApiArray())->values()->all(),
            'frontendConfig' => PortalSetting::getJson('frontend_config', []),
            'membershipPlans' => MembershipPlan::allApi('monthly_price', 'asc'),
            'payments' => $payments->map(fn (Payment $p) => $p->toApiArray())->values()->all(),
            'stripeGateway' => $stripeGateway,
            'sitemapSummary' => $sitemapSummary,
            'adminAuditLog' => AdminAuditLog::orderByDesc('created_at_iso')->limit(40)->get()->map(fn ($a) => $a->toApiArray())->values()->all(),
            'systemHealth' => [
                'uptimeSeconds' => (int) max(1, time() - ($_SERVER['REQUEST_TIME'] ?? time())),
                'nodeVersion' => 'Laravel '.app()->version().' · PHP '.PHP_VERSION.' ('.strtoupper((string) config('database.default')).')',
                'datastoreBytes' => $datastoreBytes,
                'sitemapUrls' => $sitemapSummary['totalUrls'],
                'stripeMode' => $stripeGateway['mode'],
                'whatsappMode' => (! empty(env('WHATSAPP_TOKEN')) && ! empty(env('WHATSAPP_PHONE_ID')))
                    ? 'WhatsApp Business Cloud API'
                    : 'Click-to-Chat + SQL Dispatch Log',
                'aiEngineMode' => ! empty(env('GEMINI_API_KEY'))
                    ? 'Gemini Live + UK Domain Engine'
                    : 'Built-In UK SEO/GEO Domain Engine',
                'collections' => [
                    'users' => $users->count(),
                    'listings' => Listing::count(),
                    'services' => ServiceProvider::count(),
                    'deals' => Deal::count(),
                    'guides' => ContentGuide::count(),
                    'benefits' => GovtBenefit::count(),
                    'updates' => LatestUpdate::count(),
                    'discussions' => Discussion::count(),
                    'alerts' => SecurityAlert::count(),
                ],
            ],
        ]);
    }

    public function getStripeKeys(Request $request, StripeGatewayService $stripe): JsonResponse
    {
        return response()->json(['stripeGateway' => $stripe->getStatus($request->getSchemeAndHttpHost())]);
    }

    public function saveStripeKeys(Request $request, StripeGatewayService $stripe): JsonResponse
    {
        $pk = trim((string) $request->input('publishableKey', ''));
        $sk = trim((string) $request->input('secretKey', ''));
        $wh = trim((string) $request->input('webhookSecret', ''));

        if ($pk !== '' && ! str_starts_with($pk, 'pk_')) {
            return response()->json(['error' => 'Publishable key must start with pk_test_ or pk_live_.'], 400);
        }
        if ($sk !== '' && ! str_starts_with($sk, 'sk_')) {
            return response()->json(['error' => 'Secret key must start with sk_test_ or sk_live_.'], 400);
        }
        if ($wh !== '' && ! str_starts_with($wh, 'whsec_')) {
            return response()->json(['error' => 'Webhook signing secret must start with whsec_.'], 400);
        }

        $stripe->saveKeys([
            'publishableKey' => $pk,
            'secretKey' => $sk,
            'webhookSecret' => $wh,
        ]);

        PortalHelpers::logAdminAction($request, 'STRIPE_KEYS_UPDATE', 'Saved encrypted Stripe API keys to SQL database.');

        return response()->json(['stripeGateway' => $stripe->getStatus($request->getSchemeAndHttpHost())]);
    }

    public function testStripeKeys(Request $request, StripeGatewayService $stripe): JsonResponse
    {
        $result = $stripe->testConnection();

        return response()->json([
            ...$result,
            'stripeGateway' => $stripe->getStatus($request->getSchemeAndHttpHost()),
        ]);
    }

    public function deleteStripeKeys(Request $request, StripeGatewayService $stripe): JsonResponse
    {
        $stripe->clearKeys();
        PortalHelpers::logAdminAction($request, 'STRIPE_KEYS_CLEAR', 'Cleared saved Stripe keys and reverted to Sandbox / .env fallback.');

        return response()->json(['stripeGateway' => $stripe->getStatus($request->getSchemeAndHttpHost())]);
    }

    public function generateAiContent(Request $request, AiContentService $ai): JsonResponse
    {
        return response()->json($ai->generateDraft($request->all()));
    }

    public function publishAiContent(Request $request, SitemapService $sitemaps): JsonResponse
    {
        $contentType = $request->input('contentType', 'guide');
        $draft = $request->input('draft', []);
        if (! is_array($draft) || empty($draft['title'])) {
            return response()->json(['error' => 'Draft title is required to publish.'], 400);
        }

        $url = '/';
        $item = null;

        if ($contentType === 'deal') {
            $slug = PortalHelpers::uniqueSlug(Deal::class, $draft['slug'] ?? $draft['title']);
            $record = Deal::create([
                'id' => PortalHelpers::makeId('deal'),
                'slug' => $slug,
                'title' => PortalHelpers::cleanString($draft['title'], 200),
                'brand' => PortalHelpers::cleanString($draft['brand'] ?? 'Home365AI Partner', 120),
                'category' => PortalHelpers::cleanString($draft['category'] ?? 'Home Services', 80),
                'discount_badge' => PortalHelpers::cleanString($draft['discountBadge'] ?? 'Save £50', 60),
                'voucher_code' => strtoupper(PortalHelpers::cleanString($draft['voucherCode'] ?? 'HOME365', 40)),
                'member_tier' => 'free',
                'estimated_saving' => max(0, (float) ($draft['estimatedSaving'] ?? 50)),
                'expires_at' => $draft['expiresAt'] ?? now()->addDays(45)->toDateString(),
                'claims' => 0,
                'summary' => PortalHelpers::cleanString($draft['summary'] ?? '', 400),
                'terms' => PortalHelpers::cleanString($draft['terms'] ?? '', 400),
            ]);
            $url = "/deals/{$slug}";
            $item = $record->toApiArray();
        } elseif ($contentType === 'event') {
            $slug = PortalHelpers::uniqueSlug(CommunityEvent::class, $draft['slug'] ?? $draft['title']);
            $record = CommunityEvent::create([
                'id' => PortalHelpers::makeId('evt'),
                'slug' => $slug,
                'title' => PortalHelpers::cleanString($draft['title'], 200),
                'date' => $draft['date'] ?? now()->addDays(14)->toDateString(),
                'time' => $draft['time'] ?? '10:30 AM',
                'location' => PortalHelpers::cleanString($draft['location'] ?? 'Local Community Hall', 180),
                'scope' => 'Community',
                'host' => PortalHelpers::cleanString($draft['host'] ?? 'Home365AI Editorial', 140),
                'attendees' => 1,
                'rsvp_status' => 'going',
                'image' => $draft['image'] ?? '/images/community-fair.jpg',
                'description' => PortalHelpers::cleanString($draft['description'] ?? '', 600),
            ]);
            $url = "/events/{$slug}";
            $item = $record->toApiArray();
        } elseif ($contentType === 'travel') {
            $slug = PortalHelpers::uniqueSlug(TravelIdea::class, $draft['slug'] ?? $draft['title']);
            $record = TravelIdea::create([
                'id' => PortalHelpers::makeId('trv'),
                'slug' => $slug,
                'title' => PortalHelpers::cleanString($draft['title'], 200),
                'destination' => PortalHelpers::cleanString($draft['destination'] ?? $draft['title'], 140),
                'region' => PortalHelpers::cleanString($draft['region'] ?? 'UK Wide', 120),
                'duration' => PortalHelpers::cleanString($draft['duration'] ?? 'Weekend', 64),
                'best_season' => PortalHelpers::cleanString($draft['bestSeason'] ?? 'Spring – Autumn', 64),
                'estimated_budget' => max(0, (float) ($draft['estimatedBudget'] ?? 240)),
                'kid_ages' => PortalHelpers::cleanString($draft['kidAges'] ?? 'All ages', 64),
                'travel_time' => PortalHelpers::cleanString($draft['travelTime'] ?? '2 hrs', 64),
                'image' => $draft['image'] ?? '/images/travel-cornwall.jpg',
                'saved' => false,
                'money_saving_tip' => PortalHelpers::cleanString($draft['moneySavingTip'] ?? '', 400),
                'highlights' => is_array($draft['highlights'] ?? null) ? $draft['highlights'] : [],
            ]);
            $url = "/travel/{$slug}";
            $item = $record->toApiArray();
        } elseif ($contentType === 'discussion') {
            $slug = PortalHelpers::uniqueSlug(Discussion::class, $draft['slug'] ?? $draft['title']);
            $record = Discussion::create([
                'id' => PortalHelpers::makeId('disc'),
                'slug' => $slug,
                'title' => PortalHelpers::cleanString($draft['title'], 220),
                'category' => PortalHelpers::cleanString($draft['category'] ?? 'Local Advice', 64),
                'author' => PortalHelpers::cleanString($draft['author'] ?? 'Home365AI Editorial', 120),
                'postcode' => strtoupper(PortalHelpers::cleanString($draft['postcode'] ?? 'TW9', 20)),
                'created_at_iso' => now()->toIso8601String(),
                'upvotes' => 1,
                'upvoted' => false,
                'body' => PortalHelpers::cleanString($draft['body'] ?? '', 1500),
                'replies' => [],
            ]);
            $url = "/community/{$slug}";
            $item = $record->toApiArray();
        } else {
            $slug = PortalHelpers::uniqueSlug(ContentGuide::class, $draft['slug'] ?? $draft['title']);
            $record = ContentGuide::create([
                'id' => PortalHelpers::makeId('guide'),
                'slug' => $slug,
                'title' => PortalHelpers::cleanString($draft['title'], 220),
                'category' => PortalHelpers::cleanString($draft['category'] ?? 'Bills & Energy', 80),
                'audience' => in_array($draft['audience'] ?? 'both', ['homeowner', 'tenant', 'both'], true) ? $draft['audience'] : 'both',
                'region' => PortalHelpers::cleanString($draft['region'] ?? 'UK Wide', 120),
                'read_time' => PortalHelpers::cleanString($draft['readTime'] ?? '5 min read', 32),
                'updated_at_iso' => now()->toDateString(),
                'author' => PortalHelpers::cleanString($draft['author'] ?? 'Home365AI Editorial', 120),
                'meta_description' => PortalHelpers::cleanString($draft['metaDescription'] ?? $draft['title'], 320),
                'quick_answer' => PortalHelpers::cleanString($draft['quickAnswer'] ?? '', 600),
                'key_facts' => is_array($draft['keyFacts'] ?? null) ? $draft['keyFacts'] : [],
                'sections' => is_array($draft['sections'] ?? null) ? $draft['sections'] : [],
                'faqs' => is_array($draft['faqs'] ?? null) ? $draft['faqs'] : [],
            ]);
            $url = "/guides/{$slug}";
            $item = $record->toApiArray();
        }

        PortalHelpers::logAdminAction($request, 'AI_CONTENT_PUBLISH', "Published {$contentType} \"{$draft['title']}\" at {$url}.");

        return response()->json([
            'ok' => true,
            'url' => $url,
            'item' => $item,
            'sitemapSummary' => $sitemaps->getSummary($request->getSchemeAndHttpHost()),
        ], 201);
    }

    public function updateFrontendConfig(Request $request): JsonResponse
    {
        $cfg = PortalSetting::getJson('frontend_config', []) ?: [];
        $body = $request->all();

        foreach (['siteName', 'tagline', 'supportEmail', 'announcementText', 'announcementCtaLabel', 'announcementCtaTab', 'heroHeadline', 'heroSubtitle', 'heroPrimaryCta'] as $field) {
            if (array_key_exists($field, $body)) {
                $cfg[$field] = PortalHelpers::cleanString($body[$field], 360);
            }
        }
        if (in_array($body['themePreset'] ?? '', ['forest', 'navy', 'terracotta', 'emerald'], true)) {
            $cfg['themePreset'] = $body['themePreset'];
        }
        if (array_key_exists('announcementEnabled', $body)) {
            $cfg['announcementEnabled'] = (bool) $body['announcementEnabled'];
        }
        if (is_array($body['enabledModules'] ?? null)) {
            $cfg['enabledModules'] = array_merge($cfg['enabledModules'] ?? [], $body['enabledModules']);
        }
        if (is_array($body['stripeConfig'] ?? null)) {
            $cfg['stripeConfig'] = array_merge($cfg['stripeConfig'] ?? [], [
                'listingBoostPrice' => max(1, (float) ($body['stripeConfig']['listingBoostPrice'] ?? $cfg['stripeConfig']['listingBoostPrice'] ?? 19.99)),
                'traderSpotlightPrice' => max(1, (float) ($body['stripeConfig']['traderSpotlightPrice'] ?? $cfg['stripeConfig']['traderSpotlightPrice'] ?? 29.99)),
                'serviceDepositPrice' => max(1, (float) ($body['stripeConfig']['serviceDepositPrice'] ?? $cfg['stripeConfig']['serviceDepositPrice'] ?? 25.00)),
            ]);
        }

        PortalSetting::setJson('frontend_config', $cfg);
        PortalHelpers::logAdminAction($request, 'CMS_UPDATE', 'Updated Frontend CMS branding, announcement, theme, or module toggles.');

        return response()->json(['frontendConfig' => $cfg]);
    }

    public function updatePlan(Request $request, string $id): JsonResponse
    {
        $plan = MembershipPlan::find($id);
        if (! $plan) {
            return response()->json(['error' => 'Plan not found.'], 404);
        }
        if ($request->has('monthlyPrice')) {
            $plan->monthly_price = max(0, (float) $request->input('monthlyPrice'));
        }
        if ($request->has('annualPrice')) {
            $plan->annual_price = max(0, (float) $request->input('annualPrice'));
        }
        if ($request->filled('tagline')) {
            $plan->tagline = PortalHelpers::cleanString($request->input('tagline'), 220);
        }
        $plan->save();
        PortalHelpers::logAdminAction($request, 'PLAN_UPDATE', "Updated {$plan->name} pricing (£{$plan->monthly_price}/mo, £{$plan->annual_price}/yr).");

        return response()->json(['plan' => $plan->toApiArray()]);
    }

    public function updateUser(Request $request, string $id): JsonResponse
    {
        $user = User::where('public_id', $id)->first();
        if (! $user) {
            return response()->json(['error' => 'User not found.'], 404);
        }
        if ($request->filled('userType')) {
            $user->user_type = PortalHelpers::normalizeUserType($request->input('userType'), true);
        }
        if ($request->filled('membershipTier') && in_array($request->input('membershipTier'), ['free', 'plus', 'family_pro'], true)) {
            $user->membership_tier = $request->input('membershipTier');
        }
        if ($request->has('suspended')) {
            if ($user->isAdmin() && (bool) $request->input('suspended')) {
                return response()->json(['error' => 'Cannot suspend an Admin account.'], 400);
            }
            $user->suspended = (bool) $request->input('suspended');
        }
        $user->save();

        PortalHelpers::logAdminAction(
            $request,
            'USER_UPDATE',
            "Updated {$user->email} (role: {$user->user_type}, tier: {$user->membership_tier}, suspended: ".($user->suspended ? 'yes' : 'no').').'
        );

        return response()->json(['user' => $user->toApiArray()]);
    }

    public function refundPayment(Request $request, string $id, StripeGatewayService $stripe): JsonResponse
    {
        $payment = Payment::find($id);
        if (! $payment) {
            return response()->json(['error' => 'Payment not found.'], 404);
        }
        if ($payment->status === 'refunded') {
            return response()->json(['payment' => $payment->toApiArray()]);
        }

        $client = $stripe->client();
        if ($client && str_starts_with((string) $payment->session_id, 'cs_') && ! str_starts_with((string) $payment->session_id, 'cs_test_')) {
            try {
                $session = $client->checkout->sessions->retrieve($payment->session_id);
                if (! empty($session->payment_intent)) {
                    $client->refunds->create(['payment_intent' => $session->payment_intent]);
                }
            } catch (\Throwable) {
                // Record refund locally even if sandbox/test session cannot be refunded remotely
            }
        }

        $payment->status = 'refunded';
        $payment->save();
        PortalHelpers::logAdminAction($request, 'PAYMENT_REFUND', "Refunded £{$payment->amount} ({$payment->item_title}) for {$payment->customer_email}.");

        return response()->json(['payment' => $payment->toApiArray()]);
    }

    public function verifyService(Request $request, string $id): JsonResponse
    {
        $service = ServiceProvider::find($id);
        if (! $service) {
            return response()->json(['error' => 'Service provider not found.'], 404);
        }
        if ($request->has('warrantyPartner')) {
            $service->warranty_partner = (bool) $request->input('warrantyPartner');
        }
        if ($request->has('featured')) {
            $service->featured = (bool) $request->input('featured');
        }
        $service->save();

        PortalHelpers::logAdminAction($request, 'TRADER_VERIFY', "Updated verification/spotlight for {$service->business_name}.");

        return response()->json(['service' => $service->toApiArray()]);
    }

    public function toggleListing(Request $request, string $id): JsonResponse
    {
        $listing = Listing::find($id);
        if (! $listing) {
            return response()->json(['error' => 'Listing not found.'], 404);
        }
        if ($request->has('verified')) {
            $listing->verified = (bool) $request->input('verified');
        }
        if ($request->has('featured')) {
            $listing->featured = (bool) $request->input('featured');
        }
        $listing->save();

        PortalHelpers::logAdminAction($request, 'LISTING_TOGGLE', "Updated verification/featured status for \"{$listing->title}\".");

        return response()->json(['listing' => $listing->toApiArray()]);
    }

    public function broadcast(Request $request, SitemapService $sitemaps): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 180);
        $message = PortalHelpers::cleanString($request->input('message'), 600);
        if ($title === '' || $message === '') {
            return response()->json(['error' => 'Broadcast title and message are required.'], 400);
        }

        $category = PortalHelpers::cleanString($request->input('category', 'Platform Notice'), 64);
        $urgency = in_array($request->input('urgency'), ['action_needed', 'new_rule', 'money_saver'], true)
            ? $request->input('urgency')
            : 'action_needed';

        $slug = PortalHelpers::uniqueSlug(LatestUpdate::class, $title);
        $update = LatestUpdate::create([
            'id' => PortalHelpers::makeId('upd'),
            'slug' => $slug,
            'title' => $title,
            'category' => $category,
            'urgency' => $urgency,
            'effective_date' => now()->toDateString(),
            'source' => 'Home365AI Admin Desk',
            'summary' => $message,
            'what_to_do' => PortalHelpers::cleanString($request->input('whatToDo', $message), 500),
            'read' => false,
        ]);

        if ((bool) $request->input('updateBanner', true)) {
            $cfg = PortalSetting::getJson('frontend_config', []) ?: [];
            $cfg['announcementEnabled'] = true;
            $cfg['announcementText'] = "{$title}: {$message}";
            $cfg['announcementCtaLabel'] = 'View Update';
            $cfg['announcementCtaTab'] = 'benefits';
            PortalSetting::setJson('frontend_config', $cfg);
        }

        $waLink = null;
        if ((bool) $request->input('logWhatsapp', true)) {
            $profile = PortalSetting::getJson('profile', []) ?: [];
            $phone = $profile['whatsappNumber'] ?? '+447700900123';
            $waBody = "[Home365AI Notice] {$title}\n{$message}";
            $waLink = PortalHelpers::buildWaLink($phone, $waBody);
            WhatsappMessage::create([
                'id' => PortalHelpers::makeId('wa'),
                'contact_name' => 'All UK Households Broadcast',
                'phone' => $phone,
                'category' => $category,
                'body' => $waBody,
                'direction' => 'outbound',
                'status' => 'sent',
                'channel' => 'Admin Multi-Channel Broadcast',
                'sent_at' => now()->toIso8601String(),
                'wa_link' => $waLink,
            ]);
        }

        PortalHelpers::logAdminAction($request, 'ADMIN_BROADCAST', "Published multi-channel broadcast \"{$title}\" at /updates/{$slug}.");

        return response()->json([
            'ok' => true,
            'update' => $update->toApiArray(),
            'url' => "/updates/{$slug}",
            'waLink' => $waLink,
            'sitemapSummary' => $sitemaps->getSummary($request->getSchemeAndHttpHost()),
        ], 201);
    }

    public function exportBackup(Request $request): Response
    {
        PortalHelpers::logAdminAction($request, 'EXPORT_BACKUP', 'Downloaded full SQL database JSON backup.');

        $payload = [
            'exportedAt' => now()->toIso8601String(),
            'databaseDriver' => config('database.default'),
            'users' => User::all()->map(fn (User $u) => $u->toApiArray())->values()->all(),
            'frontendConfig' => PortalSetting::getJson('frontend_config', []),
            'profile' => PortalSetting::getJson('profile', []),
            'listings' => Listing::allApi(),
            'services' => ServiceProvider::allApi(),
            'deals' => Deal::allApi(),
            'guides' => ContentGuide::allApi(),
            'govtBenefits' => GovtBenefit::allApi(),
            'latestUpdates' => LatestUpdate::allApi(),
            'payments' => Payment::allApi(),
            'adminAuditLog' => AdminAuditLog::allApi('created_at_iso', 'desc'),
        ];

        $filename = 'home365ai-backup-'.now()->format('Y-m-d').'.json';

        return response(json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES), 200, [
            'Content-Type' => 'application/json',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    public function exportUsersCsv(Request $request): StreamedResponse
    {
        PortalHelpers::logAdminAction($request, 'EXPORT_USERS_CSV', 'Exported registered users CSV.');

        return response()->streamDownload(function (): void {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Name', 'Email', 'Role', 'Residency', 'Household', 'Postcode', 'Tier', 'Suspended', 'Created At']);
            foreach (User::orderBy('id')->cursor() as $u) {
                fputcsv($out, [
                    $u->public_id,
                    $u->name,
                    $u->email,
                    $u->user_type,
                    $u->residency_type,
                    $u->household_name,
                    $u->postcode,
                    $u->membership_tier,
                    $u->suspended ? 'Yes' : 'No',
                    $u->created_at?->toIso8601String() ?? '',
                ]);
            }
            fclose($out);
        }, 'home365ai-users.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function exportPaymentsCsv(Request $request): StreamedResponse
    {
        PortalHelpers::logAdminAction($request, 'EXPORT_PAYMENTS_CSV', 'Exported Stripe payments ledger CSV.');

        return response()->streamDownload(function (): void {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Payment ID', 'Session ID', 'Customer', 'Email', 'Role', 'Type', 'Item', 'Amount (GBP)', 'Status', 'Mode', 'Created At']);
            foreach (Payment::orderByDesc('created_at_iso')->cursor() as $p) {
                fputcsv($out, [
                    $p->id,
                    $p->session_id,
                    $p->customer_name,
                    $p->customer_email,
                    $p->user_type,
                    $p->payment_type,
                    $p->item_title,
                    number_format((float) $p->amount, 2, '.', ''),
                    $p->status,
                    $p->gateway_mode,
                    $p->created_at_iso ?? '',
                ]);
            }
            fclose($out);
        }, 'home365ai-payments.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function moderateDelete(Request $request, string $collection, string $id): JsonResponse
    {
        $map = [
            'listings' => Listing::class,
            'services' => ServiceProvider::class,
            'deals' => Deal::class,
            'contentGuides' => ContentGuide::class,
            'discussions' => Discussion::class,
            'securityAlerts' => SecurityAlert::class,
            'latestUpdates' => LatestUpdate::class,
            'events' => CommunityEvent::class,
            'travelIdeas' => TravelIdea::class,
        ];

        $modelClass = $map[$collection] ?? null;
        if (! $modelClass) {
            return response()->json(['error' => "Unknown moderation collection: {$collection}"], 400);
        }

        $item = $modelClass::find($id);
        if (! $item) {
            return response()->json(['error' => 'Item not found.'], 404);
        }

        $label = $item->title ?? $item->business_name ?? $id;
        $item->delete();
        PortalHelpers::logAdminAction($request, 'CONTENT_MODERATE', "Removed \"{$label}\" from {$collection}.");

        return response()->json(['ok' => true]);
    }
}
