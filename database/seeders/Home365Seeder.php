<?php

namespace Database\Seeders;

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
use App\Models\User;
use App\Models\Warranty;
use App\Models\WhatsappContact;
use App\Models\WhatsappMessage;
use App\Models\WhatsappTemplate;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class Home365Seeder extends Seeder
{
    public function run(): void
    {
        $path = database_path('seeders/data/seed_snapshot.json');
        $raw = file_get_contents($path);
        $data = json_decode($raw ?: '{}', true) ?: [];

        // 1. Seed Demo & Production-Ready Accounts (Idempotent)
        $demoUsers = [
            [
                'public_id' => 'usr-demo-1',
                'name' => 'Priya Patel',
                'email' => 'priya@home365.uk',
                'password' => Hash::make('home365demo'),
                'household_name' => 'The Patel-Morgan Household',
                'user_type' => 'member',
                'residency_type' => 'homeowner',
                'postcode' => 'TW9 2AQ',
                'town' => 'Richmond, Surrey',
                'whatsapp_number' => '+447700900123',
                'membership_tier' => 'free',
                'billing_cycle' => 'monthly',
                'suspended' => false,
            ],
            [
                'public_id' => 'usr-trader-1',
                'name' => 'Callum Reid',
                'email' => 'callum@thamesideheating.uk',
                'password' => Hash::make('traderdemo'),
                'household_name' => 'Thameside Heating & Boilers',
                'user_type' => 'local_trader',
                'residency_type' => 'homeowner',
                'postcode' => 'TW9 1DN',
                'town' => 'Richmond, Surrey',
                'whatsapp_number' => '+447700900310',
                'membership_tier' => 'plus',
                'billing_cycle' => 'annual',
                'suspended' => false,
            ],
            [
                'public_id' => 'usr-admin-1',
                'name' => 'Deb Admin',
                'email' => 'admin@home365.uk',
                'password' => Hash::make('admin365demo'),
                'household_name' => 'Home365AI Administration',
                'user_type' => 'admin',
                'residency_type' => 'homeowner',
                'postcode' => 'TW9 2AQ',
                'town' => 'Richmond, Surrey',
                'whatsapp_number' => '+447700900999',
                'membership_tier' => 'family_pro',
                'billing_cycle' => 'annual',
                'suspended' => false,
            ],
        ];

        foreach ($demoUsers as $u) {
            User::updateOrCreate(['email' => $u['email']], $u);
        }

        // 2. Seed Portal Settings (Profile, Frontend CMS Config, Emergency Numbers, Child Rewards)
        if (! empty($data['profile'])) {
            PortalSetting::setJson('profile', $data['profile']);
        }
        if (! empty($data['frontendConfig'])) {
            PortalSetting::setJson('frontend_config', $data['frontendConfig']);
        }
        if (! empty($data['emergencyNumbers'])) {
            PortalSetting::setJson('emergency_numbers', $data['emergencyNumbers']);
        }
        if (! empty($data['childRewards'])) {
            PortalSetting::setJson('child_rewards', $data['childRewards']);
        }

        // 3. Seed All Domain Tables Idempotently
        $this->seedCollection(Bill::class, $data['bills'] ?? []);
        $this->seedCollection(SavingsGoal::class, $data['savingsGoals'] ?? []);
        $this->seedCollection(SavingsTip::class, $data['savingsTips'] ?? []);
        $this->seedCollection(SavingArea::class, $data['savingAreas'] ?? []);
        $this->seedCollection(GovtBenefit::class, $data['govtBenefits'] ?? [], ['updatedAt' => 'updated_at_iso']);
        $this->seedCollection(JobLossChecklistItem::class, $data['jobLossChecklist'] ?? []);
        $this->seedCollection(LatestUpdate::class, $data['latestUpdates'] ?? []);
        $this->seedCollection(ConsumerRight::class, $data['consumerRights'] ?? []);
        $this->seedCollection(Deal::class, $data['deals'] ?? [], [], true);
        $this->seedCollection(MembershipPlan::class, $data['membershipPlans'] ?? []);
        $this->seedCollection(Payment::class, $data['payments'] ?? [], ['createdAt' => 'created_at_iso']);
        $this->seedCollection(HouseWork::class, $data['houseWorks'] ?? []);
        $this->seedCollection(Warranty::class, $data['warranties'] ?? []);
        $this->seedCollection(SecurityAlert::class, $data['securityAlerts'] ?? []);
        $this->seedCollection(Fine::class, $data['fines'] ?? []);
        $this->seedCollection(Listing::class, $data['listings'] ?? [], [], true);
        $this->seedCollection(ServiceProvider::class, $data['services'] ?? [], [], true, 'businessName');
        $this->seedCollection(ServiceBooking::class, $data['bookings'] ?? [], ['createdAt' => 'created_at_iso']);
        $this->seedCollection(ChildProfile::class, $data['children'] ?? []);
        $this->seedCollection(HouseholdTask::class, $data['tasks'] ?? []);
        $this->seedCollection(CommunityEvent::class, $data['events'] ?? [], [], true);
        $this->seedCollection(TravelIdea::class, $data['travelIdeas'] ?? [], [], true);
        $this->seedCollection(Neighbour::class, $data['neighbours'] ?? []);
        $this->seedCollection(FriendInvite::class, $data['friendInvites'] ?? []);
        $this->seedCollection(WhatsappContact::class, $data['whatsappContacts'] ?? []);
        $this->seedCollection(WhatsappTemplate::class, $data['whatsappTemplates'] ?? []);
        $this->seedCollection(WhatsappMessage::class, $data['whatsappMessages'] ?? []);
        $this->seedCollection(Discussion::class, $data['discussions'] ?? [], ['createdAt' => 'created_at_iso'], true);
        $this->seedCollection(ContentGuide::class, $data['contentGuides'] ?? [], ['updatedAt' => 'updated_at_iso'], true);
        $this->seedCollection(GeoArea::class, $data['geoAreas'] ?? [], ['updatedAt' => 'updated_at_iso'], true, 'town');
        $this->seedCollection(AgentRule::class, $data['agentRules'] ?? []);
        $this->seedCollection(AgentRun::class, $data['agentRuns'] ?? [], ['createdAt' => 'created_at_iso']);
        $this->seedCollection(AdminAuditLog::class, $data['adminAuditLog'] ?? [], ['createdAt' => 'created_at_iso']);
    }

    /**
     * @param  class-string<\App\Models\BaseDomainModel>  $modelClass
     */
    private function seedCollection(
        string $modelClass,
        array $items,
        array $renameMap = [],
        bool $ensureSlug = false,
        string $slugSourceKey = 'title'
    ): void {
        $usedSlugs = [];
        foreach ($items as $item) {
            if (! is_array($item) || empty($item['id'])) {
                continue;
            }
            $row = [];
            foreach ($item as $k => $v) {
                $col = $renameMap[$k] ?? Str::snake($k);
                $row[$col] = $v;
            }
            if ($ensureSlug) {
                $baseSlug = ! empty($row['slug'])
                    ? Str::slug((string) $row['slug'])
                    : Str::slug((string) ($item[$slugSourceKey] ?? $item['title'] ?? $item['id']));
                $slug = $baseSlug ?: strtolower((string) $item['id']);
                $candidate = $slug;
                $n = 2;
                while (in_array($candidate, $usedSlugs, true)) {
                    $candidate = "{$slug}-{$n}";
                    $n++;
                }
                $usedSlugs[] = $candidate;
                $row['slug'] = $candidate;
            }
            $modelClass::updateOrCreate(['id' => $row['id']], $row);
        }
    }
}
