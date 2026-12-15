<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Users;
use App\Repository\TrainingWorkspaceRepository;
use DateTimeImmutable;
use InvalidArgumentException;
use JsonException;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

use function array_column;
use function array_filter;
use function array_is_list;
use function array_key_exists;
use function array_map;
use function array_unique;
use function array_values;
use function count;
use function in_array;
use function is_array;
use function is_bool;
use function is_float;
use function is_int;
use function is_string;
use function json_decode;
use function mb_strlen;
use function preg_match;
use function strlen;

use const JSON_THROW_ON_ERROR;

#[AsController]
final class TrainingWorkspaceController
{
    public function __construct(private readonly TrainingWorkspaceRepository $repository)
    {
    }

    #[Route(path: '/api/training-workspace/guidance', name: 'training_workspace_guidance', methods: ['GET'])]
    public function guidance(): JsonResponse
    {
        $choices = array_filter($this->repository->catalog(), static fn (array $exercise): bool => $exercise['selectable'] && $exercise['beginnerGoal'] !== null);

        return new JsonResponse(array_values($choices));
    }

    #[Route(path: '/api/training-workspace/demo', name: 'training_workspace_demo', methods: ['GET', 'PUT', 'DELETE'])]
    #[Route(path: '/api/training-workspace/demo/aktiv', name: 'training_workspace_demo_active', defaults: ['running' => true], methods: ['GET', 'PUT', 'DELETE'])]
    public function demo(Request $request, bool $running = false): JsonResponse
    {
        $key = $running ? 'training_guest_workout' : 'training_example_result';
        if ($request->isMethod('PUT')) {
            if ($request->getContentTypeFormat() !== 'json' || strlen($request->getContent()) > 32768) {
                return new JsonResponse(null, 422);
            }

            try {
                $result = $request->toArray();
            } catch (\Symfony\Component\HttpFoundation\Exception\JsonException) {
                return new JsonResponse(null, 422);
            }

            if (
                ! $this->isSession($result, ! $running) || count($result['items']) > 6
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

        $keys = ['draft' => true];
        $programIds = [];
        foreach ($document['programs'] as $program) {
            if (
                ! is_array($program) || ! $this->isKey($program['id'] ?? null) || isset($keys[$program['id']])
                || ! $this->isName($program['name'] ?? null)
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
            ! is_array($guidance) || ! in_array($guidance['goal'] ?? null, ['strength', 'endurance', 'mobility'], true)
            || ! in_array($guidance['minutes'] ?? null, [5, 10, 15], true)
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
            return true;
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
            ) {
                return false;
            }

            $seen[$item['id']] = true;
        }

        return true;
    }

    private function isSession(mixed $session, bool $finished): bool
    {
        if (
            ! is_array($session) || ! $this->isUnit($session) || ! $session['items']
            || ! $this->integer($session['startedAt'] ?? null, 1, 4102444800000)
            || ! is_array($session['logs'] ?? null) || ! array_is_list($session['logs'])
            || ! is_array($session['skipped'] ?? null) || ! array_is_list($session['skipped'])
            || ($finished && ((! $session['logs'] && ! $session['skipped'] && (($session['guided'] ?? false) !== true || ($session['feedback'] ?? null) === null)) || ! $this->integer($session['finishedAt'] ?? null, $session['startedAt'], 4102444800000)))
            || (isset($session['guided']) && ! is_bool($session['guided']))
            || (isset($session['guidanceGoal']) && ! in_array($session['guidanceGoal'], ['strength', 'endurance', 'mobility'], true))
            || (isset($session['feedback']) && ! in_array($session['feedback'], ['good', 'hard', 'unsure'], true))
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
                || ! $this->isWeight($log['weight'] ?? null)
                || (($log['effort'] ?? null) !== null && ! $this->integer($log['effort'], 1, 10))
            ) {
                return false;
            }

            unset($slots[$slot]);
        }

        return true;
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
                || ! $this->numberBetween($phase['speed'] ?? null, 0, 100)
                || (isset($phase['incline']) && ! $this->numberBetween($phase['incline'], -100, 100))
            ) {
                return false;
            }

            $previous = $phase['at'];
        }

        return true;
    }

    private function numberBetween(mixed $value, int $min, int $max): bool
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
