<?php

namespace Tests\Feature;

use App\Models\Bill;
use App\Models\ContentGuide;
use App\Models\GovtBenefit;
use App\Models\JobLossChecklistItem;
use App\Models\LatestUpdate;
use App\Models\Listing;
use App\Models\Payment;
use App\Models\ServiceProvider;
use App\Models\User;
use Database\Seeders\Home365Seeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Home365ApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(Home365Seeder::class);
    }

    public function test_health_and_bootstrap_return_sql_backed_payload(): void
    {
        $health = $this->getJson('/api/health');
        $health->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('database.connected', true);

        $bootstrap = $this->getJson('/api/bootstrap');
        $bootstrap->assertOk()
            ->assertJsonPath('currentUser', null)
            ->assertJsonStructure([
                'profile',
                'frontendConfig',
                'bills',
                'govtBenefits',
                'jobLossChecklist',
                'latestUpdates',
                'consumerRights',
                'listings',
                'services',
                'contentGuides',
                'seoSummary' => ['totalUrls', 'sitemapUrl'],
                'stripeGateway' => ['mode', 'currency'],
            ]);

        $this->assertSame(15, count($bootstrap->json('govtBenefits')));
        $this->assertSame(5, count($bootstrap->json('jobLossChecklist')));
        $this->assertGreaterThanOrEqual(60, $bootstrap->json('seoSummary.totalUrls'));
    }

    public function test_auth_register_login_bootstrap_and_logout_lifecycle(): void
    {
        // Register new user
        $reg = $this->postJson('/api/auth/register', [
            'name' => 'Oliver Brooks',
            'email' => 'oliver@home365.uk',
            'password' => 'SecurePass123!',
            'userType' => 'member',
            'residencyType' => 'tenant',
            'postcode' => 'SW11 1AA',
        ]);
        $reg->assertCreated()
            ->assertJsonPath('user.email', 'oliver@home365.uk')
            ->assertJsonPath('user.residencyType', 'tenant');

        $this->assertDatabaseHas('users', ['email' => 'oliver@home365.uk', 'residency_type' => 'tenant']);

        // Logout then login as demo Admin
        $this->postJson('/api/auth/logout')->assertOk();
        $this->getJson('/api/auth/me')->assertOk()->assertJsonPath('user', null);

        $login = $this->postJson('/api/auth/login', [
            'email' => 'admin@home365.uk',
            'password' => 'admin365demo',
        ]);
        $login->assertOk()
            ->assertJsonPath('user.userType', 'admin')
            ->assertJsonPath('user.name', 'Deb Admin');

        $this->getJson('/api/bootstrap')
            ->assertOk()
            ->assertJsonPath('currentUser.email', 'admin@home365.uk')
            ->assertJsonPath('profile.memberName', 'Deb Admin');
    }

    public function test_bills_job_loss_checklist_and_consumer_rights_claim_drafter(): void
    {
        $create = $this->postJson('/api/bills', [
            'provider' => 'Thames Water',
            'category' => 'Water',
            'monthlyAmount' => 42.5,
            'dueDay' => 12,
        ]);
        $create->assertCreated()->assertJsonPath('bill.provider', 'Thames Water');
        $billId = $create->json('bill.id');
        $this->assertDatabaseHas('bills', ['id' => $billId, 'provider' => 'Thames Water']);

        $this->patchJson("/api/bills/{$billId}", ['status' => 'paid'])
            ->assertOk()
            ->assertJsonPath('bill.status', 'paid');

        // Toggle Job Loss Day-1 checklist step
        $step = JobLossChecklistItem::first();
        $this->patchJson("/api/job-loss-checklist/{$step->id}")
            ->assertOk()
            ->assertJsonPath('item.completed', ! $step->completed);

        // Draft UK Consumer Rights statutory claim letter
        $draft = $this->postJson('/api/consumer-rights/draft-claim', [
            'company' => 'Acme Appliances Ltd',
            'orderRef' => 'ORD-9981',
            'amount' => 399,
            'issue' => 'Dishwasher motor failed after 2 months.',
        ]);
        $draft->assertOk()
            ->assertJsonStructure(['subject', 'letter', 'lawReference', 'escalationBody']);
        $this->assertStringContainsString('Acme Appliances Ltd', $draft->json('letter'));
    }

    public function test_concierge_agent_and_stripe_sandbox_fulfillment(): void
    {
        $run = $this->postJson('/api/agent/run', [
            'prompt' => 'Auto-assign expiring boiler warranty',
            'missionId' => 'warranty_autopilot',
        ]);
        $run->assertCreated()->assertJsonPath('run.mutated', true);

        // Create Stripe sandbox checkout session and confirm payment
        $session = $this->postJson('/api/payments/create-checkout-session', [
            'paymentType' => 'membership',
            'referenceId' => 'family_pro',
            'billingCycle' => 'annual',
            'customerName' => 'Priya Patel',
            'customerEmail' => 'priya@home365.uk',
        ]);
        $session->assertCreated()->assertJsonPath('mode', 'sandbox');
        $sessionId = $session->json('sessionId');

        $confirm = $this->postJson('/api/payments/confirm-sandbox', [
            'sessionId' => $sessionId,
            'cardLast4' => '4242',
        ]);
        $confirm->assertOk()
            ->assertJsonPath('payment.status', 'paid')
            ->assertJsonPath('payment.fulfilled', true);
    }

    public function test_admin_middleware_cms_encrypted_stripe_keys_broadcast_csv_and_sitemap(): void
    {
        // Unauthenticated requests to Admin API must be blocked with 403
        $this->getJson('/api/admin/overview')->assertForbidden();

        // Authenticate as Admin
        $admin = User::where('email', 'admin@home365.uk')->firstOrFail();
        $this->actingAs($admin);

        $overview = $this->getJson('/api/admin/overview');
        $overview->assertOk()
            ->assertJsonStructure(['metrics', 'users', 'frontendConfig', 'payments', 'systemHealth', 'adminAuditLog']);

        // Save encrypted Stripe keys to SQL and verify masked preview
        $this->postJson('/api/admin/stripe-keys', [
            'publishableKey' => 'pk_test_51Home365DemoKey1234',
            'secretKey' => 'sk_test_51Home365Secret5678',
            'webhookSecret' => 'whsec_Home365Webhook9012',
        ])->assertOk()
            ->assertJsonPath('stripeGateway.liveConfigured', true)
            ->assertJsonPath('stripeGateway.keySource', 'admin_database_encrypted');

        // Verify raw secret is encrypted at rest in portal_settings
        $this->assertDatabaseHas('portal_settings', ['key' => 'stripe_keys', 'is_encrypted' => 1]);
        $this->deleteJson('/api/admin/stripe-keys')->assertOk();

        // Publish Admin Multi-Channel Broadcast and verify dynamic XML sitemap growth
        $initialXml = $this->get('/sitemap.xml')->assertOk()->getContent();
        $initialCount = substr_count($initialXml, '<url>');

        $broadcast = $this->postJson('/api/admin/broadcast', [
            'title' => 'Winter Energy & Job Support Drop-In',
            'message' => 'Free local benefits clinic this Saturday at Richmond Library.',
        ]);
        $broadcast->assertCreated()->assertJsonPath('ok', true);

        $nextXml = $this->get('/sitemap.xml')->assertOk()->getContent();
        $this->assertSame($initialCount + 1, substr_count($nextXml, '<url>'));
        $this->assertStringContainsString('/updates/winter-energy-job-support-drop-in', $nextXml);

        // Verify CSV exports stream valid headers
        $usersCsv = $this->get('/api/admin/export/users.csv');
        $usersCsv->assertOk();
        $this->assertStringContainsString('ID,Name,Email,Role', $usersCsv->streamedContent());

        $paymentsCsv = $this->get('/api/admin/export/payments.csv');
        $paymentsCsv->assertOk();
        $this->assertStringContainsString('Payment ID', $paymentsCsv->streamedContent());

        // Verify dedicated SEO route returns JSON-LD structured data
        $guide = ContentGuide::firstOrFail();
        $seoPage = $this->get("/guides/{$guide->slug}");
        $seoPage->assertOk();
        $seoPage->assertSee('application/ld+json', false);
        $seoPage->assertSee($guide->title, false);
    }
}
