<?php

namespace App\Http\Controllers;

use App\Models\AdminAuditLog;
use App\Models\AgentRule;
use App\Models\AgentRun;
use App\Models\Bill;
use App\Models\ChildProfile;
use App\Models\CommunityEvent;
use App\Models\ConsumerRight;
use App\Models\ContentGuide;
use App\Models\Deal;
use App\Models\Discussion;
use App\Models\Fine;
use App\Models\FriendInvite;
use App\Models\GeoArea;
use App\Models\GovtBenefit;
use App\Models\HouseholdTask;
use App\Models\HouseWork;
use App\Models\JobLossChecklistItem;
use App\Models\LatestUpdate;
use App\Models\Listing;
use App\Models\MembershipPlan;
use App\Models\Neighbour;
use App\Models\Payment;
use App\Models\PortalSetting;
use App\Models\SavingArea;
use App\Models\SavingsGoal;
use App\Models\SavingsTip;
use App\Models\SecurityAlert;
use App\Models\ServiceBooking;
use App\Models\ServiceProvider;
use App\Models\TravelIdea;
use App\Models\Warranty;
use App\Models\WhatsappContact;
use App\Models\WhatsappMessage;
use App\Models\WhatsappTemplate;
use App\Services\PortalHelpers;
use App\Services\SitemapService;
use App\Services\StripeGatewayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PortalController extends Controller
{
    public function health(): JsonResponse
    {
        $dbStart = microtime(true);
        $dbOk = true;
        $driver = config('database.default');
        try {
            DB::select('SELECT 1');
        } catch (\Throwable) {
            $dbOk = false;
        }
        $dbLatencyMs = round((microtime(true) - $dbStart) * 1000, 2);

        return response()->json([
            'status' => $dbOk ? 'ok' : 'degraded',
            'framework' => 'Laravel '.app()->version(),
            'php' => PHP_VERSION,
            'database' => [
                'connected' => $dbOk,
                'driver' => $driver,
                'latencyMs' => $dbLatencyMs,
            ],
            'timestamp' => now()->toIso8601String(),
        ], $dbOk ? 200 : 503);
    }

    public function bootstrap(Request $request, SitemapService $sitemaps, StripeGatewayService $stripe): JsonResponse
    {
        $user = $request->user();
        $baseUrl = $request->getSchemeAndHttpHost();

        $profile = PortalSetting::getJson('profile', [
            'householdName' => 'The Patel-Morgan Household',
            'memberName' => 'Priya Patel',
            'residencyType' => 'homeowner',
            'postcode' => 'TW9 2AQ',
            'town' => 'Richmond, Surrey',
            'whatsappNumber' => '+447700900123',
            'currency' => 'GBP',
            'userType' => 'member',
            'membershipTier' => 'free',
            'billingCycle' => 'monthly',
        ]);

        if ($user) {
            $profile = array_merge($profile, [
                'memberName' => $user->name,
                'householdName' => $user->household_name,
                'userType' => $user->user_type,
                'residencyType' => $user->residency_type,
                'postcode' => $user->postcode,
                'town' => $user->town,
                'whatsappNumber' => $user->whatsapp_number,
                'membershipTier' => $user->membership_tier,
                'billingCycle' => $user->billing_cycle,
            ]);
        }

        $waCloudConfigured = ! empty(env('WHATSAPP_TOKEN')) && ! empty(env('WHATSAPP_PHONE_ID'));

        return response()->json([
            'profile' => $profile,
            'frontendConfig' => PortalSetting::getJson('frontend_config', []),
            'emergencyNumbers' => PortalSetting::getJson('emergency_numbers', []),
            'childRewards' => PortalSetting::getJson('child_rewards', []),
            'bills' => Bill::allApi('due_day', 'asc'),
            'savingsGoals' => SavingsGoal::allApi(),
            'savingsTips' => SavingsTip::allApi(),
            'savingAreas' => SavingArea::allApi(),
            'govtBenefits' => GovtBenefit::allApi('created_at', 'asc'),
            'jobLossChecklist' => JobLossChecklistItem::allApi('id', 'asc'),
            'latestUpdates' => LatestUpdate::allApi('effective_date', 'desc'),
            'consumerRights' => ConsumerRight::allApi('id', 'asc'),
            'deals' => Deal::allApi('created_at', 'desc'),
            'membershipPlans' => MembershipPlan::allApi('monthly_price', 'asc'),
            'payments' => Payment::allApi('created_at_iso', 'desc'),
            'houseWorks' => HouseWork::allApi('due_date', 'asc'),
            'warranties' => Warranty::allApi('expiry_date', 'asc'),
            'securityAlerts' => SecurityAlert::allApi('reported_at', 'desc'),
            'fines' => Fine::allApi('due_date', 'asc'),
            'listings' => Listing::allApi('created_at', 'desc'),
            'services' => ServiceProvider::allApi('rating', 'desc'),
            'bookings' => ServiceBooking::allApi('created_at_iso', 'desc'),
            'children' => ChildProfile::allApi('id', 'asc'),
            'tasks' => HouseholdTask::allApi('due_date', 'asc'),
            'events' => CommunityEvent::allApi('date', 'asc'),
            'travelIdeas' => TravelIdea::allApi('id', 'asc'),
            'neighbours' => Neighbour::allApi('id', 'asc'),
            'friendInvites' => FriendInvite::allApi('sent_at', 'desc'),
            'whatsappContacts' => WhatsappContact::allApi('id', 'asc'),
            'whatsappTemplates' => WhatsappTemplate::allApi('id', 'asc'),
            'whatsappMessages' => WhatsappMessage::allApi('sent_at', 'desc'),
            'discussions' => Discussion::allApi('created_at_iso', 'desc'),
            'contentGuides' => ContentGuide::allApi('updated_at_iso', 'desc'),
            'geoAreas' => GeoArea::allApi('id', 'asc'),
            'agentRules' => AgentRule::allApi('id', 'asc'),
            'agentRuns' => AgentRun::allApi('created_at_iso', 'desc'),
            'adminAuditLog' => AdminAuditLog::allApi('created_at_iso', 'desc'),
            'currentUser' => $user ? $user->toApiArray() : null,
            'seoSummary' => $sitemaps->getSummary($baseUrl),
            'stripeGateway' => $stripe->getStatus($baseUrl),
            'whatsappConfig' => [
                'cloudApiConfigured' => $waCloudConfigured,
                'mode' => $waCloudConfigured ? 'WhatsApp Business Cloud API' : 'WhatsApp Click-to-Chat + Live Dispatch Log',
            ],
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $profile = PortalSetting::getJson('profile', []) ?: [];
        $user = $request->user();

        if ($request->filled('householdName')) {
            $profile['householdName'] = PortalHelpers::cleanString($request->input('householdName'), 120);
        }
        if ($request->filled('memberName')) {
            $profile['memberName'] = PortalHelpers::cleanString($request->input('memberName'), 100);
        }
        if (in_array($request->input('residencyType'), ['homeowner', 'tenant'], true)) {
            $profile['residencyType'] = $request->input('residencyType');
        }
        if ($request->filled('userType')) {
            $profile['userType'] = PortalHelpers::normalizeUserType(
                $request->input('userType'),
                $user?->isAdmin() ?? false
            );
        }
        if ($request->filled('postcode')) {
            $profile['postcode'] = strtoupper(PortalHelpers::cleanString($request->input('postcode'), 20));
        }
        if ($request->filled('town')) {
            $profile['town'] = PortalHelpers::cleanString($request->input('town'), 100);
        }
        if ($request->filled('whatsappNumber')) {
            $profile['whatsappNumber'] = PortalHelpers::cleanString($request->input('whatsappNumber'), 32);
        }

        PortalSetting::setJson('profile', $profile);

        if ($user) {
            $user->update([
                'name' => $profile['memberName'] ?? $user->name,
                'household_name' => $profile['householdName'] ?? $user->household_name,
                'residency_type' => $profile['residencyType'] ?? $user->residency_type,
                'user_type' => $user->isAdmin() ? 'admin' : ($profile['userType'] ?? $user->user_type),
                'postcode' => $profile['postcode'] ?? $user->postcode,
                'town' => $profile['town'] ?? $user->town,
                'whatsapp_number' => $profile['whatsappNumber'] ?? $user->whatsapp_number,
            ]);
        }

        return response()->json(['profile' => $profile]);
    }

    public function selectMembership(Request $request): JsonResponse
    {
        $tier = in_array($request->input('tier'), ['free', 'plus', 'family_pro'], true)
            ? $request->input('tier')
            : 'free';
        $cycle = $request->input('billingCycle') === 'annual' ? 'annual' : 'monthly';

        $profile = PortalSetting::getJson('profile', []) ?: [];
        $profile['membershipTier'] = $tier;
        $profile['billingCycle'] = $cycle;
        PortalSetting::setJson('profile', $profile);

        if ($user = $request->user()) {
            $user->update(['membership_tier' => $tier, 'billing_cycle' => $cycle]);
        }

        return response()->json(['profile' => $profile]);
    }

    public function sitemapSummary(Request $request, SitemapService $sitemaps): JsonResponse
    {
        return response()->json($sitemaps->getSummary($request->getSchemeAndHttpHost()));
    }
}
