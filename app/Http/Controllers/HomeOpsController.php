<?php

namespace App\Http\Controllers;

use App\Models\Fine;
use App\Models\HouseWork;
use App\Models\PortalSetting;
use App\Models\SecurityAlert;
use App\Models\ServiceBooking;
use App\Models\ServiceProvider;
use App\Models\Warranty;
use App\Models\WhatsappMessage;
use App\Services\PortalHelpers;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HomeOpsController extends Controller
{
    public function storeWarranty(Request $request): JsonResponse
    {
        $itemName = PortalHelpers::cleanString($request->input('itemName'), 180);
        if ($itemName === '') {
            return response()->json(['error' => 'Item name is required.'], 400);
        }
        $warranty = Warranty::create([
            'id' => PortalHelpers::makeId('war'),
            'item_name' => $itemName,
            'brand' => PortalHelpers::cleanString($request->input('brand', 'Home Appliance'), 100),
            'model' => PortalHelpers::cleanString($request->input('model', ''), 120),
            'serial_number' => PortalHelpers::cleanString($request->input('serialNumber', ''), 100),
            'category' => PortalHelpers::cleanString($request->input('category', 'Appliances'), 80),
            'purchase_date' => PortalHelpers::cleanString($request->input('purchaseDate'), 40) ?: now()->toDateString(),
            'expiry_date' => PortalHelpers::cleanString($request->input('expiryDate'), 40) ?: now()->addYears(2)->toDateString(),
            'warranty_years' => max(1, (int) ($request->input('warrantyYears') ?? 2)),
            'auto_assign_enabled' => (bool) $request->input('autoAssignEnabled', true),
            'auto_assign_days_before' => max(7, (int) ($request->input('autoAssignDaysBefore') ?? 30)),
            'assigned_service_id' => $request->input('assignedServiceId') ?: null,
            'assigned_business_name' => $request->input('assignedBusinessName') ?: null,
            'auto_assign_status' => 'armed',
            'scan_source' => PortalHelpers::cleanString($request->input('scanSource', 'Mobile Camera Receipt Scan'), 80),
            'notes' => PortalHelpers::cleanString($request->input('notes', ''), 400),
        ]);

        return response()->json(['warranty' => $warranty->toApiArray()], 201);
    }

    public function updateWarranty(Request $request, string $id): JsonResponse
    {
        $warranty = Warranty::find($id);
        if (! $warranty) {
            return response()->json(['error' => 'Warranty not found.'], 404);
        }
        if ($request->has('autoAssignEnabled')) {
            $warranty->auto_assign_enabled = (bool) $request->input('autoAssignEnabled');
        }
        if ($request->has('autoAssignDaysBefore')) {
            $warranty->auto_assign_days_before = max(7, (int) $request->input('autoAssignDaysBefore'));
        }
        if ($request->has('notes')) {
            $warranty->notes = PortalHelpers::cleanString($request->input('notes'), 400);
        }
        $warranty->save();

        return response()->json(['warranty' => $warranty->toApiArray()]);
    }

    public function autoAssignWarranty(Request $request, string $id): JsonResponse
    {
        $warranty = Warranty::find($id);
        if (! $warranty) {
            return response()->json(['error' => 'Warranty not found.'], 404);
        }

        $trader = null;
        if ($request->filled('serviceId')) {
            $trader = ServiceProvider::find((string) $request->input('serviceId'));
        }
        if (! $trader) {
            $trader = ServiceProvider::where('warranty_partner', true)->first() ?? ServiceProvider::first();
        }
        if (! $trader) {
            return response()->json(['error' => 'No local trader available to assign.'], 400);
        }

        $profile = PortalSetting::getJson('profile', []) ?: [];
        $customerName = $profile['memberName'] ?? 'Priya Patel';
        $postcode = $profile['postcode'] ?? 'TW9 2AQ';

        $warranty->update([
            'assigned_service_id' => $trader->id,
            'assigned_business_name' => $trader->business_name,
            'auto_assign_status' => 'assigned',
        ]);

        $booking = ServiceBooking::create([
            'id' => PortalHelpers::makeId('bk'),
            'service_id' => $trader->id,
            'business_name' => $trader->business_name,
            'customer_name' => $customerName,
            'preferred_date' => now()->addDays(7)->toDateString(),
            'time_slot' => '09:00 – 11:00',
            'notes' => "Auto-assigned pre-expiry warranty inspection for {$warranty->item_name} (Serial: {$warranty->serial_number}, expires {$warranty->expiry_date}).",
            'status' => 'Confirmed',
            'deposit_paid' => false,
            'created_at_iso' => now()->toIso8601String(),
        ]);

        $body = "Hi {$trader->provider_name}, Home365AI auto-assigned a pre-expiry warranty check for {$warranty->item_name} at {$postcode} before {$warranty->expiry_date}.";
        $waLink = PortalHelpers::buildWaLink($trader->whatsapp, $body);

        WhatsappMessage::create([
            'id' => PortalHelpers::makeId('wa'),
            'contact_name' => $trader->business_name,
            'phone' => $trader->whatsapp,
            'category' => 'Warranty',
            'body' => $body,
            'direction' => 'outbound',
            'status' => 'sent',
            'channel' => 'WhatsApp Click-to-Chat',
            'sent_at' => now()->toIso8601String(),
            'wa_link' => $waLink,
        ]);

        return response()->json([
            'warranty' => $warranty->toApiArray(),
            'booking' => $booking->toApiArray(),
            'waLink' => $waLink,
        ]);
    }

    public function destroyWarranty(string $id): JsonResponse
    {
        Warranty::where('id', $id)->delete();

        return response()->json(['ok' => true]);
    }

    public function storeSecurityAlert(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 200);
        if ($title === '') {
            return response()->json(['error' => 'Alert title is required.'], 400);
        }
        $profile = PortalSetting::getJson('profile', []) ?: [];
        $alert = SecurityAlert::create([
            'id' => PortalHelpers::makeId('sec'),
            'title' => $title,
            'category' => PortalHelpers::cleanString($request->input('category', 'Neighbourhood Watch'), 80),
            'severity' => in_array($request->input('severity'), ['low', 'medium', 'high'], true) ? $request->input('severity') : 'medium',
            'location' => PortalHelpers::cleanString($request->input('location'), 140) ?: ($profile['postcode'] ?? 'TW9 2AQ'),
            'reported_by' => PortalHelpers::cleanString($request->input('reportedBy'), 120) ?: ($profile['memberName'] ?? 'Local Resident'),
            'verified' => false,
            'reported_at' => now()->toIso8601String(),
            'confirmations' => 1,
            'confirmed' => true,
            'advice' => PortalHelpers::cleanString($request->input('advice', ''), 500),
        ]);

        return response()->json(['alert' => $alert->toApiArray()], 201);
    }

    public function confirmSecurityAlert(string $id): JsonResponse
    {
        $alert = SecurityAlert::find($id);
        if (! $alert) {
            return response()->json(['error' => 'Alert not found.'], 404);
        }
        $alert->confirmations = $alert->confirmations + 1;
        $alert->confirmed = true;
        if ($alert->confirmations >= 3) {
            $alert->verified = true;
        }
        $alert->save();

        return response()->json(['alert' => $alert->toApiArray()]);
    }

    public function storeFine(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 200);
        if ($title === '') {
            return response()->json(['error' => 'Fine title is required.'], 400);
        }
        $amount = max(0, (float) ($request->input('amountAtRisk') ?? 0));
        $fine = Fine::create([
            'id' => PortalHelpers::makeId('fine'),
            'title' => $title,
            'fine_type' => PortalHelpers::cleanString($request->input('fineType', 'Parking PCN'), 80),
            'authority' => PortalHelpers::cleanString($request->input('authority', 'Local Council'), 140),
            'reference' => PortalHelpers::cleanString($request->input('reference', ''), 80),
            'amount_at_risk' => $amount,
            'discounted_amount' => max(0, (float) ($request->input('discountedAmount') ?? round($amount / 2))),
            'due_date' => PortalHelpers::cleanString($request->input('dueDate'), 40) ?: now()->addDays(14)->toDateString(),
            'status' => 'open',
            'whatsapp_alert' => (bool) $request->input('whatsappAlert', true),
            'notes' => PortalHelpers::cleanString($request->input('notes', ''), 400),
        ]);

        return response()->json(['fine' => $fine->toApiArray()], 201);
    }

    public function updateFine(Request $request, string $id): JsonResponse
    {
        $fine = Fine::find($id);
        if (! $fine) {
            return response()->json(['error' => 'Fine not found.'], 404);
        }
        if ($request->has('status')) {
            $fine->status = PortalHelpers::cleanString($request->input('status'), 32);
        }
        if ($request->has('whatsappAlert')) {
            $fine->whatsapp_alert = (bool) $request->input('whatsappAlert');
        }
        $fine->save();

        return response()->json(['fine' => $fine->toApiArray()]);
    }

    public function destroyFine(string $id): JsonResponse
    {
        Fine::where('id', $id)->delete();

        return response()->json(['ok' => true]);
    }

    public function storeHouseWork(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 180);
        if ($title === '') {
            return response()->json(['error' => 'House work title is required.'], 400);
        }
        $work = HouseWork::create([
            'id' => PortalHelpers::makeId('hw'),
            'title' => $title,
            'category' => PortalHelpers::cleanString($request->input('category', 'Maintenance'), 80),
            'due_date' => PortalHelpers::cleanString($request->input('dueDate'), 40) ?: now()->addDays(10)->toDateString(),
            'frequency' => PortalHelpers::cleanString($request->input('frequency', 'One-off'), 40),
            'assigned_to' => PortalHelpers::cleanString($request->input('assignedTo', 'Household'), 120),
            'estimated_cost' => max(0, (float) ($request->input('estimatedCost') ?? 0)),
            'completed' => false,
        ]);

        return response()->json(['houseWork' => $work->toApiArray()], 201);
    }

    public function updateHouseWork(Request $request, string $id): JsonResponse
    {
        $work = HouseWork::find($id);
        if (! $work) {
            return response()->json(['error' => 'House work not found.'], 404);
        }
        $work->completed = $request->has('completed') ? (bool) $request->input('completed') : ! $work->completed;
        $work->save();

        return response()->json(['houseWork' => $work->toApiArray()]);
    }
}
