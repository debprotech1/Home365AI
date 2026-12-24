<?php

namespace App\Http\Controllers;

use App\Models\AgentRule;
use App\Services\ConciergeAgentService;
use App\Services\PortalHelpers;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ConciergeAgentController extends Controller
{
    public function run(Request $request, ConciergeAgentService $agent): JsonResponse
    {
        $prompt = PortalHelpers::cleanString($request->input('prompt', 'Household status briefing'), 400);
        $missionId = $request->input('missionId') ? PortalHelpers::cleanString($request->input('missionId'), 64) : null;
        $run = $agent->execute($prompt, $missionId, 'interactive');

        return response()->json(['run' => $run->toApiArray()], 201);
    }

    public function toggleRule(Request $request, string $id): JsonResponse
    {
        $rule = AgentRule::find($id);
        if (! $rule) {
            return response()->json(['error' => 'Automation rule not found.'], 404);
        }
        $rule->enabled = $request->has('enabled') ? (bool) $request->input('enabled') : ! $rule->enabled;
        $rule->save();

        return response()->json(['rule' => $rule->toApiArray()]);
    }

    public function autopilot(ConciergeAgentService $agent): JsonResponse
    {
        $activeRules = AgentRule::where('enabled', true)->get();
        $runs = [];
        foreach ($activeRules as $rule) {
            $runs[] = $agent->execute($rule->name, $rule->mission_id, 'autopilot')->toApiArray();
        }

        return response()->json([
            'executedCount' => count($runs),
            'runs' => $runs,
        ]);
    }
}
