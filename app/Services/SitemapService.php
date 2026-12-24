<?php

namespace App\Services;

use App\Models\CommunityEvent;
use App\Models\ConsumerRight;
use App\Models\ContentGuide;
use App\Models\Deal;
use App\Models\Discussion;
use App\Models\GeoArea;
use App\Models\GovtBenefit;
use App\Models\LatestUpdate;
use App\Models\Listing;
use App\Models\ServiceProvider;
use App\Models\TravelIdea;

class SitemapService
{
    public function collectUrls(string $baseUrl): array
    {
        $base = rtrim($baseUrl, '/');
        $today = now()->toDateString();

        $entries = [
            ['loc' => "{$base}/", 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '1.0', 'section' => 'Home'],
        ];

        foreach (ContentGuide::all(['slug', 'updated_at_iso']) as $g) {
            $entries[] = ['loc' => "{$base}/guides/{$g->slug}", 'lastmod' => $g->updated_at_iso ?: $today, 'changefreq' => 'weekly', 'priority' => '0.9', 'section' => 'Guides'];
        }
        foreach (GeoArea::all(['slug', 'updated_at_iso']) as $a) {
            $entries[] = ['loc' => "{$base}/areas/{$a->slug}", 'lastmod' => $a->updated_at_iso ?: $today, 'changefreq' => 'weekly', 'priority' => '0.85', 'section' => 'Areas'];
        }
        foreach (Listing::all(['slug', 'posted_at']) as $l) {
            $entries[] = ['loc' => "{$base}/marketplace/{$l->slug}", 'lastmod' => $l->posted_at ?: $today, 'changefreq' => 'daily', 'priority' => '0.85', 'section' => 'Marketplace'];
        }
        foreach (ServiceProvider::all(['slug']) as $s) {
            $entries[] = ['loc' => "{$base}/traders/{$s->slug}", 'lastmod' => $today, 'changefreq' => 'weekly', 'priority' => '0.85', 'section' => 'Traders'];
        }
        foreach (Deal::all(['slug']) as $d) {
            $entries[] = ['loc' => "{$base}/deals/{$d->slug}", 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.8', 'section' => 'Deals'];
        }
        foreach (CommunityEvent::all(['slug', 'date']) as $e) {
            $entries[] = ['loc' => "{$base}/events/{$e->slug}", 'lastmod' => $e->date ?: $today, 'changefreq' => 'weekly', 'priority' => '0.75', 'section' => 'Events'];
        }
        foreach (TravelIdea::all(['slug']) as $t) {
            $entries[] = ['loc' => "{$base}/travel/{$t->slug}", 'lastmod' => $today, 'changefreq' => 'monthly', 'priority' => '0.75', 'section' => 'Travel'];
        }
        foreach (Discussion::all(['slug', 'created_at_iso']) as $d) {
            $entries[] = ['loc' => "{$base}/community/{$d->slug}", 'lastmod' => substr((string) ($d->created_at_iso ?: $today), 0, 10), 'changefreq' => 'daily', 'priority' => '0.7', 'section' => 'Community'];
        }
        foreach (GovtBenefit::all(['slug', 'updated_at_iso']) as $b) {
            $entries[] = ['loc' => "{$base}/benefits/{$b->slug}", 'lastmod' => $b->updated_at_iso ?: $today, 'changefreq' => 'weekly', 'priority' => '0.9', 'section' => 'GovtBenefits'];
        }
        foreach (LatestUpdate::all(['slug', 'effective_date']) as $u) {
            $entries[] = ['loc' => "{$base}/updates/{$u->slug}", 'lastmod' => $u->effective_date ?: $today, 'changefreq' => 'daily', 'priority' => '0.85', 'section' => 'LatestUpdates'];
        }
        foreach (ConsumerRight::all(['slug']) as $r) {
            $entries[] = ['loc' => "{$base}/rights/{$r->slug}", 'lastmod' => $today, 'changefreq' => 'monthly', 'priority' => '0.85', 'section' => 'ConsumerRights'];
        }

        return $entries;
    }

    public function getSummary(string $baseUrl): array
    {
        $entries = $this->collectUrls($baseUrl);
        $bySection = [];
        foreach ($entries as $e) {
            $sec = $e['section'];
            $bySection[$sec] = ($bySection[$sec] ?? 0) + 1;
        }

        return [
            'sitemapUrl' => rtrim($baseUrl, '/').'/sitemap.xml',
            'robotsUrl' => rtrim($baseUrl, '/').'/robots.txt',
            'totalUrls' => count($entries),
            'bySection' => $bySection,
            'lastGeneratedAt' => now()->toIso8601String(),
        ];
    }

    public function renderXml(string $baseUrl): string
    {
        $entries = $this->collectUrls($baseUrl);
        $lines = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ];
        foreach ($entries as $e) {
            $loc = htmlspecialchars($e['loc'], ENT_XML1 | ENT_QUOTES, 'UTF-8');
            $lastmod = htmlspecialchars($e['lastmod'], ENT_XML1 | ENT_QUOTES, 'UTF-8');
            $lines[] = "  <url><loc>{$loc}</loc><lastmod>{$lastmod}</lastmod><changefreq>{$e['changefreq']}</changefreq><priority>{$e['priority']}</priority></url>";
        }
        $lines[] = '</urlset>';

        return implode("\n", $lines);
    }
}
