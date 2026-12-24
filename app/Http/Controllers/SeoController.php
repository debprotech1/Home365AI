<?php

namespace App\Http\Controllers;

use App\Models\CommunityEvent;
use App\Models\ConsumerRight;
use App\Models\ContentGuide;
use App\Models\Deal;
use App\Models\Discussion;
use App\Models\GeoArea;
use App\Models\GovtBenefit;
use App\Models\LatestUpdate;
use App\Models\Listing;
use App\Models\PortalSetting;
use App\Models\ServiceProvider;
use App\Models\TravelIdea;
use App\Services\SitemapService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\View\View;

class SeoController extends Controller
{
    public function robots(Request $request): Response
    {
        $base = rtrim($request->getSchemeAndHttpHost(), '/');
        $body = "User-agent: *\nAllow: /\nDisallow: /api/admin/\nSitemap: {$base}/sitemap.xml\n";

        return response($body, 200, ['Content-Type' => 'text/plain; charset=UTF-8']);
    }

    public function sitemap(Request $request, SitemapService $sitemaps): Response
    {
        return response($sitemaps->renderXml($request->getSchemeAndHttpHost()), 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
            'Cache-Control' => 'public, max-age=300',
        ]);
    }

    public function spa(Request $request): View
    {
        $cfg = PortalSetting::getJson('frontend_config', []) ?: [];
        $siteName = $cfg['siteName'] ?? 'Home365AI';
        $tagline = $cfg['tagline'] ?? 'Home, Traders & Neighbours';
        $base = rtrim($request->getSchemeAndHttpHost(), '/');

        return $this->renderAppView([
            'title' => "{$siteName} — {$tagline}",
            'description' => $cfg['heroSubtitle'] ?? 'Manage household bills and tailored UK savings, claim government benefits and consumer rights, commission vetted local tradespeople, and stay connected with neighbours.',
            'canonical' => $base.$request->getRequestUri(),
            'ogImage' => "{$base}/images/hero-british-home.jpg",
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@type' => 'WebSite',
                'name' => $siteName,
                'url' => $base,
                'description' => $cfg['heroSubtitle'] ?? 'UK Household, Benefits & Local Directory',
            ],
            'ssrHeadline' => $cfg['heroHeadline'] ?? 'Private stewardship for home, family, and neighbourhood.',
            'ssrSummary' => $cfg['heroSubtitle'] ?? '',
        ]);
    }

    public function dedicated(Request $request, string $section, string $slug): View
    {
        $cfg = PortalSetting::getJson('frontend_config', []) ?: [];
        $siteName = $cfg['siteName'] ?? 'Home365AI';
        $base = rtrim($request->getSchemeAndHttpHost(), '/');
        $canonical = "{$base}/{$section}/{$slug}";

        $meta = match ($section) {
            'guides' => $this->resolveGuide($slug, $siteName, $canonical),
            'areas' => $this->resolveArea($slug, $siteName, $canonical),
            'marketplace' => $this->resolveListing($slug, $siteName, $canonical, $base),
            'traders' => $this->resolveTrader($slug, $siteName, $canonical, $base),
            'deals' => $this->resolveDeal($slug, $siteName, $canonical),
            'events' => $this->resolveEvent($slug, $siteName, $canonical),
            'travel' => $this->resolveTravel($slug, $siteName, $canonical),
            'community' => $this->resolveDiscussion($slug, $siteName, $canonical),
            'benefits' => $this->resolveBenefit($slug, $siteName, $canonical),
            'updates' => $this->resolveUpdate($slug, $siteName, $canonical),
            'rights' => $this->resolveRight($slug, $siteName, $canonical),
            default => null,
        };

        if (! $meta) {
            return $this->spa($request);
        }

        return $this->renderAppView($meta + [
            'canonical' => $canonical,
            'ogImage' => $meta['ogImage'] ?? "{$base}/images/hero-british-home.jpg",
        ]);
    }

    private function renderAppView(array $seo): View
    {
        $manifestPath = public_path('build/manifest.json');
        $cssFiles = [];
        $jsFile = null;

        if (file_exists($manifestPath)) {
            $manifest = json_decode((string) file_get_contents($manifestPath), true) ?: [];
            $entry = $manifest['index.html'] ?? $manifest['src/main.tsx'] ?? null;
            if ($entry) {
                $jsFile = '/build/'.$entry['file'];
                foreach ($entry['css'] ?? [] as $c) {
                    $cssFiles[] = '/build/'.$c;
                }
            }
        }

        return view('app', [
            'seo' => $seo,
            'jsFile' => $jsFile,
            'cssFiles' => $cssFiles,
        ]);
    }

    private function resolveGuide(string $slug, string $siteName, string $canonical): ?array
    {
        $g = ContentGuide::where('slug', $slug)->first();
        if (! $g) {
            return null;
        }
        $schema = [
            '@context' => 'https://schema.org',
            '@type' => 'Article',
            'headline' => $g->title,
            'description' => $g->meta_description ?: $g->quick_answer,
            'author' => ['@type' => 'Organization', 'name' => $g->author ?: $siteName],
            'dateModified' => $g->updated_at_iso ?: now()->toDateString(),
            'mainEntityOfPage' => $canonical,
        ];

        return [
            'title' => "{$g->title} | {$siteName}",
            'description' => $g->meta_description ?: $g->quick_answer,
            'jsonLd' => $schema,
            'ssrHeadline' => $g->title,
            'ssrSummary' => $g->quick_answer,
        ];
    }

    private function resolveArea(string $slug, string $siteName, string $canonical): ?array
    {
        $a = GeoArea::where('slug', $slug)->first();
        if (! $a) {
            return null;
        }

        return [
            'title' => "{$a->headline} | {$siteName}",
            'description' => $a->summary,
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@type' => 'Place',
                'name' => "{$a->town} ({$a->postcode})",
                'description' => $a->summary,
                'geo' => ['@type' => 'GeoCoordinates', 'latitude' => $a->lat, 'longitude' => $a->lng],
                'url' => $canonical,
            ],
            'ssrHeadline' => $a->headline,
            'ssrSummary' => $a->summary,
        ];
    }

    private function resolveListing(string $slug, string $siteName, string $canonical, string $base): ?array
    {
        $l = Listing::where('slug', $slug)->first();
        if (! $l) {
            return null;
        }

        return [
            'title' => "{$l->title} (£".number_format($l->price, 0).") | {$siteName}",
            'description' => $l->description,
            'ogImage' => str_starts_with($l->image, 'http') ? $l->image : $base.$l->image,
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@type' => 'Product',
                'name' => $l->title,
                'description' => $l->description,
                'offers' => ['@type' => 'Offer', 'priceCurrency' => 'GBP', 'price' => $l->price, 'url' => $canonical],
            ],
            'ssrHeadline' => $l->title,
            'ssrSummary' => $l->description,
        ];
    }

    private function resolveTrader(string $slug, string $siteName, string $canonical, string $base): ?array
    {
        $s = ServiceProvider::where('slug', $slug)->first();
        if (! $s) {
            return null;
        }

        return [
            'title' => "{$s->business_name} ({$s->category}) | {$siteName}",
            'description' => $s->summary,
            'ogImage' => $s->image ? $base.$s->image : "{$base}/images/service-plumber.jpg",
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@type' => 'LocalBusiness',
                'name' => $s->business_name,
                'description' => $s->summary,
                'areaServed' => $s->coverage,
                'url' => $canonical,
                'aggregateRating' => ['@type' => 'AggregateRating', 'ratingValue' => $s->rating, 'reviewCount' => max(1, $s->review_count)],
            ],
            'ssrHeadline' => $s->business_name,
            'ssrSummary' => $s->summary,
        ];
    }

    private function resolveDeal(string $slug, string $siteName, string $canonical): ?array
    {
        $d = Deal::where('slug', $slug)->first();
        if (! $d) {
            return null;
        }

        return [
            'title' => "{$d->title} ({$d->discount_badge}) | {$siteName}",
            'description' => $d->summary,
            'jsonLd' => ['@context' => 'https://schema.org', '@type' => 'Offer', 'name' => $d->title, 'description' => $d->summary, 'url' => $canonical],
            'ssrHeadline' => $d->title,
            'ssrSummary' => $d->summary,
        ];
    }

    private function resolveEvent(string $slug, string $siteName, string $canonical): ?array
    {
        $e = CommunityEvent::where('slug', $slug)->first();
        if (! $e) {
            return null;
        }

        return [
            'title' => "{$e->title} | {$siteName}",
            'description' => $e->description,
            'jsonLd' => ['@context' => 'https://schema.org', '@type' => 'Event', 'name' => $e->title, 'startDate' => $e->date, 'location' => ['@type' => 'Place', 'name' => $e->location], 'url' => $canonical],
            'ssrHeadline' => $e->title,
            'ssrSummary' => $e->description,
        ];
    }

    private function resolveTravel(string $slug, string $siteName, string $canonical): ?array
    {
        $t = TravelIdea::where('slug', $slug)->first();
        if (! $t) {
            return null;
        }

        return [
            'title' => "{$t->title} | {$siteName}",
            'description' => $t->money_saving_tip,
            'jsonLd' => ['@context' => 'https://schema.org', '@type' => 'TouristTrip', 'name' => $t->title, 'description' => $t->money_saving_tip, 'url' => $canonical],
            'ssrHeadline' => $t->title,
            'ssrSummary' => $t->money_saving_tip,
        ];
    }

    private function resolveDiscussion(string $slug, string $siteName, string $canonical): ?array
    {
        $d = Discussion::where('slug', $slug)->first();
        if (! $d) {
            return null;
        }

        return [
            'title' => "{$d->title} | {$siteName}",
            'description' => $d->body,
            'jsonLd' => ['@context' => 'https://schema.org', '@type' => 'DiscussionForumPosting', 'headline' => $d->title, 'text' => $d->body, 'url' => $canonical],
            'ssrHeadline' => $d->title,
            'ssrSummary' => $d->body,
        ];
    }

    private function resolveBenefit(string $slug, string $siteName, string $canonical): ?array
    {
        $b = GovtBenefit::where('slug', $slug)->first();
        if (! $b) {
            return null;
        }

        return [
            'title' => "{$b->title} — UK Govt. Support | {$siteName}",
            'description' => $b->eligibility_summary,
            'jsonLd' => [
                '@context' => 'https://schema.org',
                '@type' => 'GovernmentService',
                'name' => $b->title,
                'serviceOperator' => ['@type' => 'GovernmentOrganization', 'name' => $b->department],
                'description' => $b->eligibility_summary,
                'url' => $canonical,
            ],
            'ssrHeadline' => $b->title,
            'ssrSummary' => $b->eligibility_summary,
        ];
    }

    private function resolveUpdate(string $slug, string $siteName, string $canonical): ?array
    {
        $u = LatestUpdate::where('slug', $slug)->first();
        if (! $u) {
            return null;
        }

        return [
            'title' => "{$u->title} | {$siteName}",
            'description' => $u->summary,
            'jsonLd' => ['@context' => 'https://schema.org', '@type' => 'NewsArticle', 'headline' => $u->title, 'datePublished' => $u->effective_date, 'description' => $u->summary, 'mainEntityOfPage' => $canonical],
            'ssrHeadline' => $u->title,
            'ssrSummary' => $u->summary,
        ];
    }

    private function resolveRight(string $slug, string $siteName, string $canonical): ?array
    {
        $r = ConsumerRight::where('slug', $slug)->first();
        if (! $r) {
            return null;
        }

        return [
            'title' => "{$r->title} ({$r->law_reference}) | {$siteName}",
            'description' => $r->summary,
            'jsonLd' => ['@context' => 'https://schema.org', '@type' => 'Article', 'headline' => $r->title, 'description' => $r->summary, 'mainEntityOfPage' => $canonical],
            'ssrHeadline' => $r->title,
            'ssrSummary' => $r->summary,
        ];
    }
}
