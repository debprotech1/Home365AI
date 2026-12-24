<?php

namespace App\Http\Controllers;

use App\Models\PortalSetting;
use App\Models\User;
use App\Services\PortalHelpers;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'user' => $user ? $user->toApiArray() : null,
        ]);
    }

    public function register(Request $request): JsonResponse
    {
        $name = PortalHelpers::cleanString($request->input('name'), 120);
        $email = strtolower(PortalHelpers::cleanString($request->input('email'), 140));
        $password = (string) $request->input('password', '');

        if ($name === '' || ! str_contains($email, '@') || strlen($password) < 6) {
            return response()->json([
                'error' => 'Please enter your name, a valid email address, and a password (6+ characters).',
            ], 400);
        }

        if (User::where('email', $email)->exists()) {
            return response()->json([
                'error' => 'An account with that email already exists. Please sign in instead.',
            ], 409);
        }

        $userType = PortalHelpers::normalizeUserType($request->input('userType'), false);
        $residency = $request->input('residencyType') === 'tenant' ? 'tenant' : 'homeowner';
        $householdName = PortalHelpers::cleanString($request->input('householdName'), 120) ?: "{$name} Household";
        $postcode = strtoupper(PortalHelpers::cleanString($request->input('postcode'), 20) ?: 'TW9 2AQ');
        $town = PortalHelpers::cleanString($request->input('town'), 100) ?: 'Richmond, Surrey';
        $whatsapp = PortalHelpers::cleanString($request->input('whatsappNumber'), 32) ?: '+447700900123';

        $user = User::create([
            'public_id' => PortalHelpers::makeId('usr'),
            'name' => $name,
            'email' => $email,
            'password' => Hash::make($password),
            'household_name' => $householdName,
            'user_type' => $userType,
            'residency_type' => $residency,
            'postcode' => $postcode,
            'town' => $town,
            'whatsapp_number' => $whatsapp,
            'membership_tier' => 'free',
            'billing_cycle' => 'monthly',
            'suspended' => false,
        ]);

        $profile = $this->syncProfileFromUser($user);

        Auth::login($user, true);
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return response()->json([
            'user' => $user->toApiArray(),
            'profile' => $profile,
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $email = strtolower(PortalHelpers::cleanString($request->input('email'), 140));
        $password = (string) $request->input('password', '');

        $user = User::where('email', $email)->first();
        if (! $user || ! Hash::check($password, $user->password)) {
            return response()->json([
                'error' => 'Invalid email or password. Try Home Member: priya@home365.uk / home365demo, Trader: callum@thamesideheating.uk / traderdemo, or Admin: admin@home365.uk / admin365demo',
            ], 401);
        }

        if ($user->suspended) {
            return response()->json([
                'error' => 'This account is currently suspended by an administrator. Contact support@home365.uk for assistance.',
            ], 403);
        }

        $profile = $this->syncProfileFromUser($user);

        Auth::login($user, true);
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return response()->json([
            'user' => $user->toApiArray(),
            'profile' => $profile,
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::logout();
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        $profile = PortalSetting::getJson('profile', []) ?: [];
        if (($profile['userType'] ?? '') === 'admin') {
            $profile['memberName'] = 'Priya Patel';
            $profile['householdName'] = 'The Patel-Morgan Household';
            $profile['userType'] = 'member';
            $profile['membershipTier'] = 'free';
            PortalSetting::setJson('profile', $profile);
        }

        return response()->json(['ok' => true]);
    }

    private function syncProfileFromUser(User $user): array
    {
        $profile = PortalSetting::getJson('profile', []) ?: [];
        $updated = array_merge($profile, [
            'memberName' => $user->name,
            'householdName' => $user->household_name,
            'userType' => $user->user_type,
            'residencyType' => $user->residency_type,
            'postcode' => $user->postcode,
            'town' => $user->town,
            'whatsappNumber' => $user->whatsapp_number,
            'membershipTier' => $user->membership_tier,
            'billingCycle' => $user->billing_cycle,
            'currency' => 'GBP',
        ]);
        PortalSetting::setJson('profile', $updated);

        return $updated;
    }
}
