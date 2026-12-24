<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ConciergeAgentController;
use App\Http\Controllers\FamilyCommunityController;
use App\Http\Controllers\HomeOpsController;
use App\Http\Controllers\MarketplaceServicesController;
use App\Http\Controllers\MoneyBenefitsController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\PortalController;
use Illuminate\Support\Facades\Route;

// Health & SEO Summary
Route::get('/health', [PortalController::class, 'health']);
Route::get('/seo/sitemap-summary', [PortalController::class, 'sitemapSummary']);

// Authentication (rate-limited for production security)
Route::get('/auth/me', [AuthController::class, 'me']);
Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:20,1');
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:30,1');
Route::post('/auth/logout', [AuthController::class, 'logout']);

// Bootstrap & Profile
Route::get('/bootstrap', [PortalController::class, 'bootstrap']);
Route::patch('/profile', [PortalController::class, 'updateProfile']);
Route::post('/membership/select', [PortalController::class, 'selectMembership']);

// Bills, Savings, UK Govt. Benefits, Job Loss & Consumer Rights
Route::post('/bills', [MoneyBenefitsController::class, 'storeBill']);
Route::patch('/bills/{id}', [MoneyBenefitsController::class, 'updateBill']);
Route::delete('/bills/{id}', [MoneyBenefitsController::class, 'destroyBill']);
Route::post('/savings-goals', [MoneyBenefitsController::class, 'storeSavingsGoal']);
Route::patch('/savings-goals/{id}', [MoneyBenefitsController::class, 'updateSavingsGoal']);
Route::post('/savings-tips/{id}/apply', [MoneyBenefitsController::class, 'applySavingsTip']);
Route::post('/saving-areas', [MoneyBenefitsController::class, 'storeSavingArea']);
Route::patch('/saving-areas/{areaId}/checklist/{itemId}', [MoneyBenefitsController::class, 'toggleSavingChecklist']);
Route::delete('/saving-areas/{areaId}', [MoneyBenefitsController::class, 'destroySavingArea']);
Route::patch('/govt-benefits/{id}', [MoneyBenefitsController::class, 'updateGovtBenefit']);
Route::patch('/job-loss-checklist/{id}', [MoneyBenefitsController::class, 'toggleJobLossChecklist']);
Route::post('/latest-updates', [MoneyBenefitsController::class, 'storeLatestUpdate']);
Route::patch('/latest-updates/{id}', [MoneyBenefitsController::class, 'markUpdateRead']);
Route::post('/consumer-rights/draft-claim', [MoneyBenefitsController::class, 'draftConsumerClaim']);
Route::post('/deals', [MoneyBenefitsController::class, 'storeDeal']);
Route::post('/deals/{id}/claim', [MoneyBenefitsController::class, 'claimDeal']);

// Calendar, Warranties, Security Alerts & Fines
Route::post('/warranties', [HomeOpsController::class, 'storeWarranty']);
Route::patch('/warranties/{id}', [HomeOpsController::class, 'updateWarranty']);
Route::post('/warranties/{id}/auto-assign', [HomeOpsController::class, 'autoAssignWarranty']);
Route::delete('/warranties/{id}', [HomeOpsController::class, 'destroyWarranty']);
Route::post('/security-alerts', [HomeOpsController::class, 'storeSecurityAlert']);
Route::post('/security-alerts/{id}/confirm', [HomeOpsController::class, 'confirmSecurityAlert']);
Route::post('/fines', [HomeOpsController::class, 'storeFine']);
Route::patch('/fines/{id}', [HomeOpsController::class, 'updateFine']);
Route::delete('/fines/{id}', [HomeOpsController::class, 'destroyFine']);
Route::post('/house-works', [HomeOpsController::class, 'storeHouseWork']);
Route::patch('/house-works/{id}', [HomeOpsController::class, 'updateHouseWork']);

// Marketplace & Local Traders
Route::post('/listings', [MarketplaceServicesController::class, 'storeListing']);
Route::patch('/listings/{id}/save', [MarketplaceServicesController::class, 'toggleSaveListing']);
Route::post('/listings/{id}/inquiries', [MarketplaceServicesController::class, 'inquireListing']);
Route::delete('/listings/{id}', [MarketplaceServicesController::class, 'destroyListing']);
Route::post('/services', [MarketplaceServicesController::class, 'storeService']);
Route::patch('/services/{id}', [MarketplaceServicesController::class, 'updateService']);
Route::post('/bookings', [MarketplaceServicesController::class, 'storeBooking']);
Route::patch('/bookings/{id}', [MarketplaceServicesController::class, 'updateBooking']);
Route::post('/services/{id}/reviews', [MarketplaceServicesController::class, 'storeReview']);

// Family, Kids, Travel, Neighbours, WhatsApp, Discussions & Guides
Route::post('/children', [FamilyCommunityController::class, 'storeChild']);
Route::post('/children/{id}/achievements', [FamilyCommunityController::class, 'storeAchievement']);
Route::post('/children/{id}/redeem', [FamilyCommunityController::class, 'redeemReward']);
Route::post('/tasks', [FamilyCommunityController::class, 'storeTask']);
Route::patch('/tasks/{id}', [FamilyCommunityController::class, 'updateTask']);
Route::delete('/tasks/{id}', [FamilyCommunityController::class, 'destroyTask']);
Route::post('/events', [FamilyCommunityController::class, 'storeEvent']);
Route::post('/events/{id}/rsvp', [FamilyCommunityController::class, 'rsvpEvent']);
Route::post('/travel-ideas', [FamilyCommunityController::class, 'storeTravelIdea']);
Route::patch('/travel-ideas/{id}/save', [FamilyCommunityController::class, 'toggleSaveTravel']);
Route::post('/invites', [FamilyCommunityController::class, 'storeInvite']);
Route::patch('/invites/{id}', [FamilyCommunityController::class, 'updateInvite']);
Route::post('/neighbours', [FamilyCommunityController::class, 'storeNeighbour']);
Route::post('/neighbours/{id}/connect', [FamilyCommunityController::class, 'connectNeighbour']);
Route::post('/neighbours/{id}/respond', [FamilyCommunityController::class, 'respondNeighbour']);
Route::post('/whatsapp/contacts', [FamilyCommunityController::class, 'storeWhatsappContact']);
Route::post('/whatsapp/templates', [FamilyCommunityController::class, 'storeWhatsappTemplate']);
Route::post('/whatsapp/send', [FamilyCommunityController::class, 'sendWhatsapp']);
Route::post('/discussions', [FamilyCommunityController::class, 'storeDiscussion']);
Route::post('/discussions/{id}/upvote', [FamilyCommunityController::class, 'upvoteDiscussion']);
Route::post('/discussions/{id}/replies', [FamilyCommunityController::class, 'replyDiscussion']);
Route::post('/guides', [FamilyCommunityController::class, 'storeGuide']);

// Home Concierge & Automation Engine
Route::post('/agent/run', [ConciergeAgentController::class, 'run']);
Route::patch('/agent/rules/{id}', [ConciergeAgentController::class, 'toggleRule']);
Route::post('/agent/autopilot', [ConciergeAgentController::class, 'autopilot']);

// Stripe Payment Gateway
Route::post('/payments/create-checkout-session', [PaymentController::class, 'createCheckoutSession']);
Route::post('/payments/confirm-sandbox', [PaymentController::class, 'confirmSandbox']);
Route::post('/payments/verify-session', [PaymentController::class, 'verifySession']);
Route::post('/payments/webhook', [PaymentController::class, 'webhook']);

// Admin Studio (Protected by EnsureAdmin middleware)
Route::prefix('admin')->middleware('admin')->group(function () {
    Route::get('/overview', [AdminController::class, 'overview']);
    Route::get('/stripe-keys', [AdminController::class, 'getStripeKeys']);
    Route::post('/stripe-keys', [AdminController::class, 'saveStripeKeys']);
    Route::post('/stripe-keys/test', [AdminController::class, 'testStripeKeys']);
    Route::delete('/stripe-keys', [AdminController::class, 'deleteStripeKeys']);
    Route::post('/ai-content/generate', [AdminController::class, 'generateAiContent']);
    Route::post('/ai-content/publish', [AdminController::class, 'publishAiContent']);
    Route::patch('/frontend', [AdminController::class, 'updateFrontendConfig']);
    Route::patch('/plans/{id}', [AdminController::class, 'updatePlan']);
    Route::patch('/users/{id}', [AdminController::class, 'updateUser']);
    Route::post('/payments/{id}/refund', [AdminController::class, 'refundPayment']);
    Route::patch('/services/{id}/verify', [AdminController::class, 'verifyService']);
    Route::patch('/listings/{id}/toggle', [AdminController::class, 'toggleListing']);
    Route::post('/broadcast', [AdminController::class, 'broadcast']);
    Route::get('/export/backup', [AdminController::class, 'exportBackup']);
    Route::get('/export/users.csv', [AdminController::class, 'exportUsersCsv']);
    Route::get('/export/payments.csv', [AdminController::class, 'exportPaymentsCsv']);
    Route::delete('/content/{collection}/{id}', [AdminController::class, 'moderateDelete']);
});
