<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class AiContentService
{
    public function generateDraft(array $input): array
    {
        $contentType = in_array($input['contentType'] ?? 'guide', ['guide', 'deal', 'event', 'travel', 'discussion'], true)
            ? $input['contentType']
            : 'guide';
        $topic = PortalHelpers::cleanString($input['topic'] ?? 'UK Home Energy & Council Tax Savings', 160);
        $area = PortalHelpers::cleanString($input['area'] ?? 'Richmond, TW9', 100);
        $postcode = PortalHelpers::cleanString($input['postcode'] ?? 'TW9', 16);
        $audience = in_array($input['audience'] ?? 'both', ['homeowner', 'tenant', 'both', 'local_trader'], true)
            ? $input['audience']
            : 'both';
        $category = PortalHelpers::cleanString($input['category'] ?? 'Bills & Energy', 64);

        $apiKey = trim((string) env('GEMINI_API_KEY', ''));
        if ($apiKey !== '') {
            try {
                $resp = Http::timeout(15)->post(
                    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={$apiKey}",
                    [
                        'contents' => [[
                            'parts' => [[
                                'text' => "Return strictly valid JSON (no markdown fences) for a UK household portal item of type '{$contentType}' about '{$topic}' for {$area} ({$postcode}), audience '{$audience}', category '{$category}'. Include keys: title, slug, metaDescription, quickAnswer, keyFacts (array of 3 strings), sections (array of {heading, body}), faqs (array of {question, answer}).",
                            ]],
                        ]],
                    ]
                );
                if ($resp->successful()) {
                    $rawText = data_get($resp->json(), 'candidates.0.content.parts.0.text', '');
                    $rawText = preg_replace('/^```(?:json)?|```$/m', '', trim($rawText));
                    $parsed = json_decode($rawText, true);
                    if (is_array($parsed) && ! empty($parsed['title'])) {
                        return [
                            'engine' => 'Gemini Live + UK Domain Engine',
                            'contentType' => $contentType,
                            'draft' => array_merge($this->buildDomainDraft($contentType, $topic, $area, $postcode, $audience, $category), $parsed),
                        ];
                    }
                }
            } catch (\Throwable) {
                // Fall back gracefully to built-in UK domain engine
            }
        }

        return [
            'engine' => 'Built-In UK SEO/GEO Domain Engine',
            'contentType' => $contentType,
            'draft' => $this->buildDomainDraft($contentType, $topic, $area, $postcode, $audience, $category),
        ];
    }

    private function buildDomainDraft(
        string $contentType,
        string $topic,
        string $area,
        string $postcode,
        string $audience,
        string $category
    ): array {
        $year = now()->year;
        $slug = Str::slug("{$topic} {$postcode} {$year}");

        if ($contentType === 'deal') {
            return [
                'title' => "{$topic} — {$area} Member Offer",
                'slug' => $slug,
                'brand' => "{$area} Verified Partners",
                'category' => $category ?: 'Home Services',
                'discountBadge' => 'Save £75',
                'voucherCode' => strtoupper(Str::substr(preg_replace('/[^A-Za-z0-9]/', '', $topic), 0, 5) ?: 'HOME').'365',
                'memberTier' => 'free',
                'estimatedSaving' => 75,
                'expiresAt' => now()->addDays(45)->toDateString(),
                'summary' => "Exclusive UK neighbourhood offer on {$topic} for {$area} ({$postcode}) households.",
                'terms' => "Valid for {$postcode} residents quoting the Home365AI voucher code before booking.",
                'metaDescription' => "Claim up to £75 off {$topic} in {$area} ({$postcode}) with verified local Home365AI partners.",
            ];
        }

        if ($contentType === 'event') {
            return [
                'title' => "{$topic} — {$area} Community Session",
                'slug' => $slug,
                'date' => now()->addDays(12)->toDateString(),
                'time' => '10:30 AM – 12:30 PM',
                'location' => "{$area} Community Hall ({$postcode})",
                'scope' => 'Community',
                'host' => "Home365AI {$area} Local Host",
                'image' => '/images/community-fair.jpg',
                'description' => "Practical in-person UK household drop-in covering {$topic} with vetted local specialists and neighbours from {$postcode}.",
                'metaDescription' => "Join neighbours in {$area} ({$postcode}) for a practical {$topic} community session.",
            ];
        }

        if ($contentType === 'travel') {
            return [
                'title' => "{$topic} — Family Escape from {$area}",
                'slug' => $slug,
                'destination' => $topic,
                'region' => 'South East & Coastal UK',
                'duration' => '2 Nights / Weekend',
                'bestSeason' => 'Spring – Autumn',
                'estimatedBudget' => 240,
                'kidAges' => '4–14 yrs',
                'travelTime' => "2 hrs from {$postcode}",
                'image' => '/images/travel-cornwall.jpg',
                'moneySavingTip' => 'Use a Family & Friends Railcard (1/3 off adult fares, 60% off kids) and book mid-week National Trust passes.',
                'highlights' => ['Coastal & woodland family trails', 'Free museum entry for under-16s', 'Self-catering cottage savings'],
                'metaDescription' => "Budget-friendly UK family getaway guide for {$topic} departing {$area} ({$postcode}).",
            ];
        }

        if ($contentType === 'discussion') {
            return [
                'title' => "{$topic}: What worked best for {$area} ({$postcode}) households?",
                'slug' => $slug,
                'category' => $category ?: 'Local Advice',
                'author' => 'Home365AI Editorial Desk',
                'postcode' => $postcode,
                'body' => "Sharing a structured local thread for {$area} ({$postcode}) homeowners and tenants comparing real costs, trusted traders, and grant outcomes for {$topic}. Drop your supplier quotes or checklist tips below.",
                'metaDescription' => "Neighbourhood discussion and vetted quotes on {$topic} in {$area} ({$postcode}).",
            ];
        }

        return [
            'title' => "{$topic}: Complete {$year} UK Guide for {$area} ({$postcode})",
            'slug' => $slug,
            'category' => $category ?: 'Bills & Energy',
            'audience' => $audience,
            'region' => "{$area} ({$postcode})",
            'readTime' => '5 min read',
            'author' => 'Home365AI Editorial Desk',
            'metaDescription' => "Practical {$year} UK guide to {$topic} in {$area} ({$postcode}) with statutory rights, realistic savings figures, and local checklist steps.",
            'quickAnswer' => "Households in {$area} ({$postcode}) can typically save £280–£640/year on {$topic} by auditing contract renewal dates, checking UK statutory grants, and comparing Gas Safe / NICEIC vetted local specialists.",
            'keyFacts' => [
                "Tailored for {$postcode} UK {$audience} households under {$year} Ofgem & local council rules.",
                'Always check statutory 14-day cooling-off rights and ombudsman escalation windows.',
                'Combine annual contract reminders with Home365AI Digital Calendar alerts to avoid auto-renewal penalties.',
            ],
            'sections' => [
                [
                    'heading' => "1. What {$area} ({$postcode}) Households Should Check First",
                    'body' => "Start by reviewing your latest statement, contract end date, and eligibility for UK council or energy support schemes. Households who review terms 30 days ahead of renewal consistently secure lower standing charges and avoid out-of-contract standard tariffs.",
                ],
                [
                    'heading' => '2. Step-by-Step Practical Action Plan',
                    'body' => "Log key renewal dates in your Home365AI Digital Calendar, obtain two written quotes from verified {$postcode} tradespeople, and keep digital copies of receipts and warranties for statutory Consumer Rights Act protection.",
                ],
            ],
            'faqs' => [
                [
                    'question' => "How much can {$postcode} residents realistically save on {$topic}?",
                    'answer' => "Most UK households in {$area} save between £240 and £640 per year by combining tariff switching, council/grant eligibility checks, and preventative maintenance.",
                ],
                [
                    'question' => 'Does this apply to both homeowners and tenants?',
                    'answer' => 'Yes — UK consumer rights, energy tariff rules, broadband social tariffs, and council tax discounts apply to renters as well as homeowners.',
                ],
            ],
        ];
    }
}
