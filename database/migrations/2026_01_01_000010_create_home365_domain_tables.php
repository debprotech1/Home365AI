<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('portal_settings', function (Blueprint $table) {
            $table->string('key', 100)->primary();
            $table->longText('value')->nullable();
            $table->boolean('is_encrypted')->default(false);
            $table->timestamps();
        });

        Schema::create('bills', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('provider', 120);
            $table->string('category', 64)->index();
            $table->decimal('monthly_amount', 10, 2)->default(0);
            $table->unsignedTinyInteger('due_day')->default(1);
            $table->string('due_date', 40)->nullable()->index();
            $table->string('status', 24)->default('due_soon')->index();
            $table->string('contract_ends', 40)->nullable();
            $table->boolean('auto_pay')->default(true);
            $table->decimal('potential_saving_yearly', 10, 2)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('savings_goals', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('title', 160);
            $table->decimal('target_amount', 12, 2)->default(0);
            $table->decimal('current_amount', 12, 2)->default(0);
            $table->decimal('monthly_contribution', 10, 2)->default(0);
            $table->string('target_date', 40)->nullable();
            $table->string('category', 64)->default('Home');
            $table->timestamps();
        });

        Schema::create('savings_tips', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('title', 180);
            $table->string('provider', 120)->nullable();
            $table->decimal('estimated_yearly_saving', 10, 2)->default(0);
            $table->string('effort', 64)->default('10 mins');
            $table->boolean('applied')->default(false);
            $table->text('summary')->nullable();
            $table->timestamps();
        });

        Schema::create('saving_areas', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('title', 180);
            $table->string('audience', 32)->default('both')->index();
            $table->string('category', 64)->index();
            $table->string('difficulty', 40)->default('Quick win');
            $table->text('uk_scheme_note')->nullable();
            $table->text('summary')->nullable();
            $table->json('checklist')->nullable();
            $table->timestamps();
        });

        Schema::create('govt_benefits', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('slug', 160)->unique();
            $table->string('title', 200);
            $table->string('department', 120);
            $table->string('category', 80)->index();
            $table->string('audience', 32)->default('all')->index();
            $table->decimal('estimated_yearly_value', 10, 2)->default(0);
            $table->string('income_cap_note', 220)->nullable();
            $table->text('eligibility_summary')->nullable();
            $table->text('how_to_claim')->nullable();
            $table->string('official_url', 255)->nullable();
            $table->string('claim_status', 32)->default('eligible')->index();
            $table->string('updated_at_iso', 40)->nullable();
            $table->timestamps();
        });

        Schema::create('job_loss_checklist_items', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('step', 40);
            $table->string('title', 220);
            $table->text('detail')->nullable();
            $table->boolean('completed')->default(false);
            $table->timestamps();
        });

        Schema::create('latest_updates', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('slug', 160)->unique();
            $table->string('title', 220);
            $table->string('category', 80)->index();
            $table->string('urgency', 32)->default('new_rule')->index();
            $table->string('effective_date', 40)->nullable();
            $table->string('source', 140)->nullable();
            $table->text('summary')->nullable();
            $table->text('what_to_do')->nullable();
            $table->boolean('read')->default(false);
            $table->timestamps();
        });

        Schema::create('consumer_rights', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('slug', 160)->unique();
            $table->string('title', 200);
            $table->string('law_reference', 180);
            $table->string('category', 80)->index();
            $table->string('deadline_window', 140)->nullable();
            $table->text('summary')->nullable();
            $table->json('key_rights')->nullable();
            $table->string('escalation_body', 200)->nullable();
            $table->timestamps();
        });

        Schema::create('deals', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('slug', 160)->unique();
            $table->string('title', 200);
            $table->string('brand', 120);
            $table->string('category', 80)->index();
            $table->string('discount_badge', 80);
            $table->string('voucher_code', 64);
            $table->string('member_tier', 32)->default('free');
            $table->decimal('estimated_saving', 10, 2)->default(0);
            $table->string('expires_at', 40)->nullable();
            $table->unsignedInteger('claims')->default(0);
            $table->text('summary')->nullable();
            $table->text('terms')->nullable();
            $table->timestamps();
        });

        Schema::create('membership_plans', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('name', 100);
            $table->decimal('monthly_price', 10, 2)->default(0);
            $table->decimal('annual_price', 10, 2)->default(0);
            $table->string('badge', 80)->nullable();
            $table->string('tagline', 220)->nullable();
            $table->json('features')->nullable();
            $table->timestamps();
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('session_id', 160)->nullable()->index();
            $table->string('user_id', 64)->nullable()->index();
            $table->string('customer_name', 120);
            $table->string('customer_email', 160)->index();
            $table->string('user_type', 32)->default('member');
            $table->string('payment_type', 64)->index();
            $table->string('item_title', 200);
            $table->decimal('amount', 10, 2)->default(0);
            $table->string('currency', 12)->default('GBP');
            $table->string('status', 32)->default('pending')->index();
            $table->string('gateway_mode', 64)->default('Stripe Test Sandbox');
            $table->string('card_last4', 16)->nullable();
            $table->string('reference_id', 120)->nullable();
            $table->string('billing_cycle', 24)->nullable();
            $table->boolean('fulfilled')->default(false);
            $table->string('created_at_iso', 40)->nullable();
            $table->timestamps();
        });

        Schema::create('house_works', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('title', 180);
            $table->string('category', 80);
            $table->string('due_date', 40)->index();
            $table->string('frequency', 40)->default('Annual');
            $table->string('assigned_to', 120)->nullable();
            $table->decimal('estimated_cost', 10, 2)->default(0);
            $table->boolean('completed')->default(false)->index();
            $table->timestamps();
        });

        Schema::create('warranties', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('item_name', 180);
            $table->string('brand', 100);
            $table->string('model', 120)->nullable();
            $table->string('serial_number', 100)->nullable();
            $table->string('category', 80)->index();
            $table->string('purchase_date', 40)->nullable();
            $table->string('expiry_date', 40)->index();
            $table->unsignedInteger('warranty_years')->default(2);
            $table->boolean('auto_assign_enabled')->default(true);
            $table->unsignedInteger('auto_assign_days_before')->default(30);
            $table->string('assigned_service_id', 64)->nullable();
            $table->string('assigned_business_name', 160)->nullable();
            $table->string('auto_assign_status', 32)->default('armed')->index();
            $table->string('scan_source', 80)->default('Mobile Scan');
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('security_alerts', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('title', 200);
            $table->string('category', 80);
            $table->string('severity', 24)->default('medium')->index();
            $table->string('location', 140);
            $table->string('reported_by', 120);
            $table->boolean('verified')->default(false);
            $table->string('reported_at', 40)->nullable();
            $table->unsignedInteger('confirmations')->default(1);
            $table->boolean('confirmed')->default(false);
            $table->text('advice')->nullable();
            $table->timestamps();
        });

        Schema::create('fines', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('title', 200);
            $table->string('fine_type', 80);
            $table->string('authority', 140);
            $table->string('reference', 80)->nullable();
            $table->decimal('amount_at_risk', 10, 2)->default(0);
            $table->decimal('discounted_amount', 10, 2)->default(0);
            $table->string('due_date', 40)->index();
            $table->string('status', 32)->default('open')->index();
            $table->boolean('whatsapp_alert')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('listings', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('slug', 160)->unique();
            $table->string('type', 24)->index();
            $table->string('transaction', 32)->default('For Sale');
            $table->string('title', 200);
            $table->decimal('price', 12, 2)->default(0);
            $table->string('location', 140);
            $table->string('seller_name', 120);
            $table->string('seller_whatsapp', 40);
            $table->string('image', 255);
            $table->string('posted_at', 40)->nullable();
            $table->boolean('saved')->default(false);
            $table->boolean('verified')->default(false);
            $table->boolean('featured')->default(false)->index();
            $table->text('description')->nullable();
            $table->json('specs')->nullable();
            $table->unsignedInteger('inquiries')->default(0);
            $table->json('gallery')->nullable();
            $table->timestamps();
        });

        Schema::create('service_providers', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('slug', 160)->unique();
            $table->string('business_name', 180);
            $table->string('provider_name', 120);
            $table->string('category', 80)->index();
            $table->decimal('rating', 3, 2)->default(5.00);
            $table->unsignedInteger('review_count')->default(0);
            $table->decimal('starting_price', 10, 2)->default(0);
            $table->string('price_unit', 64)->default('call-out');
            $table->string('response_time', 80)->default('Same day');
            $table->string('coverage', 140)->nullable();
            $table->string('accreditation', 140)->nullable();
            $table->string('whatsapp', 40);
            $table->string('image', 255)->nullable();
            $table->text('summary')->nullable();
            $table->json('reviews')->nullable();
            $table->boolean('warranty_partner')->default(false);
            $table->boolean('accepting_jobs')->default(true);
            $table->boolean('featured')->default(false)->index();
            $table->timestamps();
        });

        Schema::create('service_bookings', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('service_id', 64)->index();
            $table->string('business_name', 180);
            $table->string('customer_name', 120);
            $table->string('preferred_date', 40)->index();
            $table->string('time_slot', 64);
            $table->text('notes')->nullable();
            $table->string('status', 32)->default('Requested')->index();
            $table->boolean('deposit_paid')->default(false);
            $table->string('created_at_iso', 40)->nullable();
            $table->timestamps();
        });

        Schema::create('children', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('name', 100);
            $table->unsignedTinyInteger('age')->default(8);
            $table->string('school', 160)->nullable();
            $table->string('year_group', 64)->nullable();
            $table->string('allergies', 180)->nullable();
            $table->string('emergency_contact', 160)->nullable();
            $table->integer('reward_stars')->default(0);
            $table->json('clubs')->nullable();
            $table->json('achievements')->nullable();
            $table->json('redeemed_rewards')->nullable();
            $table->timestamps();
        });

        Schema::create('household_tasks', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('title', 200);
            $table->string('assignee', 100);
            $table->string('category', 64)->index();
            $table->string('due_date', 40)->index();
            $table->boolean('completed')->default(false)->index();
            $table->integer('stars')->default(5);
            $table->timestamps();
        });

        Schema::create('community_events', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('slug', 160)->unique();
            $table->string('title', 200);
            $table->string('date', 40)->index();
            $table->string('time', 64);
            $table->string('location', 180);
            $table->string('scope', 32)->default('Community');
            $table->string('host', 140)->nullable();
            $table->unsignedInteger('attendees')->default(1);
            $table->string('rsvp_status', 24)->default('going');
            $table->string('image', 255)->nullable();
            $table->text('description')->nullable();
            $table->timestamps();
        });

        Schema::create('travel_ideas', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('slug', 160)->unique();
            $table->string('title', 200);
            $table->string('destination', 140);
            $table->string('region', 120);
            $table->string('duration', 64);
            $table->string('best_season', 64);
            $table->decimal('estimated_budget', 10, 2)->default(0);
            $table->string('kid_ages', 64)->nullable();
            $table->string('travel_time', 64)->nullable();
            $table->string('image', 255)->nullable();
            $table->boolean('saved')->default(false);
            $table->text('money_saving_tip')->nullable();
            $table->json('highlights')->nullable();
            $table->timestamps();
        });

        Schema::create('neighbours', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('name', 120);
            $table->string('street', 140);
            $table->string('postcode', 24)->index();
            $table->string('distance', 64)->default('Same street');
            $table->string('user_type', 32)->default('member');
            $table->string('role_label', 120)->nullable();
            $table->text('bio')->nullable();
            $table->json('interests')->nullable();
            $table->string('whatsapp', 40)->nullable();
            $table->unsignedInteger('mutual_count')->default(0);
            $table->string('connection_status', 32)->default('suggested')->index();
            $table->text('invite_note')->nullable();
            $table->timestamps();
        });

        Schema::create('friend_invites', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('friend_name', 120);
            $table->string('contact', 160);
            $table->string('suggested_role', 32)->default('member');
            $table->text('note')->nullable();
            $table->string('status', 32)->default('sent');
            $table->string('sent_at', 40)->nullable();
            $table->timestamps();
        });

        Schema::create('whatsapp_contacts', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('name', 120);
            $table->string('role', 80);
            $table->string('phone', 40);
            $table->boolean('group')->default(false);
            $table->json('tags')->nullable();
            $table->timestamps();
        });

        Schema::create('whatsapp_templates', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('name', 140);
            $table->string('category', 64);
            $table->text('body');
            $table->timestamps();
        });

        Schema::create('whatsapp_messages', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('contact_name', 120);
            $table->string('phone', 40);
            $table->string('category', 64)->default('General');
            $table->text('body');
            $table->string('direction', 24)->default('outbound');
            $table->string('status', 32)->default('sent');
            $table->string('channel', 80);
            $table->string('sent_at', 40)->nullable();
            $table->text('wa_link')->nullable();
            $table->timestamps();
        });

        Schema::create('discussions', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('slug', 160)->unique();
            $table->string('title', 220);
            $table->string('category', 64)->index();
            $table->string('author', 120);
            $table->string('postcode', 24)->index();
            $table->string('created_at_iso', 40)->nullable();
            $table->unsignedInteger('upvotes')->default(1);
            $table->boolean('upvoted')->default(false);
            $table->text('body');
            $table->json('replies')->nullable();
            $table->timestamps();
        });

        Schema::create('content_guides', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('slug', 160)->unique();
            $table->string('title', 220);
            $table->string('category', 80)->index();
            $table->string('audience', 32)->default('both');
            $table->string('region', 120)->nullable();
            $table->string('read_time', 32)->default('4 min read');
            $table->string('updated_at_iso', 40)->nullable();
            $table->string('author', 120)->nullable();
            $table->text('meta_description')->nullable();
            $table->text('quick_answer')->nullable();
            $table->json('key_facts')->nullable();
            $table->json('sections')->nullable();
            $table->json('faqs')->nullable();
            $table->timestamps();
        });

        Schema::create('geo_areas', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('slug', 160)->unique();
            $table->string('postcode', 24)->index();
            $table->string('town', 120);
            $table->string('region', 120);
            $table->decimal('lat', 10, 6)->default(51.4613);
            $table->decimal('lng', 10, 6)->default(-0.3037);
            $table->string('headline', 220);
            $table->text('summary')->nullable();
            $table->string('updated_at_iso', 40)->nullable();
            $table->timestamps();
        });

        Schema::create('agent_rules', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('name', 180);
            $table->string('audience', 32)->default('all');
            $table->text('description')->nullable();
            $table->boolean('enabled')->default(true);
            $table->string('last_run_at', 40)->nullable();
            $table->string('mission_id', 64)->nullable();
            $table->timestamps();
        });

        Schema::create('agent_runs', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->text('prompt');
            $table->string('user_type', 32)->default('member');
            $table->string('mode', 32)->default('interactive');
            $table->string('created_at_iso', 40)->nullable();
            $table->text('summary')->nullable();
            $table->boolean('mutated')->default(false);
            $table->text('wa_link')->nullable();
            $table->json('steps')->nullable();
            $table->timestamps();
        });

        Schema::create('admin_audit_logs', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('actor', 160);
            $table->string('action', 64)->index();
            $table->text('summary');
            $table->string('created_at_iso', 40)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        $tables = [
            'admin_audit_logs', 'agent_runs', 'agent_rules', 'geo_areas', 'content_guides',
            'discussions', 'whatsapp_messages', 'whatsapp_templates', 'whatsapp_contacts',
            'friend_invites', 'neighbours', 'travel_ideas', 'community_events', 'household_tasks',
            'children', 'service_bookings', 'service_providers', 'listings', 'fines',
            'security_alerts', 'warranties', 'house_works', 'payments', 'membership_plans',
            'deals', 'consumer_rights', 'latest_updates', 'job_loss_checklist_items',
            'govt_benefits', 'saving_areas', 'savings_tips', 'savings_goals', 'bills',
            'portal_settings',
        ];
        foreach ($tables as $t) {
            Schema::dropIfExists($t);
        }
    }
};
