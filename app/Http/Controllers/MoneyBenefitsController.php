<?php

namespace App\Http\Controllers;

use App\Models\Bill;
use App\Models\ConsumerRight;
use App\Models\Deal;
use App\Models\GovtBenefit;
use App\Models\JobLossChecklistItem;
use App\Models\LatestUpdate;
use App\Models\PortalSetting;
use App\Models\SavingArea;
use App\Models\SavingsGoal;
use App\Models\SavingsTip;
use App\Services\PortalHelpers;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MoneyBenefitsController extends Controller
{
    public function storeBill(Request $request): JsonResponse
    {
        $provider = PortalHelpers::cleanString($request->input('provider'), 120);
        if ($provider === '') {
            return response()->json(['error' => 'Provider is required.'], 400);
        }
        $dueDay = max(1, min(31, (int) ($request->input('dueDay') ?? 1)));
        $bill = Bill::create([
            'id' => PortalHelpers::makeId('bill'),
            'provider' => $provider,
            'category' => PortalHelpers::cleanString($request->input('category', 'Utilities'), 64),
            'monthly_amount' => max(0, (float) ($request->input('monthlyAmount') ?? 0)),
            'due_day' => $dueDay,
            'due_date' => PortalHelpers::cleanString($request->input('dueDate'), 32) ?: now()->day(min($dueDay, 28))->toDateString(),
            'status' => in_array($request->input('status'), ['paid', 'due_soon', 'overdue'], true) ? $request->input('status') : 'due_soon',
            'contract_ends' => PortalHelpers::cleanString($request->input('contractEnds'), 32) ?: now()->addYear()->toDateString(),
            'auto_pay' => (bool) $request->input('autoPay', true),
            'potential_saving_yearly' => max(0, (float) ($request->input('potentialSavingYearly') ?? 0)),
            'notes' => PortalHelpers::cleanString($request->input('notes', ''), 400),
        ]);

        return response()->json(['bill' => $bill->toApiArray()], 201);
    }

    public function updateBill(Request $request, string $id): JsonResponse
    {
        $bill = Bill::find($id);
        if (! $bill) {
            return response()->json(['error' => 'Bill not found.'], 404);
        }
        if ($request->has('status')) {
            $bill->status = PortalHelpers::cleanString($request->input('status'), 24);
        }
        if ($request->has('monthlyAmount')) {
            $bill->monthly_amount = max(0, (float) $request->input('monthlyAmount'));
        }
        if ($request->has('autoPay')) {
            $bill->auto_pay = (bool) $request->input('autoPay');
        }
        $bill->save();

        return response()->json(['bill' => $bill->toApiArray()]);
    }

    public function destroyBill(string $id): JsonResponse
    {
        Bill::where('id', $id)->delete();

        return response()->json(['ok' => true]);
    }

    public function storeSavingsGoal(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 160);
        if ($title === '') {
            return response()->json(['error' => 'Goal title is required.'], 400);
        }
        $goal = SavingsGoal::create([
            'id' => PortalHelpers::makeId('goal'),
            'title' => $title,
            'target_amount' => max(1, (float) ($request->input('targetAmount') ?? 1000)),
            'current_amount' => max(0, (float) ($request->input('currentAmount') ?? 0)),
            'monthly_contribution' => max(0, (float) ($request->input('monthlyContribution') ?? 100)),
            'target_date' => PortalHelpers::cleanString($request->input('targetDate'), 32) ?: now()->addYear()->toDateString(),
            'category' => PortalHelpers::cleanString($request->input('category', 'Home'), 64),
        ]);

        return response()->json(['goal' => $goal->toApiArray()], 201);
    }

    public function updateSavingsGoal(Request $request, string $id): JsonResponse
    {
        $goal = SavingsGoal::find($id);
        if (! $goal) {
            return response()->json(['error' => 'Savings goal not found.'], 404);
        }
        if ($request->has('addAmount')) {
            $goal->current_amount = max(0, $goal->current_amount + (float) $request->input('addAmount'));
        } elseif ($request->has('currentAmount')) {
            $goal->current_amount = max(0, (float) $request->input('currentAmount'));
        }
        $goal->save();

        return response()->json(['goal' => $goal->toApiArray()]);
    }

    public function applySavingsTip(string $id): JsonResponse
    {
        $tip = SavingsTip::find($id);
        if (! $tip) {
            return response()->json(['error' => 'Tip not found.'], 404);
        }
        $tip->applied = ! $tip->applied;
        $tip->save();

        return response()->json(['tip' => $tip->toApiArray()]);
    }

    public function storeSavingArea(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 180);
        if ($title === '') {
            return response()->json(['error' => 'Saving area title is required.'], 400);
        }
        $checklist = [];
        $rawItems = $request->input('checklist', []);
        if (is_array($rawItems)) {
            foreach ($rawItems as $item) {
                $label = PortalHelpers::cleanString($item['label'] ?? '', 200);
                if ($label !== '') {
                    $checklist[] = [
                        'id' => PortalHelpers::makeId('chk'),
                        'label' => $label,
                        'saving' => max(0, (float) ($item['saving'] ?? 0)),
                        'completed' => false,
                    ];
                }
            }
        }
        if ($checklist === []) {
            $checklist[] = [
                'id' => PortalHelpers::makeId('chk'),
                'label' => PortalHelpers::cleanString($request->input('firstAction', 'Audit renewal & compare tariffs'), 180),
                'saving' => max(0, (float) ($request->input('estimatedSaving') ?? 150)),
                'completed' => false,
            ];
        }

        $area = SavingArea::create([
            'id' => PortalHelpers::makeId('area'),
            'title' => $title,
            'audience' => in_array($request->input('audience'), ['homeowner', 'tenant', 'both'], true) ? $request->input('audience') : 'both',
            'category' => PortalHelpers::cleanString($request->input('category', 'Bills & Energy'), 64),
            'difficulty' => PortalHelpers::cleanString($request->input('difficulty', 'Quick win'), 40),
            'uk_scheme_note' => PortalHelpers::cleanString($request->input('ukSchemeNote', ''), 300),
            'summary' => PortalHelpers::cleanString($request->input('summary', ''), 400),
            'checklist' => $checklist,
        ]);

        return response()->json(['area' => $area->toApiArray()], 201);
    }

    public function toggleSavingChecklist(string $areaId, string $itemId): JsonResponse
    {
        $area = SavingArea::find($areaId);
        if (! $area) {
            return response()->json(['error' => 'Saving area not found.'], 404);
        }
        $list = $area->checklist ?? [];
        foreach ($list as &$item) {
            if (($item['id'] ?? '') === $itemId) {
                $item['completed'] = ! ($item['completed'] ?? false);
            }
        }
        $area->checklist = $list;
        $area->save();

        return response()->json(['area' => $area->toApiArray()]);
    }

    public function destroySavingArea(string $areaId): JsonResponse
    {
        SavingArea::where('id', $areaId)->delete();

        return response()->json(['ok' => true]);
    }

    public function updateGovtBenefit(Request $request, string $id): JsonResponse
    {
        $benefit = GovtBenefit::find($id);
        if (! $benefit) {
            return response()->json(['error' => 'Benefit not found.'], 404);
        }
        $status = $request->input('claimStatus');
        if (in_array($status, ['eligible', 'claimed', 'not_applicable'], true)) {
            $benefit->claim_status = $status;
            $benefit->save();
        }

        return response()->json(['benefit' => $benefit->toApiArray()]);
    }

    public function toggleJobLossChecklist(string $id): JsonResponse
    {
        $item = JobLossChecklistItem::find($id);
        if (! $item) {
            return response()->json(['error' => 'Checklist item not found.'], 404);
        }
        $item->completed = ! $item->completed;
        $item->save();

        return response()->json(['item' => $item->toApiArray()]);
    }

    public function storeLatestUpdate(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 220);
        if ($title === '') {
            return response()->json(['error' => 'Update title is required.'], 400);
        }
        $slug = PortalHelpers::uniqueSlug(LatestUpdate::class, $title);
        $update = LatestUpdate::create([
            'id' => PortalHelpers::makeId('upd'),
            'slug' => $slug,
            'title' => $title,
            'category' => PortalHelpers::cleanString($request->input('category', 'UK Policy'), 80),
            'urgency' => in_array($request->input('urgency'), ['action_needed', 'new_rule', 'money_saver'], true) ? $request->input('urgency') : 'new_rule',
            'effective_date' => PortalHelpers::cleanString($request->input('effectiveDate'), 32) ?: now()->toDateString(),
            'source' => PortalHelpers::cleanString($request->input('source', 'GOV.UK'), 140),
            'summary' => PortalHelpers::cleanString($request->input('summary', ''), 600),
            'what_to_do' => PortalHelpers::cleanString($request->input('whatToDo', ''), 600),
            'read' => false,
        ]);

        return response()->json(['update' => $update->toApiArray(), 'url' => "/updates/{$slug}"], 201);
    }

    public function markUpdateRead(Request $request, string $id): JsonResponse
    {
        $update = LatestUpdate::find($id);
        if (! $update) {
            return response()->json(['error' => 'Update not found.'], 404);
        }
        $update->read = $request->has('read') ? (bool) $request->input('read') : ! $update->read;
        $update->save();

        return response()->json(['update' => $update->toApiArray()]);
    }

    public function draftConsumerClaim(Request $request): JsonResponse
    {
        $right = ConsumerRight::find((string) $request->input('rightId')) ?? ConsumerRight::first();
        $company = PortalHelpers::cleanString($request->input('company', 'The Company'), 120);
        $orderRef = PortalHelpers::cleanString($request->input('orderRef', 'REF-0001'), 80);
        $amount = max(0, (float) ($request->input('amount') ?? 0));
        $issue = PortalHelpers::cleanString($request->input('issue', 'Item / service was faulty or not as described.'), 500);
        $profile = PortalSetting::getJson('profile', []) ?: [];
        $member = $profile['memberName'] ?? 'Household Member';
        $postcode = $profile['postcode'] ?? 'TW9 2AQ';

        $lawRef = $right?->law_reference ?? 'Consumer Rights Act 2015';
        $escalation = $right?->escalation_body ?? 'Alternative Dispute Resolution / Financial Ombudsman';
        $subject = "Formal Statutory Claim under {$lawRef} — Ref: {$orderRef}";
        $amountLine = $amount > 0 ? "Amount claimed: £".number_format($amount, 2)."\n" : '';

        $letter = "Dear {$company} Customer Resolutions Team,\n\n"
            ."I am writing formally to exercise my statutory UK consumer rights under the {$lawRef} regarding reference {$orderRef}.\n\n"
            ."Summary of issue:\n{$issue}\n{$amountLine}\n"
            ."Under the {$lawRef}, I request a full remedy (refund, repair, or statutory compensation) within 14 calendar days of this notice. "
            ."If this matter is not resolved promptly, I will escalate the case to {$escalation} and/or initiate a Section 75 / Chargeback claim with my card provider.\n\n"
            ."Yours faithfully,\n{$member}\nPostcode: {$postcode}\nDate: ".now()->format('j F Y');

        return response()->json([
            'subject' => $subject,
            'letter' => $letter,
            'lawReference' => $lawRef,
            'escalationBody' => $escalation,
        ]);
    }

    public function storeDeal(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 200);
        if ($title === '') {
            return response()->json(['error' => 'Deal title is required.'], 400);
        }
        $slug = PortalHelpers::uniqueSlug(Deal::class, $title);
        $deal = Deal::create([
            'id' => PortalHelpers::makeId('deal'),
            'slug' => $slug,
            'title' => $title,
            'brand' => PortalHelpers::cleanString($request->input('brand', 'Local Partner'), 120),
            'category' => PortalHelpers::cleanString($request->input('category', 'Home Services'), 80),
            'discount_badge' => PortalHelpers::cleanString($request->input('discountBadge', '15% OFF'), 60),
            'voucher_code' => strtoupper(PortalHelpers::cleanString($request->input('voucherCode', 'HOME365'), 40)),
            'member_tier' => in_array($request->input('memberTier'), ['free', 'plus', 'family_pro'], true) ? $request->input('memberTier') : 'free',
            'estimated_saving' => max(0, (float) ($request->input('estimatedSaving') ?? 50)),
            'expires_at' => PortalHelpers::cleanString($request->input('expiresAt'), 40) ?: now()->addDays(30)->toDateString(),
            'claims' => 0,
            'summary' => PortalHelpers::cleanString($request->input('summary', ''), 400),
            'terms' => PortalHelpers::cleanString($request->input('terms', 'Quote voucher code before booking.'), 400),
        ]);

        return response()->json(['deal' => $deal->toApiArray(), 'url' => "/deals/{$slug}"], 201);
    }

    public function claimDeal(string $id): JsonResponse
    {
        $deal = Deal::find($id);
        if (! $deal) {
            return response()->json(['error' => 'Deal not found.'], 404);
        }
        $deal->claims = $deal->claims + 1;
        $deal->save();

        return response()->json(['deal' => $deal->toApiArray()]);
    }
}
