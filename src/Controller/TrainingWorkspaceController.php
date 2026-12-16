<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Users;
use App\Repository\TrainingWorkspaceRepository;
use App\Service\TrainingLoadEvidence;
use DateTimeImmutable;
use InvalidArgumentException;
use JsonException;
use LengthException;
use OutOfBoundsException;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

use function array_column;
use function array_diff;
use function array_fill_keys;
use function array_filter;
use function array_intersect;
use function array_is_list;
use function array_key_exists;
use function array_keys;
use function array_map;
use function array_unique;
use function array_values;
use function count;
use function explode;
use function in_array;
use function is_array;
use function is_bool;
use function is_float;
use function is_int;
use function is_string;
use function json_decode;
use function mb_strlen;
use function preg_match;
use function serialize;
use function strlen;
use function trim;

use const JSON_THROW_ON_ERROR;

#[AsController]
final class TrainingWorkspaceController
{
    private const array GUIDE_GOALS = ['activity', 'weight', 'weight-loss', 'weight-gain', 'stretch', 'strength', 'endurance', 'mobility', 'custom'];

    public function __construct(private readonly TrainingWorkspaceRepository $repository)
    {
    }

    #[Route(path: '/api/training-workspace/guidance', name: 'training_workspace_guidance', methods: ['GET'])]
    public function guidance(): JsonResponse
    {
        $choices = array_filter($this->repository->catalog(), static fn (array $exercise): bool => $exercise['selectable'] && ($exercise['beginnerGoal'] !== null || array_intersect(['Dehnung', 'Dehnen'], explode(', ', $exercise['style'])) !== []));

        return new JsonResponse(array_values($choices));
    }

    #[Route(path: '/api/training-workspace/demo', name: 'training_workspace_demo', methods: ['GET', 'PUT', 'DELETE'])]
    #[Route(path: '/api/training-workspace/demo/aktiv', name: 'training_workspace_demo_active', defaults: ['running' => true], methods: ['GET', 'PUT', 'DELETE'])]
    public function demo(Request $request, bool $running = false): JsonResponse
    {
        $key = $running ? 'training_guest_workout' : 'training_example_result';
        if ($request->isMethod('PUT')) {
            if ($request->getContentTypeFormat() !== 'json' || strlen($request->getContent()) > 262144) {
                return new JsonResponse(null, 422);
            }

            try {
                $result = $request->toArray();
            } catch (\Symfony\Component\HttpFoundation\Exception\JsonException) {
                return new JsonResponse(null, 422);
            }

            if (
                ! $this->isSession($result, ! $running) || ! $this->matchesDeviceSettings($result)
                || (array_key_exists('guestGuidance', $result) && ! $this->isGuidance($result['guestGuidance']))
                || (isset($result['guestIntervalStartedAt']) && (! $running || ! $this->integer($result['guestIntervalStartedAt'], $result['startedAt'], 4102444800000)))
            ) {
                return new JsonResponse(null, 422);
            }

            $request->getSession()->set($key, $result);
            if (! $running) {
                $request->getSession()->remove('training_guest_workout');
            }
        } elseif ($request->isMethod('DELETE')) {
            $request->getSession()->remove($key);
        }

        $data = ['result' => $request->getSession()->get($key)];
        if ($running && $request->isMethod('GET')) {
            $data['completed'] = $request->getSession()->get('training_example_result');
        }

        $response = new JsonResponse($data);
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }

    #[Route(path: '/api/training-workspace/starters', name: 'training_workspace_starters', methods: ['GET'])]
    public function starters(): JsonResponse
    {
        return new JsonResponse($this->repository->starters());
    }

    #[Route(path: '/api/training-workspace/catalog', name: 'training_workspace_catalog', methods: ['GET'])]
    public function catalog(): JsonResponse
    {
        return new JsonResponse($this->repository->catalog());
    }

    #[Route(path: '/api/training-workspace/catalog/{id}/muscles', name: 'training_workspace_exercise_muscles', requirements: ['id' => '\d+'], methods: ['GET'])]
    public function exerciseMuscles(int $id): JsonResponse
    {
        return new JsonResponse($this->repository->muscleProfiles($id)[$id] ?? []);
    }

    #[Route(path: '/api/training-workspace/devices/{id}/exercises', name: 'training_workspace_device_exercises', requirements: ['id' => '\d+'], methods: ['GET'])]
    public function deviceExercises(int $id): JsonResponse
    {
        return new JsonResponse($this->repository->exercisesForDevice($id));
    }

    #[Route(path: '/api/training-workspace/muscles/{id}', name: 'training_workspace_muscle', requirements: ['id' => '\d+'], methods: ['GET'])]
    public function muscle(int $id): JsonResponse
    {
        $muscle = $this->repository->muscle($id);

        return new JsonResponse($muscle, $muscle === null ? 404 : 200);
    }

    #[IsGranted('ROLE_ADMIN')]
    #[Route(
        path: '/api/training-workspace/catalog/{id}/muscles/{muscle}',
        name: 'training_workspace_edit_muscle_load',
        requirements: ['id' => '\d+', 'muscle' => '\d+'],
        methods: ['PUT', 'DELETE']
    )]
    public function editMuscleLoad(Request $request, int $id, int $muscle, #[CurrentUser]
    Users $admin): JsonResponse
    {
        $value = null;
        if ($request->isMethod('PUT')) {
            try {
                $input = json_decode($request->getContent(), true, 4, JSON_THROW_ON_ERROR);
            } catch (JsonException) {
                return new JsonResponse(['message' => 'Die Beanspruchung konnte nicht gelesen werden.'], 422);
            }

            $values = ['stabilizing' => 2, 'assisting' => 3, 'primary' => 5];
            $level = is_array($input) ? ($input['level'] ?? null) : null;
            if (! is_string($level) || ! isset($values[$level])) {
                return new JsonResponse(['message' => 'Wähle eine gültige Beanspruchungsstufe.'], 422);
            }

            $value = $values[$level];
        }

        if (! $this->repository->changeMuscleLoad($admin->getId()->toString(), $id, $muscle, $value)) {
            return new JsonResponse(['message' => 'Übung oder Muskel wurde nicht gefunden.'], 404);
        }

        return $this->exerciseMuscles($id);
    }

    #[Route(path: '/api/training-workspace/goals/{goal}/sensors', name: 'training_workspace_sensors', requirements: ['goal' => '[a-z0-9-]{1,64}'], methods: ['GET', 'PUT'])]
    public function sensors(Request $request, string $goal, #[CurrentUser]
    Users|null $user): JsonResponse
    {
        if ($user === null) {
            return new JsonResponse(null, 401);
        }

        $owner = $user->getId()->toString();
        if ($request->isMethod('GET')) {
            $activities = $this->repository->sensorActivities($owner, $goal);

            return new JsonResponse($activities, $activities === null ? 404 : 200, ['Cache-Control' => 'no-store']);
        }

        $raw = $request->getContent();
        if (strlen($raw) > 48_000_000) {
            return new JsonResponse(['message' => 'Diese Sensoranfrage ist zu groß. Importiere die Aktivitäten einzeln.'], 413);
        }

        try {
            $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return new JsonResponse(null, 422);
        }

        $revision = $input['revision'] ?? null;
        $updates = $input['updates'] ?? null;
        $removed = $input['removed'] ?? null;
        if (
            ! is_string($revision) || preg_match('/^[a-f0-9]{64}$/D', $revision) !== 1
            || ! $this->validSensorActivities($updates) || ! is_array($removed) || ! array_is_list($removed) || count($removed) > 512
        ) {
            return new JsonResponse(null, 422);
        }

        $seen = array_fill_keys(array_column($updates, 'id'), true);
        foreach ($removed as $id) {
            if (! is_string($id) || preg_match('/^[a-f0-9]{64}$/D', $id) !== 1 || isset($seen[$id])) {
                return new JsonResponse(null, 422);
            }

            $seen[$id] = true;
        }

        try {
            $next = $this->repository->saveSensorActivities($owner, $goal, $revision, $updates, $removed);
        } catch (OutOfBoundsException) {
            return new JsonResponse(null, 404);
        } catch (LengthException) {
            return new JsonResponse(['message' => 'Das Speicherlimit für Sensordaten ist erreicht.'], 422);
        }

        return $next === null ? new JsonResponse(null, 409) : new JsonResponse(['revision' => $next]);
    }

    #[Route(path: '/api/training-workspace/load-evidence', name: 'training_workspace_load_evidence', methods: ['GET'])]
    public function loadEvidence(TrainingLoadEvidence $evidence, #[CurrentUser]
    Users|null $user): JsonResponse
    {
        if ($user === null) {
            return new JsonResponse(null, 401);
        }

        $document = $this->repository->load($user->getId()->toString())['document'];

        return new JsonResponse(
            $evidence->summarize($document['history'], $this->repository->catalog(), $document['calendarVersions'] ?? []),
            headers: ['Cache-Control' => 'no-store']
        );
    }

    #[Route(path: '/api/training-workspace', name: 'training_workspace_read', methods: ['GET'])]
    public function read(#[CurrentUser]
    Users|null $user): JsonResponse
    {
        if ($user === null) {
            return new JsonResponse(null, 401);
        }

        $owner = $user->getId()->toString();

        return $this->response($user, $this->repository->load($owner));
    }

    #[Route(path: '/api/training-workspace', name: 'training_workspace_write', methods: ['PUT'])]
    public function write(Request $request, #[CurrentUser]
    Users|null $user): JsonResponse
    {
        if ($user === null) {
            return new JsonResponse(null, 401);
        }

        $raw = $request->getContent();
        if (strlen($raw) > 4_000_000) {
            return new JsonResponse(['message' => 'Der Trainingsstand ist zu groß.'], 413);
        }

        try {
            $input = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return new JsonResponse(['message' => 'Die Trainingsdaten konnten nicht gelesen werden.'], 422);
        }

        $revision = $input['revision'] ?? null;
        $document = $input['document'] ?? null;
        if (! is_int($revision) || $revision < 0 || ! is_array($document) || ! $this->isDocument($document)) {
            return new JsonResponse(['message' => 'Die Trainingsdaten sind unvollständig.'], 422);
        }

        $owner = $user->getId()->toString();
        if (! $this->matchesDeviceSettings($document, $owner)) {
            return new JsonResponse(['message' => 'Prüfe die eingetragenen Geräteeinstellungen.'], 422);
        }

        try {
            $saved = $this->repository->save($owner, $revision, $document);
        } catch (InvalidArgumentException $exception) {
            return new JsonResponse(['message' => $exception->getMessage()], 422);
        }

        if (! $saved) {
            return $this->response($user, $this->repository->load($owner), 409);
        }

        return $this->response($user, ['revision' => $revision + 1, 'document' => $document]);
    }

    /** @param array<string, mixed> $document */
    private function isDocument(array $document): bool
    {
        if (
            ! is_array($document['plan'] ?? null) || ! $this->isUnit($document['plan'])
            || ! is_array($document['programs'] ?? null) || ! array_is_list($document['programs'])
            || ! is_array($document['history'] ?? null) || ! array_is_list($document['history'])
            || ! is_int($document['weeklyGoal'] ?? null)
            || $document['weeklyGoal'] < 0 || $document['weeklyGoal'] > 7
            || (! is_string($document['activeProgramId'] ?? null) && ($document['activeProgramId'] ?? null) !== null)
            || ! array_key_exists('activeProgramId', $document) || ! array_key_exists('session', $document)
        ) {
            return false;
        }

        if (isset($document['guidance']) && ! $this->isGuidance($document['guidance'])) {
            return false;
        }

        if (array_key_exists('performanceGoals', $document) && ! $this->validPerformanceGoals($document['performanceGoals'])) {
            return false;
        }

        if (array_key_exists('calendarVersions', $document) && ! $this->validCalendarVersions($document['calendarVersions'])) {
            return false;
        }

        $keys = ['draft' => true];
        $programIds = [];
        foreach ($document['programs'] as $program) {
            if (
                ! is_array($program) || ! $this->isKey($program['id'] ?? null) || isset($keys[$program['id']])
                || ! $this->isName($program['name'] ?? null)
                || (isset($program['prescriptionGoal']) && (
                    ! is_string($program['prescriptionGoal']) || preg_match('/^[a-z][a-z0-9-]{0,31}$/D', $program['prescriptionGoal']) !== 1
                ))
                || (isset($program['objective']) && ! $this->performanceText($program['objective'], 120, true))
                || ! in_array($program['type'] ?? null, ['standard', 'split'], true)
                || ! is_array($program['units'] ?? null) || ! array_is_list($program['units'])
                || ($program['type'] === 'standard' && count($program['units']) !== 1)
                || (array_key_exists('block', $program) && ! $this->isTrainingBlock($program['block']))
            ) {
                return false;
            }

            $keys[$program['id']] = true;
            $programIds[$program['id']] = true;
            foreach ($program['units'] as $unit) {
                if (
                    ! is_array($unit) || ! $this->isUnit($unit) || ! $this->isKey($unit['id'] ?? null)
                    || ! is_array($unit['days'] ?? null) || ! array_is_list($unit['days'])
                    || count($unit['days']) > 7 || in_array(false, array_map(static fn ($day): bool => is_int($day) && $day >= 0 && $day <= 6, $unit['days']), true)
                    || ($program['type'] === 'split' && isset($keys[$unit['id']]))
                ) {
                    return false;
                }

                $keys[$unit['id']] = true;
            }
        }

        if ($document['activeProgramId'] !== null && ! isset($programIds[$document['activeProgramId']])) {
            return false;
        }

        if (($document['session'] ?? null) !== null && ! $this->isSession($document['session'], false)) {
            return false;
        }

        $started = isset($document['session']) ? [$document['session']['startedAt'] => true] : [];
        foreach ($document['history'] as $entry) {
            if (! $this->isSession($entry, true) || isset($started[$entry['startedAt']])) {
                return false;
            }

            $started[$entry['startedAt']] = true;
        }

        return true;
    }

    private function isGuidance(mixed $guidance): bool
    {
        if (
            ! is_array($guidance) || ! in_array($guidance['goal'] ?? null, self::GUIDE_GOALS, true)
            || (($guidance['goal'] ?? null) === 'custom' && (
                ! $this->performanceText($guidance['objective'] ?? null, 80)
                || ! in_array($guidance['focus'] ?? null, ['activity', 'stretch', 'strength', 'endurance', 'mobility', 'self'], true)
            ))
            || ! in_array($guidance['minutes'] ?? null, [5, 10, 15, 20, 30, 45, 60], true)
            || ! is_array($guidance['equipment'] ?? null) || ! array_is_list($guidance['equipment'])
            || count($guidance['equipment']) > 20 || ! in_array($guidance['experience'] ?? null, ['first', 'returning'], true)
            || (isset($guidance['place']) && ! in_array($guidance['place'], ['home', 'outdoors', 'gym'], true))
        ) {
            return false;
        }

        $choices = $guidance['choices'] ?? [];
        if (! is_array($choices) || count($choices) > 20) {
            return false;
        }

        foreach ($choices as $source => $target) {
            if (
                ! is_string($source) || ! preg_match('/^catalog-\d+$/D', $source)
                || (! is_string($target) || ($target !== 'skip' && ! preg_match('/^catalog-\d+$/D', $target)))
            ) {
                return false;
            }
        }

        foreach ($guidance['equipment'] as $device) {
            if (! $this->isName($device)) {
                return false;
            }
        }

        return true;
    }

    private function isTrainingBlock(mixed $block): bool
    {
        if (
            ! is_array($block) || ! $this->isTrainingDate($block['start'] ?? null)
            || ! is_array($block['weeks'] ?? null) || ! array_is_list($block['weeks'])
            || count($block['weeks']) < 2
            || count($block['weeks']) * 7 - 1 > (new DateTimeImmutable($block['start']))->diff(new DateTimeImmutable('2100-01-01'))->days
        ) {
            return false;
        }

        foreach ($block['weeks'] as $week) {
            if (! is_array($week) || ! is_array($week['units'] ?? null) || ! array_is_list($week['units']) || ! $week['units']) {
                return false;
            }

            $seen = [];
            foreach ($week['units'] as $unit) {
                if (
                    ! is_array($unit) || ! $this->isKey($unit['id'] ?? null) || isset($seen[$unit['id']])
                    || ! $this->isUnit($unit) || ! is_array($unit['days'] ?? null) || ! array_is_list($unit['days'])
                    || count($unit['days']) > 7 || in_array(false, array_map(static fn ($day): bool => is_int($day) && $day >= 0 && $day <= 6, $unit['days']), true)
                    || count(array_unique($unit['days'])) !== count($unit['days']) || ($unit['days'] && ! $unit['items'])
                ) {
                    return false;
                }

                $seen[$unit['id']] = true;
            }
        }

        return true;
    }

    private function validCalendarVersions(mixed $versions): bool
    {
        if (! is_array($versions) || ! array_is_list($versions)) {
            return false;
        }

        $previous = '';
        foreach ($versions as $version) {
            if (
                ! is_array($version) || ! $this->isTrainingDate($version['from'] ?? null)
                || $version['from'] <= $previous || ! array_key_exists('programId', $version)
                || ! is_array($version['units'] ?? null) || ! array_is_list($version['units'])
                || ($version['programId'] === null ? $version['units'] !== [] : (
                    ! $this->isKey($version['programId']) || ! $this->isName($version['programName'] ?? null)
                ))
            ) {
                return false;
            }

            $previous = $version['from'];
            $seen = [];
            foreach ($version['units'] as $unit) {
                if (
                    ! is_array($unit) || ! $this->isKey($unit['id'] ?? null) || isset($seen[$unit['id']])
                    || ! $this->isUnit($unit) || ! is_array($unit['days'] ?? null) || ! array_is_list($unit['days'])
                    || count($unit['days']) > 7 || in_array(false, array_map(static fn ($day): bool => is_int($day) && $day >= 0 && $day <= 6, $unit['days']), true)
                ) {
                    return false;
                }

                $seen[$unit['id']] = true;
            }
        }

        return true;
    }

    private function isTrainingDate(mixed $value): bool
    {
        return is_string($value) && preg_match('/\A\d{4}-\d{2}-\d{2}\z/', $value) === 1
            && $value >= '2000-01-01' && $value <= '2100-01-01'
            && (DateTimeImmutable::createFromFormat('!Y-m-d', $value) ?: null)?->format('Y-m-d') === $value;
    }

    /** @param array<string, mixed> $session */
    private function isBlockOccurrence(array $session): bool
    {
        if (! array_key_exists('scheduledFor', $session) && ! array_key_exists('blockStart', $session)) {
            return ! array_key_exists('plannedItems', $session)
                || (is_array($session['plannedItems']) && $this->isUnit(['name' => $session['name'], 'items' => $session['plannedItems']]));
        }

        return $this->isKey($session['programId'] ?? null) && $this->isKey($session['unitId'] ?? null)
            && $this->isTrainingDate($session['blockStart'] ?? null) && $this->isTrainingDate($session['scheduledFor'] ?? null)
            && (! isset($session['blockName']) || $this->isName($session['blockName']))
            && is_array($session['plannedItems'] ?? null) && $session['plannedItems']
            && $this->isUnit(['name' => $session['name'], 'items' => $session['plannedItems']])
            && $session['blockStart'] <= $session['scheduledFor'];
    }

    private function isKey(mixed $value): bool
    {
        return is_string($value) && preg_match('/\A[a-z0-9-]{1,64}\z/', $value) === 1;
    }

    private function isName(mixed $value): bool
    {
        return is_string($value) && mb_strlen($value) <= 250;
    }

    /** @param array<string, mixed> $unit */
    private function isUnit(array $unit): bool
    {
        if (
            ! $this->isName($unit['name'] ?? null) || ! is_array($unit['items'] ?? null)
            || (isset($unit['trainingArea']) && ! $this->performanceText($unit['trainingArea'], 120, false))
            || ! array_is_list($unit['items']) || count($unit['items']) > 150
        ) {
            return false;
        }

        $seen = [];
        foreach ($unit['items'] as $item) {
            if (
                ! is_array($item) || ! $this->isName($item['name'] ?? null) || ! $this->isKey($item['id'] ?? null)
                || isset($seen[$item['id']]) || ! $this->integer($item['sets'] ?? null, 1, 30)
                || ! $this->isTrainingMeasure($item, ($item['duration'] ?? null) !== null)
                || ! $this->integer($item['rest'] ?? null, 0, 3600)
                || ! $this->isWeight($item['weight'] ?? null)
                || (isset($item['lift']) && ! $this->integer($item['lift'], 0, 120))
                || (isset($item['hold']) && ! $this->integer($item['hold'], 0, 120))
                || (isset($item['lower']) && ! $this->integer($item['lower'], 0, 120))
                || ! $this->validDeviceMeasurements($item['deviceTargets'] ?? [])
                || (isset($item['trainingPurpose']) && ! $this->performanceText($item['trainingPurpose'], 160, true))
            ) {
                return false;
            }

            $seen[$item['id']] = true;
        }

        return true;
    }

    private function isSession(mixed $session, bool $finished): bool
    {
        $recordedStop = ($session['feedback'] ?? null) === 'stopped' && ($session['incomplete'] ?? null) === true;
        if (
            ! is_array($session) || ! $this->isUnit($session) || ! $session['items']
            || ! $this->integer($session['startedAt'] ?? null, 1, 4102444800000)
            || ! is_array($session['logs'] ?? null) || ! array_is_list($session['logs'])
            || ! is_array($session['skipped'] ?? null) || ! array_is_list($session['skipped'])
            || ($finished && ((! $session['logs'] && ! $session['skipped'] && ! $recordedStop && (($session['guided'] ?? false) !== true || ($session['feedback'] ?? null) === null)) || ! $this->integer($session['finishedAt'] ?? null, $session['startedAt'], 4102444800000)))
            || (isset($session['programName']) && ! $this->isName($session['programName']))
            || (isset($session['programObjective']) && ! $this->performanceText($session['programObjective'], 120, true))
            || (isset($session['guided']) && ! is_bool($session['guided']))
            || (($session['guidanceGoal'] ?? null) === 'custom' && (
                ! $this->performanceText($session['guidanceObjective'] ?? null, 80)
                || ! in_array($session['guidanceFocus'] ?? null, ['activity', 'stretch', 'strength', 'endurance', 'mobility', 'self'], true)
            ))
            || (isset($session['guidanceGoal']) && ! in_array($session['guidanceGoal'], self::GUIDE_GOALS, true))
            || (isset($session['feedback']) && ! in_array($session['feedback'], ['good', 'hard', 'unsure', 'stopped'], true))
            || (isset($session['feedbackExercise']) && ! in_array($session['feedbackExercise'], array_column($session['items'], 'id'), true))
            || (! $finished && isset($session['finishedAt']))
            || ! $this->isBlockOccurrence($session)
        ) {
            return false;
        }

        $slots = [];
        foreach ($session['items'] as $index => $item) {
            for ($position = 1; $position <= $item['sets']; ++$position) {
                $slots[$index . ':' . $position] = ($item['duration'] ?? null) !== null;
            }
        }

        foreach ($session['skipped'] as $slot) {
            if (! is_string($slot) || ! isset($slots[$slot])) {
                return false;
            }

            unset($slots[$slot]);
        }

        foreach ($session['logs'] as $log) {
            $slot = is_array($log) ? ($log['slot'] ?? null) : null;
            if (
                ! is_string($slot) || ! isset($slots[$slot]) || ! $this->isTrainingMeasure($log, $slots[$slot])
                || ! $this->validTreadmillPhases($log['treadmillPhases'] ?? [], $log['duration'] ?? null)
                || ! $this->validDeviceMeasurements($log['deviceMeasurements'] ?? [])
                || ! $this->validSetAnalysis($log['analysis'] ?? null, $slots[$slot])
                || ! $this->isWeight($log['weight'] ?? null)
                || (($log['effort'] ?? null) !== null && ! $this->integer($log['effort'], 1, 10))
            ) {
                return false;
            }

            unset($slots[$slot]);
        }

        return true;
    }

    private function validPerformanceGoals(mixed $goals): bool
    {
        if (! is_array($goals) || ! array_is_list($goals)) {
            return false;
        }

        $disciplines = [
            'run' => ['time', 'speed', 'speedAtPulse', 'speedAtEffort', 'heartRate', 'fade'],
            'cycle' => ['power', 'relativePower', 'fade', 'heartRate'],
            'endurance' => ['time', 'speed', 'speedAtPulse', 'speedAtEffort', 'power', 'relativePower', 'fade', 'heartRate'],
            'strength' => ['load', 'estimatedMax', 'reps', 'relativeLoad'],
            'muscle' => ['size', 'bodyWeight'],
            'wellbeing' => ['bodyWeight', 'hold', 'reps'],
            'skill' => ['hold', 'reps', 'success', 'assistance'],
            'street' => ['load', 'relativeLoad', 'reps'],
        ];
        $seen = [];
        foreach ($goals as $goal) {
            if (
                ! is_array($goal) || ! $this->isKey($goal['id'] ?? null)
                || isset($seen[$goal['id']])
                || ! is_string($goal['discipline'] ?? null)
                || ! isset($disciplines[$goal['discipline']])
                || ! in_array($goal['metric'] ?? null, [...$disciplines[$goal['discipline']], 'custom'], true)
                || (($goal['metric'] ?? null) === 'custom' && (
                    ! $this->performanceText($goal['customLabel'] ?? null, 60)
                    || ! $this->performanceText($goal['customUnit'] ?? null, 20)
                    || ! in_array($goal['customDirection'] ?? null, [-1, 0, 1], true)
                ))
                || (isset($goal['measurementSource']) && ($goal['metric'] !== 'bodyWeight'
                    || ! in_array($goal['measurementSource'], ['profile', 'reference'], true)))
                || (isset($goal['weightDirection']) && ($goal['metric'] !== 'bodyWeight'
                    || ! in_array($goal['weightDirection'], [-1, 0, 1], true)))
                || ! $this->performanceText($goal['name'] ?? null, 100)
                || (isset($goal['programId']) && ! $this->isKey($goal['programId']))
                || (isset($goal['programName']) && ! $this->isName($goal['programName']))
                || (isset($goal['programObjective']) && ! $this->performanceText($goal['programObjective'], 120, true))
                || ! $this->performanceText($goal['protocol'] ?? null, 240)
                || (($goal['tolerance'] ?? null) !== null && ! $this->performanceNumber($goal['tolerance'], 0.01, 10000))
                || (($goal['target'] ?? null) !== null && ! $this->performanceNumber($goal['target'], -1000000, 1000000))
                || (isset($goal['validForDays']) && (! is_int($goal['validForDays']) || $goal['validForDays'] < 1 || $goal['validForDays'] > 365))
                || ! $this->validPerformanceRanges($goal['ranges'] ?? [])
                || ! $this->validProtocolVersions($goal['protocolVersions'] ?? [], $goal['protocol'])
                || ! $this->validHealthCheckIn($goal['checkIn'] ?? null)
                || ! $this->validHealthCheckIns($goal['checkIns'] ?? [])
                || ! $this->validSensorActivities($goal['sensorActivities'] ?? [])
                || ! $this->validPerformanceExerciseIds($goal['exerciseIds'] ?? [])
                || ($goal['discipline'] === 'endurance' && ($goal['exerciseIds'] ?? []) === [])
                || ! in_array($goal['enduranceMeasure'] ?? 'speed', ['speed', 'power'], true)
                || ! $this->validIntensityZones($goal['discipline'], $goal['zones'] ?? null)
                || ! $this->validBlockReview($goal['review'] ?? null)
                || ! $this->validReviewHistory($goal['reviewHistory'] ?? [])
                || ! is_array($goal['records'] ?? null) || ! array_is_list($goal['records'])
                || ! $this->validPerformanceRecords($goal['metric'], $goal['discipline'], $goal['records'], count($goal['protocolVersions'] ?? []) ?: 1)
            ) {
                return false;
            }

            $seen[$goal['id']] = true;
        }

        return true;
    }

    private function validPerformanceExerciseIds(mixed $ids): bool
    {
        if (! is_array($ids) || ! array_is_list($ids)) {
            return false;
        }

        $seen = [];
        foreach ($ids as $id) {
            if (! $this->isKey($id) || isset($seen[$id])) {
                return false;
            }

            $seen[$id] = true;
        }

        return true;
    }

    private function validIntensityZones(string $discipline, mixed $zones): bool
    {
        if ($zones === null) {
            return true;
        }

        $limits = match ($discipline) {
            'run' => ['heartRate' => 300, 'speed' => 100],
            'cycle' => ['heartRate' => 300, 'power' => 3000],
            'endurance' => ['heartRate' => 300, 'speed' => 100, 'power' => 3000],
            default => [],
        };
        if (
            ! is_array($zones) || ! is_string($zones['metric'] ?? null) || ! isset($limits[$zones['metric']])
            || ! is_array($zones['limits'] ?? null) || ! array_is_list($zones['limits']) || count($zones['limits']) !== 4
        ) {
            return false;
        }

        $previous = 0;
        foreach ($zones['limits'] as $limit) {
            if (! $this->performanceNumber($limit, 0.01, $limits[$zones['metric']]) || $limit <= $previous) {
                return false;
            }

            $previous = $limit;
        }

        return true;
    }

    private function validReviewHistory(mixed $history): bool
    {
        if (! is_array($history) || ! array_is_list($history)) {
            return false;
        }

        foreach ($history as $review) {
            if ($review === null || ! $this->validBlockReview($review)) {
                return false;
            }
        }

        return true;
    }

    private function validBlockReview(mixed $review): bool
    {
        if ($review === null) {
            return true;
        }

        return is_array($review)
            && $this->isKey($review['baselineId'] ?? null)
            && (($review['followUpId'] ?? null) === null || $this->isKey($review['followUpId']))
            && (($review['relatedId'] ?? '') === '' || $this->isKey($review['relatedId'] ?? null))
            && is_string($review['focus'] ?? null) && preg_match('/^[a-z0-9:-]{1,64}$/D', $review['focus']) === 1
            && $this->isTrainingDate($review['from'] ?? null)
            && $this->isTrainingDate($review['to'] ?? null) && $review['from'] < $review['to']
            && $this->performanceNumber($review['target'] ?? null, 1, 1000000)
            && (($review['maxReserve'] ?? null) === null || $this->integer($review['maxReserve'], 0, 30))
            && (($review['zone'] ?? null) === null || ($this->integer($review['zone'], 1, 5)
                && isset($review['zoneSettings']) && $this->validIntensityZones($review['focus'], $review['zoneSettings'])))
            && $this->validPerformanceExerciseIds($review['exerciseIds'] ?? [])
            && $this->performanceText($review['observation'] ?? null, 240)
            && $this->performanceText($review['change'] ?? null, 240);
    }

    private function validProtocolVersions(mixed $versions, string $protocol): bool
    {
        if (! is_array($versions) || ! array_is_list($versions)) {
            return false;
        }

        foreach ($versions as $index => $entry) {
            if (
                ! is_array($entry) || ($entry['version'] ?? null) !== $index + 1
                || ! $this->performanceText($entry['text'] ?? null, 240)
                || (($entry['at'] ?? null) === null ? $index !== 0 : ! $this->integer($entry['at'], 1, 4102444800000))
            ) {
                return false;
            }
        }

        return $versions === [] || $versions[count($versions) - 1]['text'] === $protocol;
    }

    private function validHealthStatus(mixed $status): bool
    {
        return in_array($status, ['clear', 'symptoms', 'illness', 'stopped', 'warning', 'cleared'], true);
    }

    private function validHealthCheckIn(mixed $entry): bool
    {
        return $entry === null || (is_array($entry) && $this->integer($entry['date'] ?? null, 1, 4102444800000)
            && $this->validHealthStatus($entry['status'] ?? null));
    }

    private function validHealthCheckIns(mixed $entries): bool
    {
        if (! is_array($entries) || ! array_is_list($entries)) {
            return false;
        }

        foreach ($entries as $entry) {
            if ($entry === null || ! $this->validHealthCheckIn($entry)) {
                return false;
            }
        }

        return true;
    }

    private function validSensorActivities(mixed $activities): bool
    {
        if (! is_array($activities) || ! array_is_list($activities)) {
            return false;
        }

        $ids = [];
        foreach ($activities as $activity) {
            if (
                ! is_array($activity) || ! is_string($activity['id'] ?? null)
                || preg_match('/^[a-f0-9]{64}$/D', $activity['id']) !== 1 || isset($ids[$activity['id']])
                || ! in_array($activity['source'] ?? null, ['fit', 'tcx'], true)
                || ! $this->performanceText($activity['name'] ?? null, 120)
                || ! $this->validSensorSamples($activity['samples'] ?? null)
                || ! $this->validSensorSegments($activity['segments'] ?? null)
                || ! $this->validSensorPauses($activity['pauses'] ?? [])
            ) {
                return false;
            }

            $ids[$activity['id']] = true;
        }

        return true;
    }

    private function validSensorSamples(mixed $samples): bool
    {
        if (! is_array($samples) || ! array_is_list($samples) || $samples === []) {
            return false;
        }

        $previous = 0;
        foreach ($samples as $sample) {
            if (
                ! is_array($sample) || ! array_is_list($sample) || count($sample) !== 4
                || ! $this->integer($sample[0], $previous + 1, 4102444800000)
            ) {
                return false;
            }

            foreach ([1 => 300, 2 => 3000, 3 => 300] as $index => $maximum) {
                if ($sample[$index] !== null && ! $this->performanceNumber($sample[$index], 0, $maximum)) {
                    return false;
                }
            }

            $previous = $sample[0];
        }

        return true;
    }

    private function validSensorSegments(mixed $segments): bool
    {
        if (! is_array($segments) || ! array_is_list($segments)) {
            return false;
        }

        $previous = 0;
        $maximums = ['heartRate' => 300, 'power' => 3000, 'speed' => 300];
        foreach ($segments as $segment) {
            if (
                ! is_array($segment) || ! $this->integer($segment['start'] ?? null, $previous, 4102444800000)
                || ! $this->integer($segment['end'] ?? null, $segment['start'] + 1, 4102444800000)
                || ! in_array($segment['kind'] ?? null, ['work', 'recovery', 'unspecified'], true)
            ) {
                return false;
            }

            $metric = $segment['metric'] ?? null;
            $min = $segment['min'] ?? null;
            $max = $segment['max'] ?? null;
            if (
                $metric === null ? ($min !== null || $max !== null) : (
                ! is_string($metric) || ! isset($maximums[$metric])
                || ($min !== null && ! $this->performanceNumber($min, 0, $maximums[$metric]))
                || ($max !== null && ! $this->performanceNumber($max, 0, $maximums[$metric]))
                || ($min !== null && $max !== null && $min > $max)
                )
            ) {
                return false;
            }

            $previous = $segment['end'];
        }

        return true;
    }

    private function validSensorPauses(mixed $pauses): bool
    {
        if (! is_array($pauses) || ! array_is_list($pauses)) {
            return false;
        }

        $previous = 0;
        foreach ($pauses as $pause) {
            if (
                ! is_array($pause) || ! array_is_list($pause) || count($pause) !== 2
                || ! $this->integer($pause[0], $previous, 4102444800000)
                || ! $this->integer($pause[1], $pause[0] + 1, 4102444800000)
            ) {
                return false;
            }

            $previous = $pause[1];
        }

        return true;
    }

    private function validPerformanceRanges(mixed $ranges): bool
    {
        if (! is_array($ranges) || ! array_is_list($ranges)) {
            return false;
        }

        $limits = ['result' => [-1000000, 1000000], 'effort' => [1, 10], 'recovery' => [1, 5], 'sleep' => [0, 24]];
        foreach ($ranges as $range) {
            if (! is_array($range) || ! is_string($range['metric'] ?? null) || ! isset($limits[$range['metric']])) {
                return false;
            }

            [$minimum, $maximum] = $limits[$range['metric']];
            unset($limits[$range['metric']]);
            foreach (['minimum', 'idealLow', 'idealHigh', 'maximum'] as $limit) {
                if (! $this->performanceNumber($range[$limit] ?? null, $minimum, $maximum)) {
                    return false;
                }

                $minimum = $range[$limit];
            }
        }

        return true;
    }

    /** @param list<mixed> $records */
    private function validPerformanceRecords(string $metric, string $discipline, array $records, int $versions, bool $isRevision = false): bool
    {
        $fields = match ($metric) {
            'custom' => ['customValue' => 1000000],
            'time', 'speed' => ['seconds' => 86400, 'distance' => 1000000],
            'speedAtPulse' => ['seconds' => 86400, 'distance' => 1000000, 'heartRate' => 300, 'pulseLow' => 300, 'pulseHigh' => 300],
            'speedAtEffort' => ['seconds' => 86400, 'distance' => 1000000, 'steadyEffort' => 10],
            'relativePower' => ['power' => 3000, 'bodyWeight' => 500, 'seconds' => 86400],
            'fade' => ['first' => 10000, 'last' => 10000],
            'estimatedMax' => ['load' => 9999, 'reps' => 1000, 'reserve' => 30],
            'relativeLoad' => ['load' => 9999, 'bodyWeight' => 500],
            'hold' => ['seconds' => 86400],
            'success' => ['valid' => 1000, 'attempts' => 1000],
            'size' => ['size' => 300],
            'heartRate' => ['heartRate' => 300, 'workload' => 3000, 'seconds' => 86400],
            'power' => ['power' => 3000, 'seconds' => 86400],
            'load' => ['load' => 9999],
            'reps' => ['reps' => 1000],
            'bodyWeight', 'assistance' => [$metric => 500],
            default => [],
        };
        $seen = [];
        foreach ($records as $record) {
            if (
                ! is_array($record) || ! $this->isKey($record['id'] ?? null)
                || isset($seen[$record['id']]) || ! $this->integer($record['date'] ?? null, 1, 4102444800000)
                || ! is_array($record['values'] ?? null)
                || array_diff(array_keys($record['values']), array_keys($fields)) !== []
                || (($record['effort'] ?? null) !== null && ! $this->integer($record['effort'], 1, 10))
                || (! is_string($record['block'] ?? '') || mb_strlen($record['block'] ?? '') > 100)
                || ! $this->integer($record['protocolVersion'] ?? 1, 1, $versions)
                || (($record['healthStatus'] ?? null) !== null && ! $this->validHealthStatus($record['healthStatus']))
                || ($isRevision ? isset($record['revisions'])
                    : ! $this->validPerformanceRevisions($record, $metric, $discipline, $versions))
                || ! $this->validSportDetails($record, $discipline)
                || ! in_array($record['side'] ?? '', ['', 'left', 'right'], true)
                || (($record['sleep'] ?? null) !== null && ! $this->performanceNumber($record['sleep'], 0, 24))
                || (($record['recovery'] ?? null) !== null && ! $this->integer($record['recovery'], 1, 5))
            ) {
                return false;
            }

            foreach (['variant' => 120, 'conditions' => 160, 'observation' => 240] as $field => $limit) {
                if (! is_string($record[$field] ?? null) || mb_strlen($record[$field]) > $limit) {
                    return false;
                }
            }

            foreach ($fields as $field => $maximum) {
                if (! $this->performanceNumber($record['values'][$field] ?? null, $field === 'customValue' ? -1000000 : 0, $maximum)) {
                    return false;
                }
            }

            $seen[$record['id']] = true;
        }

        return true;
    }

    /** @param array<string, mixed> $record */
    private function validPerformanceRevisions(array $record, string $metric, string $discipline, int $versions): bool
    {
        $revisions = $record['revisions'] ?? [];
        if (! is_array($revisions) || ! array_is_list($revisions)) {
            return false;
        }

        foreach ($revisions as $revision) {
            if (
                ! is_array($revision) || ! $this->integer($revision['at'] ?? null, 1, 4102444800000)
                || ! is_array($revision['snapshot'] ?? null) || ($revision['snapshot']['id'] ?? null) !== $record['id']
                || ! $this->validPerformanceRecords($metric, $discipline, [$revision['snapshot']], $versions, true)
            ) {
                return false;
            }
        }

        return true;
    }

    /** @param array<string, mixed> $record */
    private function validSportDetails(array $record, string $discipline): bool
    {
        $details = $record['details'] ?? [];
        $extras = $record['extras'] ?? [];
        $sections = $record['sections'] ?? [];
        if (! is_array($details) || ! is_array($extras) || ! is_array($sections) || ! array_is_list($sections)) {
            return false;
        }

        $textFields = ['route', 'surface', 'profile', 'weather', 'standard', 'motion', 'device', 'lever', 'support', 'region', 'phase'];
        foreach ($details as $key => $value) {
            if (! in_array($key, $textFields, true) || ! is_string($value) || mb_strlen($value) > 120) {
                return false;
            }
        }

        $limits = [
            'ascent' => 20000,
            'assistance' => 500,
            'bodyWeight' => 500,
            'attempts' => 1000,
            'valid' => 1000,
            'stage' => 1000,
            'load' => 9999,
            'reserve' => 30,
            'reps' => 1000,
        ];
        foreach ($extras as $key => $value) {
            if (! isset($limits[$key]) || ($value !== null && ! $this->performanceNumber($value, 0, $limits[$key]))) {
                return false;
            }
        }

        $attempts = $record['attemptLog'] ?? [];
        if (! is_array($attempts) || ! array_is_list($attempts) || ($attempts !== [] && ! in_array($discipline, ['skill', 'street'], true))) {
            return false;
        }

        foreach ($attempts as $attempt) {
            if (
                ! is_array($attempt) || ! is_bool($attempt['valid'] ?? null)
                || ! is_string($attempt['phase'] ?? null) || mb_strlen($attempt['phase']) > 120
            ) {
                return false;
            }
        }

        if ($sections !== [] && ! in_array($discipline, ['run', 'cycle', 'endurance'], true)) {
            return false;
        }

        foreach ($sections as $section) {
            $field = match ($discipline) {
                'run' => 'distance',
                'cycle' => 'power',
                default => isset($section['distance']) ? 'distance' : 'power',
            };

            $minimum = $section['targetMin'] ?? null;
            $maximum = $section['targetMax'] ?? null;
            $targetLimit = $field === 'distance' ? 300 : 3000;
            if (
                ! is_array($section)
                || array_diff(array_keys($section), ['seconds', $field, 'kind', 'targetSeconds', 'targetMin', 'targetMax']) !== []
                || ! $this->integer($section['seconds'] ?? null, 1, 86400)
                || ! $this->performanceNumber($section[$field] ?? null, 0, $field === 'distance' ? 1000000 : 3000)
                || ! in_array($section['kind'] ?? 'unspecified', ['work', 'recovery', 'unspecified'], true)
                || (($section['targetSeconds'] ?? null) !== null && ! $this->integer($section['targetSeconds'], 1, 86400))
                || ($minimum !== null && ! $this->performanceNumber($minimum, 0, $targetLimit))
                || ($maximum !== null && ! $this->performanceNumber($maximum, 0, $targetLimit))
                || ($minimum !== null && $maximum !== null && $minimum > $maximum)
            ) {
                return false;
            }
        }

        return true;
    }

    private function performanceText(mixed $value, int $maximum, bool $allowEmpty = false): bool
    {
        return is_string($value) && ($allowEmpty || trim($value) !== '') && mb_strlen($value) <= $maximum;
    }

    private function performanceNumber(mixed $value, float $minimum, float $maximum): bool
    {
        return (is_int($value) || is_float($value)) && $value >= $minimum && $value <= $maximum;
    }

    private function validSetAnalysis(mixed $analysis, bool $timed): bool
    {
        if ($analysis === null) {
            return true;
        }

        if (! is_array($analysis) || ! in_array($analysis['kind'] ?? null, $timed ? ['cardio', 'time'] : ['strength'], true)) {
            return false;
        }

        $limits = match ($analysis['kind']) {
            'cardio' => ['heartRate' => 300, 'power' => 3000, 'ascent' => 20000],
            'strength' => ['reserve' => 30],
            default => [],
        };
        $group = $analysis['group'] ?? null;
        $execution = $analysis['execution'] ?? null;
        if (
            array_diff(array_keys($analysis), ['kind', 'group', 'execution', 'discipline', 'response', 'restBefore', ...array_keys($limits)]) !== []
            || (isset($analysis['discipline']) && ($analysis['kind'] !== 'cardio' || ! in_array($analysis['discipline'], ['run', 'cycle'], true)))
            || ($group !== null && (! is_string($group) || preg_match('/^(?:[a-z-]{1,32}|custom-[a-f0-9]{24})$/D', $group) !== 1))
            || (isset($analysis['restBefore']) && ! $this->integer($analysis['restBefore'], 0, 86400))
            || (isset($analysis['response']) && ! in_array($analysis['response'], ['manageable', 'difficult', 'uncertain'], true))
            || ($execution !== null && (! is_string($execution) || mb_strlen($execution) > 120))
        ) {
            return false;
        }

        foreach ($limits as $field => $maximum) {
            if (isset($analysis[$field]) && ! $this->integer($analysis[$field], 0, $maximum)) {
                return false;
            }
        }

        return true;
    }

    private function validDeviceMeasurements(mixed $values): bool
    {
        if (! is_array($values) || count($values) > 40) {
            return false;
        }

        foreach ($values as $key => $value) {
            if (
                ! is_string($key) || ! preg_match('/^[1-9]\d{0,9}:[1-9]\d{0,9}$/D', $key)
                || (! $this->numberBetween($value, -180, 10000)
                    && (! is_string($value) || ! preg_match('/^[a-z][a-z-]{0,31}$/D', $value)))
            ) {
                return false;
            }
        }

        return true;
    }

    /** @param array<string, mixed> $document */
    private function matchesDeviceSettings(array $document, string|null $owner = null): bool
    {
        $values = $this->deviceValues($document);
        if ($values === []) {
            return true;
        }

        $settings = [];
        foreach ($this->repository->catalog() as $exercise) {
            $settings[$exercise['id']] = array_column($exercise['deviceSettings'], 'measurement', 'id');
        }

        $previousValues = null;
        foreach ($values as $signature => [$exercise, $field, $value]) {
            $definition = $settings[$exercise][$field] ?? null;
            if (
                $definition !== null && (isset($definition['choices'])
                ? is_string($value) && array_key_exists($value, $definition['choices'])
                : isset($definition['min'], $definition['max']) && $this->numberBetween($value, $definition['min'], $definition['max']))
            ) {
                continue;
            }

            // Values recorded under a former definition may round-trip as entered.
            $previousValues ??= $owner === null ? [] : $this->deviceValues($this->repository->load($owner)['document']);
            if (! isset($previousValues[$signature])) {
                return false;
            }
        }

        return true;
    }

    /**
     * @param array<mixed> $record
     *
     * @return array<string, array{string, string, int|float|string}>
     */
    private function deviceValues(array $record, string $path = ''): array
    {
        $values = [];
        if (is_int($record['startedAt'] ?? null)) {
            $path = 'workout/' . $record['startedAt'];
        } elseif (is_string($record['id'] ?? null)) {
            $path .= '/' . $record['id'];
        } elseif (is_string($record['from'] ?? null)) {
            $path .= '/' . $record['from'];
        }

        $add = static function (string $location, string $exercise, array $measurements) use (&$values): void {
            foreach ($measurements as $field => $value) {
                $entry = [$exercise, $field, $value];
                $values[serialize([$location, ...$entry])] = $entry;
            }
        };
        foreach (['items', 'plannedItems'] as $key) {
            foreach (is_array($record[$key] ?? null) ? $record[$key] : [] as $item) {
                if (! is_string($item['id'] ?? null) || ! is_array($item['deviceTargets'] ?? null)) {
                    continue;
                }

                $add($path . '/' . $key, $item['id'], $item['deviceTargets']);
            }
        }

        foreach (is_array($record['logs'] ?? null) ? $record['logs'] : [] as $log) {
            if (! is_string($log['slot'] ?? null) || ! is_array($log['deviceMeasurements'] ?? null)) {
                continue;
            }

            [$index] = explode(':', $log['slot'], 2);
            $exercise = $record['items'][(int) $index]['id'] ?? null;
            if (! is_string($exercise)) {
                continue;
            }

            $add($path . '/logs/' . $log['slot'], $exercise, $log['deviceMeasurements']);
        }

        foreach (['programs', 'units', 'weeks', 'calendarVersions', 'history'] as $key) {
            foreach (is_array($record[$key] ?? null) ? $record[$key] : [] as $index => $child) {
                if (! is_array($child)) {
                    continue;
                }

                $location = $path . '/' . $key . ($key === 'weeks' ? '/' . $index : '');
                $values += $this->deviceValues($child, $location);
            }
        }

        foreach (['plan', 'session', 'block'] as $key) {
            if (! is_array($record[$key] ?? null)) {
                continue;
            }

            $values += $this->deviceValues($record[$key], $path . '/' . $key);
        }

        return $values;
    }

    private function validTreadmillPhases(mixed $phases, int|null $duration): bool
    {
        if (! is_array($phases) || ! array_is_list($phases) || count($phases) > 60) {
            return false;
        }

        $previous = -1;
        foreach ($phases as $index => $phase) {
            if (
                ! is_array($phase) || $duration === null
                || ! $this->integer($phase['at'] ?? null, $previous + 1, $index === 0 ? 0 : $duration - 1)
                || (! isset($phase['speed']) && ! isset($phase['incline']))
                || (isset($phase['speed']) && ! $this->numberBetween($phase['speed'], 0, 100))
                || (isset($phase['incline']) && ! $this->numberBetween($phase['incline'], -100, 100))
            ) {
                return false;
            }

            $previous = $phase['at'];
        }

        return true;
    }

    private function numberBetween(mixed $value, int|float $min, int|float $max): bool
    {
        return (is_int($value) || is_float($value)) && $value >= $min && $value <= $max;
    }

    /** @param array<string, mixed> $item */
    private function isTrainingMeasure(array $item, bool $timed): bool
    {
        $distance = $item['distance'] ?? null;
        if ($timed) {
            return ($item['reps'] ?? null) === null && $this->integer($item['duration'] ?? null, 1, 86400)
                && ($distance === null || ((is_int($distance) || is_float($distance)) && $distance >= 0 && $distance <= 1000000));
        }

        return $this->integer($item['reps'] ?? null, 1, 1000) && ($item['duration'] ?? null) === null && $distance === null;
    }

    private function integer(mixed $value, int $min, int $max): bool
    {
        return is_int($value) && $value >= $min && $value <= $max;
    }

    private function isWeight(mixed $value): bool
    {
        return (is_int($value) || is_float($value)) && $value >= 0 && $value <= 9999;
    }

    /** @param array{revision: int, document: array<string, mixed>|null} $value */
    private function response(Users $user, array $value, int $status = 200): JsonResponse
    {
        return new JsonResponse($value + [
            'account' => [
                'id' => $user->getId()->toString(),
                'name' => $user->getFirstName(),
                'admin' => in_array('ROLE_ADMIN', $user->getRoles(), true),
            ],
        ], $status, ['Cache-Control' => 'no-store']);
    }
}
