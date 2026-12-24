<?php

namespace App\Services;

use App\Models\AgentRule;
use App\Models\AgentRun;
use App\Models\Bill;
use App\Models\ChildProfile;
use App\Models\ContentGuide;
use App\Models\Fine;
use App\Models\Neighbour;
use App\Models\PortalSetting;
use App\Models\SavingsTip;
use App\Models\ServiceBooking;
use App\Models\ServiceProvider;
use App\Models\Warranty;
use App\Models\WhatsappMessage;

class ConciergeAgentService
{
    public function execute(string $prompt, ?string $missionId = null, string $mode = 'interactive'): AgentRun
    {
        $profile = PortalSetting::getJson('profile', []) ?: [];
        $role = $profile['userType'] ?? 'member';
        $postcode = $profile['postcode'] ?? 'TW9 2AQ';
        $memberName = $profile['memberName'] ?? 'Priya Patel';
        $lower = strtolower($prompt.' '.($missionId ?? ''));

        $steps = [];
        $mutated = false;
        $waLink = null;
        $summary = '';

        if ($missionId === 'warranty_autopilot' || str_contains($lower, 'warrant')) {
            $warranty = Warranty::where('auto_assign_status', '!=', 'assigned')->first() ?? Warranty::first();
            $trader = ServiceProvider::where('warranty_partner', true)->first() ?? ServiceProvider::first();
            if ($warranty && $trader) {
                $warranty->update([
                    'assigned_service_id' => $trader->id,
                    'assigned_business_name' => $trader->business_name,
                    'auto_assign_status' => 'assigned',
                ]);
                $booking = ServiceBooking::create([
                    'id' => PortalHelpers::makeId('bk'),
                    'service_id' => $trader->id,
                    'business_name' => $trader->business_name,
                    'customer_name' => $memberName,
                    'preferred_date' => now()->addDays(5)->toDateString(),
                    'time_slot' => '09:00 – 11:00',
                    'notes' => "Pre-expiry warranty check for {$warranty->item_name} ({$warranty->serial_number}).",
                    'status' => 'Confirmed',
                    'deposit_paid' => false,
                    'created_at_iso' => now()->toIso8601String(),
                ]);
                $msg = "Hi {$trader->provider_name}, Home365AI Concierge assigned {$warranty->item_name} warranty check at {$postcode} before expiry ({$warranty->expiry_date}).";
                $waLink = PortalHelpers::buildWaLink($trader->whatsapp, $msg);
                WhatsappMessage::create([
                    'id' => PortalHelpers::makeId('wa'),
                    'contact_name' => $trader->business_name,
                    'phone' => $trader->whatsapp,
                    'category' => 'Warranty',
                    'body' => $msg,
                    'direction' => 'outbound',
                    'status' => 'sent',
                    'channel' => 'WhatsApp Click-to-Chat',
                    'sent_at' => now()->toIso8601String(),
                    'wa_link' => $waLink,
                ]);
                $steps[] = ['id' => PortalHelpers::makeId('stp'), 'tool' => 'assign_warranty_trader', 'title' => 'Assigned vetted warranty specialist', 'detail' => "{$warranty->item_name} assigned to {$trader->business_name} (Booking {$booking->id})."];
                $steps[] = ['id' => PortalHelpers::makeId('stp'), 'tool' => 'dispatch_whatsapp', 'title' => 'Prepared WhatsApp dispatch', 'detail' => "Logged pre-expiry service briefing for {$trader->provider_name}."];
                $mutated = true;
                $summary = "Assigned {$warranty->item_name} to {$trader->business_name} and confirmed a pre-expiry visit.";
            }
        } elseif ($missionId === 'savings_audit' || str_contains($lower, 'bill') || str_contains($lower, 'saving')) {
            if (preg_match('/add\s+(.+?)\s+bill.*?£?(\d+(?:\.\d{1,2})?)/i', $prompt, $m)) {
                $provider = trim($m[1]);
                $amount = (float) $m[2];
                $bill = Bill::create([
                    'id' => PortalHelpers::makeId('bill'),
                    'provider' => ucwords($provider),
                    'category' => str_contains(strtolower($provider), 'broadband') ? 'Broadband' : 'Utilities',
                    'monthly_amount' => $amount,
                    'due_day' => 15,
                    'due_date' => now()->addDays(14)->toDateString(),
                    'status' => 'due_soon',
                    'contract_ends' => now()->addYear()->toDateString(),
                    'auto_pay' => true,
                    'potential_saving_yearly' => round($amount * 1.8),
                    'notes' => 'Added via Home Concierge.',
                ]);
                $steps[] = ['id' => PortalHelpers::makeId('stp'), 'tool' => 'create_bill', 'title' => 'Added household bill to ledger', 'detail' => "{$bill->provider} (£{$amount}/mo) saved to SQL database."];
                $mutated = true;
                $summary = "Added {$bill->provider} (£{$amount}/mo) to your monthly bills ledger.";
            } else {
                $tip = SavingsTip::where('applied', false)->orderByDesc('estimated_yearly_saving')->first();
                if ($tip) {
                    $tip->update(['applied' => true]);
                    $steps[] = ['id' => PortalHelpers::makeId('stp'), 'tool' => 'apply_savings_tip', 'title' => 'Applied top annual saving switch', 'detail' => "{$tip->title} (+£{$tip->estimated_yearly_saving}/yr)."];
                    $mutated = true;
                    $summary = "Audited live bills and unlocked £{$tip->estimated_yearly_saving}/yr with {$tip->title}.";
                } else {
                    $total = Bill::sum('monthly_amount');
                    $steps[] = ['id' => PortalHelpers::makeId('stp'), 'tool' => 'audit_bills', 'title' => 'Completed monthly bill audit', 'detail' => 'Active monthly outgoings total £'.number_format((float) $total, 2).'.'];
                    $summary = 'All quick-switch tips are already applied; monthly outgoings stand at £'.number_format((float) $total, 2).'.';
                }
            }
        } elseif ($missionId === 'fines_shield' || str_contains($lower, 'fine') || str_contains($lower, 'pcn') || str_contains($lower, 'mot')) {
            $openFines = Fine::where('status', '!=', 'resolved')->get();
            foreach ($openFines as $fine) {
                $fine->update(['whatsapp_alert' => true]);
            }
            $atRisk = $openFines->sum('amount_at_risk');
            $discounted = $openFines->sum('discounted_amount');
            $msg = "Home365AI Fine Shield ({$postcode}): {$openFines->count()} open notice(s). Pay within discount window to save £".number_format(max(0, $atRisk - $discounted), 0).'.';
            $waLink = PortalHelpers::buildWaLink($profile['whatsappNumber'] ?? '+447700900123', $msg);
            $steps[] = ['id' => PortalHelpers::makeId('stp'), 'tool' => 'arm_fine_shield', 'title' => 'Armed UK Fine & Deadline Shield', 'detail' => "Checked {$openFines->count()} open fine(s); potential early-payment saving £".number_format(max(0, $atRisk - $discounted), 0).'.'];
            $mutated = $openFines->isNotEmpty();
            $summary = $msg;
        } elseif ($missionId === 'social_connect' || str_contains($lower, 'neighbour') || str_contains($lower, 'next door')) {
            $incoming = Neighbour::where('connection_status', 'incoming')->get();
            foreach ($incoming as $n) {
                $n->update(['connection_status' => 'connected']);
                $steps[] = ['id' => PortalHelpers::makeId('stp'), 'tool' => 'accept_neighbour', 'title' => 'Connected with neighbour', 'detail' => "Accepted {$n->name} ({$n->street}, {$n->postcode})."];
            }
            $mutated = $incoming->isNotEmpty();
            $summary = $incoming->isNotEmpty()
                ? "Accepted {$incoming->count()} incoming People Next Door invitation(s)."
                : 'No pending incoming neighbour invitations right now.';
        } elseif ($missionId === 'trader_autopilot' || str_contains($lower, 'confirm') && str_contains($lower, 'job')) {
            $pending = ServiceBooking::where('status', 'Requested')->get();
            foreach ($pending as $b) {
                $b->update(['status' => 'Confirmed']);
                $steps[] = ['id' => PortalHelpers::makeId('stp'), 'tool' => 'confirm_booking', 'title' => 'Confirmed customer job', 'detail' => "{$b->customer_name} on {$b->preferred_date} ({$b->time_slot})."];
            }
            $mutated = $pending->isNotEmpty();
            $summary = $pending->isNotEmpty()
                ? "Confirmed {$pending->count()} pending customer booking(s)."
                : 'All scheduled trader jobs are already confirmed.';
        } elseif ($missionId === 'publish_seo_guide' || str_contains($lower, 'seo') || str_contains($lower, 'guide')) {
            $ai = new AiContentService;
            $gen = $ai->generateDraft(['contentType' => 'guide', 'topic' => "Local Home Savings & Maintenance in {$postcode}", 'area' => $profile['town'] ?? 'Richmond', 'postcode' => $postcode]);
            $draft = $gen['draft'];
            $slug = PortalHelpers::uniqueSlug(ContentGuide::class, $draft['slug'] ?? $draft['title']);
            $guide = ContentGuide::create([
                'id' => PortalHelpers::makeId('guide'),
                'slug' => $slug,
                'title' => $draft['title'],
                'category' => $draft['category'] ?? 'Bills & Energy',
                'audience' => 'both',
                'region' => $draft['region'] ?? $postcode,
                'read_time' => $draft['readTime'] ?? '5 min read',
                'updated_at_iso' => now()->toDateString(),
                'author' => $memberName,
                'meta_description' => $draft['metaDescription'] ?? '',
                'quick_answer' => $draft['quickAnswer'] ?? '',
                'key_facts' => $draft['keyFacts'] ?? [],
                'sections' => $draft['sections'] ?? [],
                'faqs' => $draft['faqs'] ?? [],
            ]);
            $steps[] = ['id' => PortalHelpers::makeId('stp'), 'tool' => 'publish_seo_guide', 'title' => 'Published indexed SEO/GEO guide', 'detail' => "/guides/{$guide->slug} added to SQL database and /sitemap.xml."];
            $mutated = true;
            $summary = "Published new local SEO guide at /guides/{$guide->slug}.";
        } elseif (str_contains($lower, 'point') || str_contains($lower, 'star') || str_contains($lower, 'award')) {
            $child = ChildProfile::all()->first(fn ($c) => str_contains($lower, strtolower($c->name))) ?? ChildProfile::first();
            $pts = preg_match('/(\d+)\s*(?:pt|point|star)/i', $prompt, $m) ? (int) $m[1] : 10;
            if ($child) {
                $ach = $child->achievements ?? [];
                array_unshift($ach, [
                    'id' => PortalHelpers::makeId('ach'),
                    'title' => PortalHelpers::cleanString($prompt, 90),
                    'category' => 'School Result',
                    'points' => $pts,
                    'date' => now()->toDateString(),
                ]);
                $child->update([
                    'reward_stars' => $child->reward_stars + $pts,
                    'achievements' => $ach,
                ]);
                $steps[] = ['id' => PortalHelpers::makeId('stp'), 'tool' => 'award_child_points', 'title' => "Awarded {$pts} stars to {$child->name}", 'detail' => "New balance: {$child->reward_stars} stars."];
                $mutated = true;
                $summary = "Awarded {$pts} reward stars to {$child->name} (total: {$child->reward_stars}).";
            }
        } elseif (str_contains($lower, 'book') || str_contains($lower, 'electric') || str_contains($lower, 'plumber')) {
            $trader = ServiceProvider::all()->first(fn ($s) => str_contains($lower, strtolower($s->category))) ?? ServiceProvider::first();
            if ($trader) {
                $booking = ServiceBooking::create([
                    'id' => PortalHelpers::makeId('bk'),
                    'service_id' => $trader->id,
                    'business_name' => $trader->business_name,
                    'customer_name' => $memberName,
                    'preferred_date' => now()->addDays(4)->toDateString(),
                    'time_slot' => '10:00 – 12:00',
                    'notes' => $prompt,
                    'status' => 'Requested',
                    'deposit_paid' => false,
                    'created_at_iso' => now()->toIso8601String(),
                ]);
                $waLink = PortalHelpers::buildWaLink($trader->whatsapp, "Hi {$trader->provider_name}, requesting a visit at {$postcode}: {$prompt}");
                $steps[] = ['id' => PortalHelpers::makeId('stp'), 'tool' => 'create_service_booking', 'title' => "Requested visit with {$trader->business_name}", 'detail' => "Booked for {$booking->preferred_date} ({$booking->time_slot})."];
                $mutated = true;
                $summary = "Booked {$trader->business_name} for {$booking->preferred_date}.";
            }
        } else {
            $steps[] = ['id' => PortalHelpers::makeId('stp'), 'tool' => 'household_briefing', 'title' => 'Reviewed live household database', 'detail' => Bill::count().' bills, '.Warranty::count().' warranties, '.Fine::where('status', '!=', 'resolved')->count().' open fines checked.'];
            $summary = "Reviewed live SQL state for {$postcode}: ".Bill::count().' bills and '.Warranty::count().' active warranties tracked.';
        }

        if ($missionId) {
            AgentRule::where('mission_id', $missionId)->update(['last_run_at' => now()->toIso8601String()]);
        }

        return AgentRun::create([
            'id' => PortalHelpers::makeId('run'),
            'prompt' => PortalHelpers::cleanString($prompt, 400),
            'user_type' => $role,
            'mode' => $mode,
            'created_at_iso' => now()->toIso8601String(),
            'summary' => $summary,
            'mutated' => $mutated,
            'wa_link' => $waLink,
            'steps' => $steps,
        ]);
    }
}
