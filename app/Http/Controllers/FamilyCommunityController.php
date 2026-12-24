<?php

namespace App\Http\Controllers;

use App\Models\ChildProfile;
use App\Models\CommunityEvent;
use App\Models\ContentGuide;
use App\Models\Discussion;
use App\Models\FriendInvite;
use App\Models\HouseholdTask;
use App\Models\Neighbour;
use App\Models\PortalSetting;
use App\Models\TravelIdea;
use App\Models\WhatsappContact;
use App\Models\WhatsappMessage;
use App\Models\WhatsappTemplate;
use App\Services\PortalHelpers;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class FamilyCommunityController extends Controller
{
    public function storeChild(Request $request): JsonResponse
    {
        $name = PortalHelpers::cleanString($request->input('name'), 100);
        if ($name === '') {
            return response()->json(['error' => 'Child name is required.'], 400);
        }
        $clubs = $request->input('clubs', []);
        if (! is_array($clubs)) {
            $clubs = array_values(array_filter(array_map('trim', explode(',', (string) $clubs))));
        }

        $child = ChildProfile::create([
            'id' => PortalHelpers::makeId('ch'),
            'name' => $name,
            'age' => max(1, min(18, (int) ($request->input('age') ?? 8))),
            'school' => PortalHelpers::cleanString($request->input('school', 'Local Primary School'), 160),
            'year_group' => PortalHelpers::cleanString($request->input('yearGroup', 'Year 4'), 64),
            'allergies' => PortalHelpers::cleanString($request->input('allergies', 'None'), 160),
            'emergency_contact' => PortalHelpers::cleanString($request->input('emergencyContact', 'Parent Mobile'), 160),
            'reward_stars' => 0,
            'clubs' => $clubs,
            'achievements' => [],
            'redeemed_rewards' => [],
        ]);

        return response()->json(['child' => $child->toApiArray()], 201);
    }

    public function storeAchievement(Request $request, string $id): JsonResponse
    {
        $child = ChildProfile::find($id);
        if (! $child) {
            return response()->json(['error' => 'Child not found.'], 404);
        }
        $title = PortalHelpers::cleanString($request->input('title'), 160);
        $points = max(1, min(100, (int) ($request->input('points') ?? 10)));
        if ($title === '') {
            return response()->json(['error' => 'Achievement title is required.'], 400);
        }
        $achievements = $child->achievements ?? [];
        array_unshift($achievements, [
            'id' => PortalHelpers::makeId('ach'),
            'title' => $title,
            'category' => PortalHelpers::cleanString($request->input('category', 'Homework'), 64),
            'points' => $points,
            'date' => now()->toDateString(),
        ]);
        $child->update([
            'reward_stars' => $child->reward_stars + $points,
            'achievements' => $achievements,
        ]);

        return response()->json(['child' => $child->toApiArray()], 201);
    }

    public function redeemReward(Request $request, string $id): JsonResponse
    {
        $child = ChildProfile::find($id);
        if (! $child) {
            return response()->json(['error' => 'Child not found.'], 404);
        }
        $title = PortalHelpers::cleanString($request->input('title', 'Family Reward'), 140);
        $cost = max(1, (int) ($request->input('cost') ?? 20));
        if ($child->reward_stars < $cost) {
            return response()->json(['error' => "Not enough points yet ({$child->reward_stars}/{$cost})."], 400);
        }
        $redeemed = $child->redeemed_rewards ?? [];
        array_unshift($redeemed, [
            'id' => PortalHelpers::makeId('red'),
            'title' => $title,
            'cost' => $cost,
            'date' => now()->toDateString(),
        ]);
        $child->update([
            'reward_stars' => $child->reward_stars - $cost,
            'redeemed_rewards' => $redeemed,
        ]);

        return response()->json(['child' => $child->toApiArray()]);
    }

    public function storeTask(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 200);
        if ($title === '') {
            return response()->json(['error' => 'Task title is required.'], 400);
        }
        $task = HouseholdTask::create([
            'id' => PortalHelpers::makeId('tsk'),
            'title' => $title,
            'assignee' => PortalHelpers::cleanString($request->input('assignee', 'Household'), 100),
            'category' => PortalHelpers::cleanString($request->input('category', 'Home'), 64),
            'due_date' => PortalHelpers::cleanString($request->input('dueDate'), 40) ?: now()->addDays(2)->toDateString(),
            'completed' => false,
            'stars' => max(0, (int) ($request->input('stars') ?? 5)),
        ]);

        return response()->json(['task' => $task->toApiArray()], 201);
    }

    public function updateTask(Request $request, string $id): JsonResponse
    {
        $task = HouseholdTask::find($id);
        if (! $task) {
            return response()->json(['error' => 'Task not found.'], 404);
        }
        $nextCompleted = $request->has('completed') ? (bool) $request->input('completed') : ! $task->completed;
        $wasCompleted = $task->completed;
        $task->completed = $nextCompleted;
        $task->save();

        if (! $wasCompleted && $nextCompleted && $task->stars > 0) {
            $child = ChildProfile::whereRaw('LOWER(name) = ?', [strtolower($task->assignee)])->first();
            if ($child) {
                $child->increment('reward_stars', $task->stars);
            }
        }

        return response()->json(['task' => $task->toApiArray()]);
    }

    public function destroyTask(string $id): JsonResponse
    {
        HouseholdTask::where('id', $id)->delete();

        return response()->json(['ok' => true]);
    }

    public function storeEvent(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 200);
        if ($title === '') {
            return response()->json(['error' => 'Event title is required.'], 400);
        }
        $slug = PortalHelpers::uniqueSlug(CommunityEvent::class, $title);
        $profile = PortalSetting::getJson('profile', []) ?: [];
        $event = CommunityEvent::create([
            'id' => PortalHelpers::makeId('evt'),
            'slug' => $slug,
            'title' => $title,
            'date' => PortalHelpers::cleanString($request->input('date'), 40) ?: now()->addDays(7)->toDateString(),
            'time' => PortalHelpers::cleanString($request->input('time', '10:00 AM'), 64),
            'location' => PortalHelpers::cleanString($request->input('location'), 180) ?: ($profile['town'] ?? 'Richmond'),
            'scope' => in_array($request->input('scope'), ['Family', 'School', 'Community'], true) ? $request->input('scope') : 'Family',
            'host' => PortalHelpers::cleanString($request->input('host'), 140) ?: ($profile['memberName'] ?? 'Household'),
            'attendees' => 1,
            'rsvp_status' => 'going',
            'image' => '/images/community-fair.jpg',
            'description' => PortalHelpers::cleanString($request->input('description', ''), 500),
        ]);

        return response()->json(['event' => $event->toApiArray(), 'url' => "/events/{$slug}"], 201);
    }

    public function rsvpEvent(Request $request, string $id): JsonResponse
    {
        $event = CommunityEvent::find($id);
        if (! $event) {
            return response()->json(['error' => 'Event not found.'], 404);
        }
        $status = in_array($request->input('status'), ['going', 'interested', 'none'], true)
            ? $request->input('status')
            : ($event->rsvp_status === 'going' ? 'interested' : 'going');
        if ($event->rsvp_status !== 'going' && $status === 'going') {
            $event->attendees++;
        } elseif ($event->rsvp_status === 'going' && $status !== 'going' && $event->attendees > 0) {
            $event->attendees--;
        }
        $event->rsvp_status = $status;
        $event->save();

        return response()->json(['event' => $event->toApiArray()]);
    }

    public function storeTravelIdea(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 200);
        if ($title === '') {
            return response()->json(['error' => 'Travel idea title is required.'], 400);
        }
        $slug = PortalHelpers::uniqueSlug(TravelIdea::class, $title);
        $highlights = $request->input('highlights', []);
        if (! is_array($highlights)) {
            $highlights = array_values(array_filter(array_map('trim', explode(',', (string) $highlights))));
        }

        $idea = TravelIdea::create([
            'id' => PortalHelpers::makeId('trv'),
            'slug' => $slug,
            'title' => $title,
            'destination' => PortalHelpers::cleanString($request->input('destination', $title), 140),
            'region' => PortalHelpers::cleanString($request->input('region', 'South West UK'), 120),
            'duration' => PortalHelpers::cleanString($request->input('duration', '2 Nights'), 64),
            'best_season' => PortalHelpers::cleanString($request->input('bestSeason', 'Spring – Autumn'), 64),
            'estimated_budget' => max(0, (float) ($request->input('estimatedBudget') ?? 250)),
            'kid_ages' => PortalHelpers::cleanString($request->input('kidAges', 'All ages'), 64),
            'travel_time' => PortalHelpers::cleanString($request->input('travelTime', '2h 30m'), 64),
            'image' => '/images/travel-cornwall.jpg',
            'saved' => true,
            'money_saving_tip' => PortalHelpers::cleanString($request->input('moneySavingTip', 'Book advance rail tickets with Family & Friends Railcard.'), 350),
            'highlights' => $highlights ?: ['Family walking trails', 'Local picnic spots'],
        ]);

        return response()->json(['travelIdea' => $idea->toApiArray(), 'url' => "/travel/{$slug}"], 201);
    }

    public function toggleSaveTravel(string $id): JsonResponse
    {
        $idea = TravelIdea::find($id);
        if (! $idea) {
            return response()->json(['error' => 'Travel idea not found.'], 404);
        }
        $idea->saved = ! $idea->saved;
        $idea->save();

        return response()->json(['travelIdea' => $idea->toApiArray()]);
    }

    public function storeInvite(Request $request): JsonResponse
    {
        $friendName = PortalHelpers::cleanString($request->input('friendName'), 120);
        $contact = PortalHelpers::cleanString($request->input('contact'), 160);
        if ($friendName === '' || $contact === '') {
            return response()->json(['error' => 'Friend name and contact are required.'], 400);
        }
        $note = PortalHelpers::cleanString($request->input('note', "Join me on Home365AI — great for UK bills savings, local traders, and neighbours!"), 400);
        $invite = FriendInvite::create([
            'id' => PortalHelpers::makeId('inv'),
            'friend_name' => $friendName,
            'contact' => $contact,
            'suggested_role' => PortalHelpers::normalizeUserType($request->input('suggestedRole')),
            'note' => $note,
            'status' => 'sent',
            'sent_at' => now()->toIso8601String(),
        ]);

        $waLink = preg_match('/\d{7,}/', $contact)
            ? PortalHelpers::buildWaLink($contact, "Hi {$friendName}, {$note}")
            : null;

        return response()->json(['invite' => $invite->toApiArray(), 'waLink' => $waLink], 201);
    }

    public function updateInvite(Request $request, string $id): JsonResponse
    {
        $invite = FriendInvite::find($id);
        if (! $invite) {
            return response()->json(['error' => 'Invite not found.'], 404);
        }
        $invite->status = PortalHelpers::cleanString($request->input('status', 'joined'), 32);
        $invite->save();

        return response()->json(['invite' => $invite->toApiArray()]);
    }

    public function storeNeighbour(Request $request): JsonResponse
    {
        $name = PortalHelpers::cleanString($request->input('name'), 120);
        if ($name === '') {
            return response()->json(['error' => 'Neighbour name is required.'], 400);
        }
        $interests = $request->input('interests', []);
        if (! is_array($interests)) {
            $interests = array_values(array_filter(array_map('trim', explode(',', (string) $interests))));
        }
        $profile = PortalSetting::getJson('profile', []) ?: [];
        $neighbour = Neighbour::create([
            'id' => PortalHelpers::makeId('nbr'),
            'name' => $name,
            'street' => PortalHelpers::cleanString($request->input('street', 'Nearby Road'), 140),
            'postcode' => strtoupper(PortalHelpers::cleanString($request->input('postcode'), 20) ?: ($profile['postcode'] ?? 'TW9 2AQ')),
            'distance' => PortalHelpers::cleanString($request->input('distance', '2 doors down'), 64),
            'user_type' => PortalHelpers::normalizeUserType($request->input('userType')),
            'role_label' => PortalHelpers::cleanString($request->input('roleLabel', 'Neighbour'), 120),
            'bio' => PortalHelpers::cleanString($request->input('bio', ''), 400),
            'interests' => $interests ?: ['Local community'],
            'whatsapp' => PortalHelpers::cleanString($request->input('whatsapp', '+447700900555'), 40),
            'mutual_count' => 1,
            'connection_status' => 'pending_sent',
            'invite_note' => PortalHelpers::cleanString($request->input('inviteNote', 'Would love to connect as neighbours on Home365AI!'), 300),
        ]);

        return response()->json(['neighbour' => $neighbour->toApiArray()], 201);
    }

    public function connectNeighbour(Request $request, string $id): JsonResponse
    {
        $neighbour = Neighbour::find($id);
        if (! $neighbour) {
            return response()->json(['error' => 'Neighbour not found.'], 404);
        }
        $neighbour->connection_status = 'pending_sent';
        if ($request->filled('note')) {
            $neighbour->invite_note = PortalHelpers::cleanString($request->input('note'), 300);
        }
        $neighbour->save();

        return response()->json(['neighbour' => $neighbour->toApiArray()]);
    }

    public function respondNeighbour(Request $request, string $id): JsonResponse
    {
        $neighbour = Neighbour::find($id);
        if (! $neighbour) {
            return response()->json(['error' => 'Neighbour not found.'], 404);
        }
        $action = $request->input('action');
        if ($action === 'accept') {
            $neighbour->connection_status = 'connected';
        } elseif ($action === 'decline' || $action === 'disconnect') {
            $neighbour->connection_status = 'suggested';
        }
        $neighbour->save();

        return response()->json(['neighbour' => $neighbour->toApiArray()]);
    }

    public function storeWhatsappContact(Request $request): JsonResponse
    {
        $name = PortalHelpers::cleanString($request->input('name'), 120);
        $phone = PortalHelpers::cleanString($request->input('phone'), 40);
        if ($name === '' || $phone === '') {
            return response()->json(['error' => 'Contact name and phone are required.'], 400);
        }
        $tags = $request->input('tags', []);
        if (! is_array($tags)) {
            $tags = array_values(array_filter(array_map('trim', explode(',', (string) $tags))));
        }
        $contact = WhatsappContact::create([
            'id' => PortalHelpers::makeId('wac'),
            'name' => $name,
            'role' => PortalHelpers::cleanString($request->input('role', 'Local Contact'), 80),
            'phone' => $phone,
            'group' => (bool) $request->input('group', false),
            'tags' => $tags,
        ]);

        return response()->json(['contact' => $contact->toApiArray()], 201);
    }

    public function storeWhatsappTemplate(Request $request): JsonResponse
    {
        $name = PortalHelpers::cleanString($request->input('name'), 140);
        $body = PortalHelpers::cleanString($request->input('body'), 800);
        if ($name === '' || $body === '') {
            return response()->json(['error' => 'Template name and body are required.'], 400);
        }
        $tpl = WhatsappTemplate::create([
            'id' => PortalHelpers::makeId('wat'),
            'name' => $name,
            'category' => PortalHelpers::cleanString($request->input('category', 'General'), 64),
            'body' => $body,
        ]);

        return response()->json(['template' => $tpl->toApiArray()], 201);
    }

    public function sendWhatsapp(Request $request): JsonResponse
    {
        $contactName = PortalHelpers::cleanString($request->input('contactName', 'Recipient'), 120);
        $phone = PortalHelpers::cleanString($request->input('phone', '+447700900123'), 40);
        $body = PortalHelpers::cleanString($request->input('body'), 1000);
        if ($body === '') {
            return response()->json(['error' => 'Message body is required.'], 400);
        }

        $channel = 'WhatsApp Click-to-Chat';
        $status = 'sent';
        $waLink = PortalHelpers::buildWaLink($phone, $body);

        $token = trim((string) env('WHATSAPP_TOKEN', ''));
        $phoneId = trim((string) env('WHATSAPP_PHONE_ID', ''));
        if ($token !== '' && $phoneId !== '') {
            try {
                $resp = Http::withToken($token)->timeout(10)->post(
                    "https://graph.facebook.com/v20.0/{$phoneId}/messages",
                    [
                        'messaging_product' => 'whatsapp',
                        'to' => preg_replace('/[^\d]/', '', $phone),
                        'type' => 'text',
                        'text' => ['body' => $body],
                    ]
                );
                if ($resp->successful()) {
                    $channel = 'WhatsApp Business Cloud API';
                    $status = 'delivered';
                }
            } catch (\Throwable) {
                // Fall back to click-to-chat dispatch
            }
        }

        $msg = WhatsappMessage::create([
            'id' => PortalHelpers::makeId('wa'),
            'contact_name' => $contactName,
            'phone' => $phone,
            'category' => PortalHelpers::cleanString($request->input('category', 'General'), 64),
            'body' => $body,
            'direction' => 'outbound',
            'status' => $status,
            'channel' => $channel,
            'sent_at' => now()->toIso8601String(),
            'wa_link' => $waLink,
        ]);

        return response()->json(['message' => $msg->toApiArray(), 'waLink' => $waLink], 201);
    }

    public function storeDiscussion(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 220);
        $body = PortalHelpers::cleanString($request->input('body'), 2000);
        if ($title === '' || $body === '') {
            return response()->json(['error' => 'Discussion title and message are required.'], 400);
        }
        $slug = PortalHelpers::uniqueSlug(Discussion::class, $title);
        $profile = PortalSetting::getJson('profile', []) ?: [];
        $post = Discussion::create([
            'id' => PortalHelpers::makeId('disc'),
            'slug' => $slug,
            'title' => $title,
            'category' => PortalHelpers::cleanString($request->input('category', 'Local Advice'), 64),
            'author' => PortalHelpers::cleanString($request->input('author'), 120) ?: ($profile['memberName'] ?? 'Local Resident'),
            'postcode' => strtoupper(PortalHelpers::cleanString($request->input('postcode'), 20) ?: ($profile['postcode'] ?? 'TW9 2AQ')),
            'created_at_iso' => now()->toIso8601String(),
            'upvotes' => 1,
            'upvoted' => true,
            'body' => $body,
            'replies' => [],
        ]);

        return response()->json(['discussion' => $post->toApiArray(), 'url' => "/community/{$slug}"], 201);
    }

    public function upvoteDiscussion(string $id): JsonResponse
    {
        $post = Discussion::find($id);
        if (! $post) {
            return response()->json(['error' => 'Discussion not found.'], 404);
        }
        $post->upvoted = ! $post->upvoted;
        $post->upvotes = max(0, $post->upvotes + ($post->upvoted ? 1 : -1));
        $post->save();

        return response()->json(['discussion' => $post->toApiArray()]);
    }

    public function replyDiscussion(Request $request, string $id): JsonResponse
    {
        $post = Discussion::find($id);
        if (! $post) {
            return response()->json(['error' => 'Discussion not found.'], 404);
        }
        $body = PortalHelpers::cleanString($request->input('body'), 1000);
        if ($body === '') {
            return response()->json(['error' => 'Reply text is required.'], 400);
        }
        $profile = PortalSetting::getJson('profile', []) ?: [];
        $replies = $post->replies ?? [];
        $replies[] = [
            'id' => PortalHelpers::makeId('rep'),
            'author' => PortalHelpers::cleanString($request->input('author'), 120) ?: ($profile['memberName'] ?? 'Local Resident'),
            'postcode' => strtoupper($profile['postcode'] ?? 'TW9 2AQ'),
            'body' => $body,
            'createdAt' => now()->toIso8601String(),
        ];
        $post->replies = $replies;
        $post->save();

        return response()->json(['discussion' => $post->toApiArray()], 201);
    }

    public function storeGuide(Request $request): JsonResponse
    {
        $title = PortalHelpers::cleanString($request->input('title'), 220);
        if ($title === '') {
            return response()->json(['error' => 'Guide title is required.'], 400);
        }
        $slug = PortalHelpers::uniqueSlug(ContentGuide::class, PortalHelpers::cleanString($request->input('slug') ?: $title, 160));
        $profile = PortalSetting::getJson('profile', []) ?: [];

        $guide = ContentGuide::create([
            'id' => PortalHelpers::makeId('guide'),
            'slug' => $slug,
            'title' => $title,
            'category' => PortalHelpers::cleanString($request->input('category', 'Bills & Energy'), 80),
            'audience' => in_array($request->input('audience'), ['homeowner', 'tenant', 'both'], true) ? $request->input('audience') : 'both',
            'region' => PortalHelpers::cleanString($request->input('region', $profile['town'] ?? 'UK Wide'), 120),
            'read_time' => PortalHelpers::cleanString($request->input('readTime', '5 min read'), 32),
            'updated_at_iso' => now()->toDateString(),
            'author' => PortalHelpers::cleanString($request->input('author'), 120) ?: ($profile['memberName'] ?? 'Home365AI Editorial'),
            'meta_description' => PortalHelpers::cleanString($request->input('metaDescription', $title), 320),
            'quick_answer' => PortalHelpers::cleanString($request->input('quickAnswer', ''), 500),
            'key_facts' => is_array($request->input('keyFacts')) ? $request->input('keyFacts') : [],
            'sections' => is_array($request->input('sections')) ? $request->input('sections') : [],
            'faqs' => is_array($request->input('faqs')) ? $request->input('faqs') : [],
        ]);

        return response()->json(['guide' => $guide->toApiArray(), 'url' => "/guides/{$slug}"], 201);
    }
}
