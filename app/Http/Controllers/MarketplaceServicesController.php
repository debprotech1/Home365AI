<?php

namespace App\Http\Controllers;

use App\Models\Listing;
use App\Models\PortalSetting;
use App\Models\ServiceBooking;
use App\Models\ServiceProvider;
use App\Models\WhatsappMessage;
use App\Services\PortalHelpers;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MarketplaceServicesController extends Controller
{
    public function storeListing(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 200);
        if ($title === '') {
            return response()->json(['error' => 'Listing title is required.'], 400);
        }
        $type = $request->input('type') === 'house' ? 'house' : 'car';
        $image = PortalHelpers::cleanString($request->input('image'), 255)
            ?: ($type === 'house' ? '/images/house-modern.jpg' : '/images/car-ev-suv.jpg');
        $slug = PortalHelpers::uniqueSlug(Listing::class, $title);
        $profile = PortalSetting::getJson('profile', []) ?: [];

        $gallery = $request->input('gallery');
        if (! is_array($gallery) || $gallery === []) {
            $gallery = [
                ['url' => $image, 'caption' => 'Primary Photo'],
                ['url' => $type === 'house' ? '/images/house-kitchen.jpg' : '/images/car-interior.jpg', 'caption' => 'Interior Detail'],
            ];
        }

        $specs = $request->input('specs');
        if (! is_array($specs)) {
            $specs = array_values(array_filter(array_map('trim', explode(',', (string) $specs))));
        }

        $listing = Listing::create([
            'id' => PortalHelpers::makeId('lst'),
            'slug' => $slug,
            'type' => $type,
            'transaction' => PortalHelpers::cleanString($request->input('transaction', 'For Sale'), 32),
            'title' => $title,
            'price' => max(0, (float) ($request->input('price') ?? 0)),
            'location' => PortalHelpers::cleanString($request->input('location'), 140) ?: ($profile['town'] ?? 'Richmond, TW9'),
            'seller_name' => PortalHelpers::cleanString($request->input('sellerName'), 120) ?: ($profile['memberName'] ?? 'Local Seller'),
            'seller_whatsapp' => PortalHelpers::cleanString($request->input('sellerWhatsapp'), 40) ?: ($profile['whatsappNumber'] ?? '+447700900123'),
            'image' => $image,
            'posted_at' => now()->toDateString(),
            'saved' => false,
            'verified' => false,
            'featured' => false,
            'description' => PortalHelpers::cleanString($request->input('description', ''), 800),
            'specs' => $specs,
            'inquiries' => 0,
            'gallery' => $gallery,
        ]);

        return response()->json(['listing' => $listing->toApiArray(), 'url' => "/marketplace/{$slug}"], 201);
    }

    public function toggleSaveListing(string $id): JsonResponse
    {
        $listing = Listing::find($id);
        if (! $listing) {
            return response()->json(['error' => 'Listing not found.'], 404);
        }
        $listing->saved = ! $listing->saved;
        $listing->save();

        return response()->json(['listing' => $listing->toApiArray()]);
    }

    public function inquireListing(Request $request, string $id): JsonResponse
    {
        $listing = Listing::find($id);
        if (! $listing) {
            return response()->json(['error' => 'Listing not found.'], 404);
        }
        $listing->inquiries = $listing->inquiries + 1;
        $listing->save();

        $msg = PortalHelpers::cleanString($request->input('message'), 500)
            ?: "Hi {$listing->seller_name}, I saw your {$listing->title} on Home365AI. Is it still available for a viewing?";
        $waLink = PortalHelpers::buildWaLink($listing->seller_whatsapp, $msg);

        WhatsappMessage::create([
            'id' => PortalHelpers::makeId('wa'),
            'contact_name' => $listing->seller_name,
            'phone' => $listing->seller_whatsapp,
            'category' => 'Marketplace',
            'body' => $msg,
            'direction' => 'outbound',
            'status' => 'sent',
            'channel' => 'WhatsApp Click-to-Chat',
            'sent_at' => now()->toIso8601String(),
            'wa_link' => $waLink,
        ]);

        return response()->json([
            'listing' => $listing->toApiArray(),
            'waLink' => $waLink,
        ], 201);
    }

    public function destroyListing(string $id): JsonResponse
    {
        Listing::where('id', $id)->delete();

        return response()->json(['ok' => true]);
    }

    public function storeService(Request $request): JsonResponse
    {
        $businessName = PortalHelpers::cleanString($request->input('businessName'), 180);
        if ($businessName === '') {
            return response()->json(['error' => 'Business name is required.'], 400);
        }
        $slug = PortalHelpers::uniqueSlug(ServiceProvider::class, $businessName);
        $profile = PortalSetting::getJson('profile', []) ?: [];

        $service = ServiceProvider::create([
            'id' => PortalHelpers::makeId('srv'),
            'slug' => $slug,
            'business_name' => $businessName,
            'provider_name' => PortalHelpers::cleanString($request->input('providerName'), 120) ?: ($profile['memberName'] ?? 'Local Specialist'),
            'category' => PortalHelpers::cleanString($request->input('category', 'Plumbing & Heating'), 80),
            'rating' => 5.0,
            'review_count' => 0,
            'starting_price' => max(0, (float) ($request->input('startingPrice') ?? 65)),
            'price_unit' => PortalHelpers::cleanString($request->input('priceUnit', 'call-out'), 64),
            'response_time' => PortalHelpers::cleanString($request->input('responseTime', 'Within 2 hours'), 80),
            'coverage' => PortalHelpers::cleanString($request->input('coverage'), 140) ?: ($profile['postcode'] ?? 'TW9 & surrounding'),
            'accreditation' => PortalHelpers::cleanString($request->input('accreditation', 'Fully Insured Local Pro'), 140),
            'whatsapp' => PortalHelpers::cleanString($request->input('whatsapp'), 40) ?: ($profile['whatsappNumber'] ?? '+447700900310'),
            'image' => PortalHelpers::cleanString($request->input('image'), 255) ?: '/images/service-plumber.jpg',
            'summary' => PortalHelpers::cleanString($request->input('summary', ''), 500),
            'reviews' => [],
            'warranty_partner' => (bool) $request->input('warrantyPartner', false),
            'accepting_jobs' => true,
            'featured' => false,
        ]);

        return response()->json(['service' => $service->toApiArray(), 'url' => "/traders/{$slug}"], 201);
    }

    public function updateService(Request $request, string $id): JsonResponse
    {
        $service = ServiceProvider::find($id);
        if (! $service) {
            return response()->json(['error' => 'Service provider not found.'], 404);
        }
        if ($request->has('acceptingJobs')) {
            $service->accepting_jobs = (bool) $request->input('acceptingJobs');
        }
        if ($request->has('warrantyPartner')) {
            $service->warranty_partner = (bool) $request->input('warrantyPartner');
        }
        if ($request->has('startingPrice')) {
            $service->starting_price = max(0, (float) $request->input('startingPrice'));
        }
        $service->save();

        return response()->json(['service' => $service->toApiArray()]);
    }

    public function storeBooking(Request $request): JsonResponse
    {
        $service = ServiceProvider::find((string) $request->input('serviceId'));
        if (! $service) {
            return response()->json(['error' => 'Service provider not found.'], 404);
        }
        $profile = PortalSetting::getJson('profile', []) ?: [];
        $customerName = PortalHelpers::cleanString($request->input('customerName'), 120) ?: ($profile['memberName'] ?? 'Priya Patel');
        $date = PortalHelpers::cleanString($request->input('preferredDate'), 40) ?: now()->addDays(3)->toDateString();
        $slot = PortalHelpers::cleanString($request->input('timeSlot', '09:00 – 11:00'), 64);
        $notes = PortalHelpers::cleanString($request->input('notes', ''), 500);

        $booking = ServiceBooking::create([
            'id' => PortalHelpers::makeId('bk'),
            'service_id' => $service->id,
            'business_name' => $service->business_name,
            'customer_name' => $customerName,
            'preferred_date' => $date,
            'time_slot' => $slot,
            'notes' => $notes,
            'status' => 'Requested',
            'deposit_paid' => false,
            'created_at_iso' => now()->toIso8601String(),
        ]);

        $msg = "Hi {$service->provider_name}, {$customerName} requested a booking via Home365AI for {$date} ({$slot}). Notes: ".($notes ?: 'Standard call-out');
        $waLink = PortalHelpers::buildWaLink($service->whatsapp, $msg);

        WhatsappMessage::create([
            'id' => PortalHelpers::makeId('wa'),
            'contact_name' => $service->business_name,
            'phone' => $service->whatsapp,
            'category' => 'Home Services',
            'body' => $msg,
            'direction' => 'outbound',
            'status' => 'sent',
            'channel' => 'WhatsApp Click-to-Chat',
            'sent_at' => now()->toIso8601String(),
            'wa_link' => $waLink,
        ]);

        return response()->json(['booking' => $booking->toApiArray(), 'waLink' => $waLink], 201);
    }

    public function updateBooking(Request $request, string $id): JsonResponse
    {
        $booking = ServiceBooking::find($id);
        if (! $booking) {
            return response()->json(['error' => 'Booking not found.'], 404);
        }
        if ($request->filled('status')) {
            $booking->status = PortalHelpers::cleanString($request->input('status'), 32);
        }
        $booking->save();

        return response()->json(['booking' => $booking->toApiArray()]);
    }

    public function storeReview(Request $request, string $id): JsonResponse
    {
        $service = ServiceProvider::find($id);
        if (! $service) {
            return response()->json(['error' => 'Service provider not found.'], 404);
        }
        $rating = max(1, min(5, (int) ($request->input('rating') ?? 5)));
        $comment = PortalHelpers::cleanString($request->input('comment', ''), 400);
        $profile = PortalSetting::getJson('profile', []) ?: [];
        $author = PortalHelpers::cleanString($request->input('author'), 100) ?: ($profile['memberName'] ?? 'Local Homeowner');

        $reviews = $service->reviews ?? [];
        array_unshift($reviews, [
            'id' => PortalHelpers::makeId('rev'),
            'author' => $author,
            'rating' => $rating,
            'date' => now()->toDateString(),
            'comment' => $comment ?: 'Prompt, reliable, and fairly priced.',
        ]);

        $newCount = $service->review_count + 1;
        $newRating = round((($service->rating * $service->review_count) + $rating) / max(1, $newCount), 2);
        $service->update([
            'reviews' => $reviews,
            'review_count' => $newCount,
            'rating' => $newRating,
        ]);

        return response()->json(['service' => $service->toApiArray()], 201);
    }
}
