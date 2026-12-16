<?php

declare(strict_types=1);

namespace App\Repository;

use Doctrine\DBAL\ArrayParameterType;
use Doctrine\DBAL\Connection;
use InvalidArgumentException;
use LengthException;
use OutOfBoundsException;

use function array_column;
use function array_diff_key;
use function array_fill_keys;
use function array_filter;
use function array_intersect;
use function array_key_exists;
use function array_key_first;
use function array_map;
use function array_merge;
use function array_slice;
use function array_values;
use function explode;
use function gmdate;
use function hash;
use function implode;
use function in_array;
use function intdiv;
use function is_numeric;
use function is_string;
use function json_decode;
use function json_encode;
use function preg_match;
use function trim;
use function usort;

use const JSON_THROW_ON_ERROR;

final class TrainingWorkspaceRepository
{
    private const array PLAN_OPTIONS = [
        'sets' => 'Sätze',
        'reps' => 'Wiederholungen',
        'weight' => 'Zusatzgewicht (kg)',
        'rest' => 'Satzpause (s)',
        'measurement' => 'Messgröße',
        'duration' => 'Dauer (s)',
        'distance' => 'Distanz (m)',
        'lift' => 'Heben (s)',
        'hold' => 'Halten (s)',
        'lower' => 'Senken (s)',
    ];

    public function __construct(private readonly Connection $database)
    {
    }

    /** @return list<array<string, mixed>> */
    public function starters(): array
    {
        $starters = array_filter($this->catalog(), static fn (array $exercise): bool => $exercise['selectable'] && in_array($exercise['equipment'], ['Ohne Geräte', 'Trainingsmatte'], true)
            && in_array('Eigengewicht', explode(', ', $exercise['style']), true));
        $selected = [];
        foreach (['/^knee-/', '/-push$/', '/^hip-/'] as $pattern) {
            $matching = array_filter($starters, static fn (array $exercise): bool => preg_match($pattern, $exercise['movement'] ?? '') === 1 && $exercise['previewPicturePath'] !== '');
            $preferred = array_filter($matching, static fn (array $exercise): bool => $exercise['beginnerGoal'] === 'strength');
            $index = array_key_first($preferred ?: $matching);
            if ($index === null) {
                continue;
            }

            $selected[] = $starters[$index];
            unset($starters[$index]);
        }

        return array_map(static function (array $exercise): array {
            unset($exercise['muscles']);

            return $exercise;
        }, array_slice(array_merge($selected, $starters), 0, 3));
    }

    /** @return list<array<string, mixed>> */
    public function catalog(): array
    {
        $catalog = [];
        foreach (
            $this->database->fetchAllAssociative('SELECT e.id, e.name, e.movement_pattern, m.label AS movement_label, m.counterpart, m.pair_label, m.pair_side, m.primary_side, paired.pair_side AS counterpart_side, e.description, e.special_features, e.preview_picture_path, e.catalog_selectable, e.beginner_goal, e.setup_position, e.target_per_side, e.prescriptions,
                    easier.name AS easier_variant
             FROM exercises e LEFT JOIN movement_patterns m ON m.id = e.movement_pattern
             LEFT JOIN movement_patterns paired ON paired.id = m.counterpart
             LEFT JOIN exercises easier ON easier.id = e.easier_variant_id AND easier.catalog_selectable = 1
             ORDER BY e.name, e.id') as $row
        ) {
            $catalog[$row['id']] = [
                'id' => 'catalog-' . $row['id'],
                'name' => $row['name'],
                'description' => $row['description'],
                'specialFeatures' => $row['special_features'],
                'previewPicturePath' => $row['preview_picture_path'],
                'movement' => $row['movement_pattern'],
                'movementPair' => $row['counterpart'] === null ? null : [
                    'first' => $row['primary_side'] ? $row['movement_pattern'] : $row['counterpart'],
                    'second' => $row['primary_side'] ? $row['counterpart'] : $row['movement_pattern'],
                    'firstLabel' => $row['primary_side'] ? $row['pair_side'] : $row['counterpart_side'],
                    'secondLabel' => $row['primary_side'] ? $row['counterpart_side'] : $row['pair_side'],
                    'label' => $row['pair_label'],
                ],
                'movementLabel' => $row['movement_label'],
                'muscles' => [],
                'selectable' => (bool) $row['catalog_selectable'],
                'easierVariant' => $row['easier_variant'],
                'beginnerGoal' => $row['beginner_goal'],
                'prescriptions' => $row['prescriptions'] === null ? null : json_decode($row['prescriptions'], true, flags: JSON_THROW_ON_ERROR),
                'setupPosition' => $row['setup_position'],
                'targetPerSide' => (bool) $row['target_per_side'],
                'equipment' => 'Keine Angabe',
                'requiredEquipment' => [],
                'optionalEquipment' => [],
                'alternativeEquipment' => [],
                'deviceSettings' => [],
                'area' => 'Allgemein',
                'style' => '',
                'icon' => 'collection',
            ];
        }

        $devices = $this->database->fetchAllAssociative(
            'SELECT x.exercise, COALESCE(replacement.name, d.name) AS name, MIN(x.optional_equipment) AS optional, MIN(x.alternative_equipment) AS alternative
             FROM exercise_x_device x JOIN devices d ON d.id = x.device LEFT JOIN devices replacement ON replacement.id = d.replacement_device
             GROUP BY x.exercise, COALESCE(replacement.name, d.name) ORDER BY name'
        );
        foreach ($devices as $row) {
            if (! isset($catalog[$row['exercise']])) {
                continue;
            }

            $key = $row['optional'] ? 'optionalEquipment' : ($row['alternative'] ? 'alternativeEquipment' : 'requiredEquipment');
            $catalog[$row['exercise']][$key][] = $row['name'];
        }

        foreach ($catalog as &$exercise) {
            if ($exercise['requiredEquipment'] === [] && $exercise['optionalEquipment'] === [] && $exercise['alternativeEquipment'] === []) {
                continue;
            }

            $exercise['equipment'] = implode(', ', array_merge($exercise['requiredEquipment'], $exercise['optionalEquipment'], $exercise['alternativeEquipment']));
        }

        unset($exercise);

        $settings = $this->database->fetchAllAssociative(
            'SELECT DISTINCT x.exercise, d.id AS device_id, o.id AS option_id, d.name AS device, o.name AS option_name, o.measurement, COALESCE(s.device_option_value, v.device_option_value) AS value
             FROM exercise_x_device x JOIN devices original ON original.id = x.device
             JOIN devices d ON d.id = COALESCE(original.replacement_device, original.id)
             JOIN device_x_device_option v ON v.device = d.id
             JOIN device_options o ON o.id = v.device_option
             LEFT JOIN exercise_x_device_option s ON s.exercise = x.exercise AND s.device_option = o.id
             ORDER BY d.name, o.name'
        );
        foreach ($settings as $setting) {
            if (! isset($catalog[$setting['exercise']])) {
                continue;
            }

            $catalog[$setting['exercise']]['deviceSettings'][] = [
                'id' => $setting['device_id'] . ':' . $setting['option_id'],
                'device' => $setting['device'],
                'name' => $setting['option_name'],
                'measurement' => $setting['measurement'] === null ? null : json_decode($setting['measurement'], true, flags: JSON_THROW_ON_ERROR),
                'value' => $setting['value'],
            ];
        }

        $types = $this->database->fetchAllAssociative(
            'SELECT x.exercise, GROUP_CONCAT(DISTINCT t.name ORDER BY t.name SEPARATOR ", ") AS names
             FROM exercise_x_exercise_type x JOIN exercise_types t ON t.id = x.exercise_type GROUP BY x.exercise'
        );
        foreach ($types as $row) {
            if (! isset($catalog[$row['exercise']])) {
                continue;
            }

            $catalog[$row['exercise']]['style'] = $row['names'] ?? '';
            if (
                $catalog[$row['exercise']]['equipment'] !== 'Keine Angabe'
                || ! preg_match('/Eigengewicht|Calisthenics/', $catalog[$row['exercise']]['style'])
            ) {
                continue;
            }

            $catalog[$row['exercise']]['equipment'] = 'Ohne Geräte';
        }

        foreach ($catalog as &$exercise) {
            $types = explode(', ', $exercise['style']);
            if (in_array('Ausdauer', $types, true)) {
                $exercise['measurement'] = 'cardio';
            } elseif (array_intersect(['Isometrie', 'Atmung', 'Dehnung', 'Dehnen', 'Gleichgewicht'], $types) !== []) {
                $exercise['measurement'] = 'time';
            }
        }

        unset($exercise);

        $presets = $this->database->fetchAllAssociative(
            'SELECT x.exercise, o.name, x.exercise_option_value AS value
             FROM exercise_x_exercise_option x JOIN exercise_options o ON o.id = x.exercise_option
             ORDER BY x.id'
        );
        foreach ($presets as $preset) {
            if (! isset($catalog[$preset['exercise']])) {
                continue;
            }

            $catalog[$preset['exercise']]['startParameters'][$preset['name']] = $preset['value'];
        }

        $muscles = $this->database->fetchAllAssociative(
            'SELECT x.exercise, GROUP_CONCAT(DISTINCT g.name ORDER BY g.name SEPARATOR ", ") AS names
             FROM exercise_x_muscle x JOIN muscle_x_muscle_group m ON m.muscle = x.muscle
             JOIN muscle_groups g ON g.id = m.muscle_group GROUP BY x.exercise'
        );
        foreach ($muscles as $row) {
            if (! isset($catalog[$row['exercise']]) || $row['names'] === null) {
                continue;
            }

            $catalog[$row['exercise']]['area'] = $row['names'];
        }

        foreach ($this->muscleProfiles() as $exercise => $muscles) {
            if (! isset($catalog[$exercise])) {
                continue;
            }

            $catalog[$exercise]['muscles'] = $muscles;
        }

        return array_values($catalog);
    }

    /** @return array<int, list<array{id: int, name: string, level: string}>> */
    public function muscleProfiles(int|null $exercise = null): array
    {
        $filter = $exercise === null ? '' : ' AND x.exercise = ?';
        $rows = $this->database->fetchAllAssociative(
            'SELECT x.exercise, m.id, m.name, MAX(x.muscle_use) AS load_value
             FROM exercise_x_muscle x JOIN muscles m ON m.id = x.muscle
             WHERE x.exercise IS NOT NULL AND x.muscle_use BETWEEN 1 AND 5' . $filter . '
             GROUP BY x.exercise, m.id, m.name ORDER BY load_value DESC, m.name',
            $exercise === null ? [] : [$exercise]
        );
        $profiles = [];
        foreach ($rows as $row) {
            $load = (int) $row['load_value'];
            $profiles[$row['exercise']][] = [
                'id' => (int) $row['id'],
                'name' => $row['name'],
                'level' => $load >= 4 ? 'primary' : ($load === 3 ? 'assisting' : 'stabilizing'),
            ];
        }

        return $profiles;
    }

    /** @return list<array<string, mixed>> */
    public function exercisesForDevice(int $id): array
    {
        return $this->database->fetchAllAssociative(
            'SELECT DISTINCT e.id, e.name
             FROM exercises e JOIN exercise_x_device x ON x.exercise = e.id
             JOIN devices d ON d.id = x.device
             WHERE COALESCE(d.replacement_device, d.id) = ? AND e.catalog_selectable = 1
             ORDER BY e.name',
            [$id]
        );
    }

    public function muscle(int $id): array|null
    {
        $muscle = $this->database->fetchAssociative('SELECT id, name, seo_link AS seoLink FROM muscles WHERE id = ?', [$id]);
        if ($muscle === false) {
            return null;
        }

        $names = $this->database->fetchFirstColumn(
            'SELECT g.name FROM muscle_x_muscle_group x JOIN muscle_groups g ON g.id = x.muscle_group
             WHERE x.muscle = ? ORDER BY x.id',
            [$id]
        );
        $muscle['muscleXMuscleGroups'] = array_map(static fn (string $name): array => ['muscleGroup' => ['name' => $name]], $names);

        return $muscle;
    }

    public function changeMuscleLoad(string $admin, int $exercise, int $muscle, int|null $value): bool
    {
        return $this->database->transactional(function () use ($admin, $exercise, $muscle, $value): bool {
            if (
                ! $this->database->fetchOne('SELECT id FROM exercises WHERE id = ? FOR UPDATE', [$exercise])
                || ! $this->database->fetchOne('SELECT id FROM muscles WHERE id = ?', [$muscle])
            ) {
                return false;
            }

            $pair = ['exercise' => $exercise, 'muscle' => $muscle];
            if ($value === null) {
                $this->database->delete('exercise_x_muscle', $pair);
            } elseif ($this->database->fetchOne('SELECT id FROM exercise_x_muscle WHERE exercise = ? AND muscle = ?', [$exercise, $muscle])) {
                $this->database->update('exercise_x_muscle', [
                    'muscle_use' => $value,
                    'updater' => $admin,
                    'updated' => gmdate('Y-m-d H:i:s'),
                ], $pair);
            } else {
                $this->database->insert('exercise_x_muscle', $pair + ['muscle_use' => $value, 'creator' => $admin]);
            }

            return true;
        });
    }

    /** @return array<string, mixed> */
    public function load(string $owner): array
    {
        return $this->database->transactional(fn (): array => $this->readWorkspace($owner));
    }

    /** @return array<string, mixed>|null */
    private function storedGoal(string $owner, string $goal, bool $lock = false): array|null
    {
        $raw = $this->database->fetchOne(
            'SELECT training_performance_goals FROM users WHERE id = ?' . ($lock ? ' FOR UPDATE' : ''),
            [$owner]
        );
        foreach (is_string($raw) ? json_decode($raw, true, flags: JSON_THROW_ON_ERROR) : [] as $reference) {
            if ($reference['id'] === $goal) {
                return $reference;
            }
        }

        return null;
    }

    /** @return array{revision: string, activities: list<array<string, mixed>>, removed: list<string>}|null */
    public function sensorActivities(string $owner, string $goal): array|null
    {
        if ($this->storedGoal($owner, $goal) === null) {
            return null;
        }

        $rows = $this->database->fetchAllAssociative(
            'SELECT activity_id, revision, payload FROM training_sensor_activities WHERE owner = ? AND goal_id = ? ORDER BY activity_id',
            [$owner, $goal]
        );
        $activities = [];
        $removed = [];
        foreach ($rows as $row) {
            if ($row['payload'] === null) {
                $removed[] = $row['activity_id'];
            } else {
                $activities[] = json_decode($row['payload'], true, flags: JSON_THROW_ON_ERROR);
            }
        }

        return ['revision' => $this->sensorRevision($rows), 'activities' => $activities, 'removed' => $removed];
    }

    /** @param list<array<string, mixed>> $rows */
    private function sensorRevision(array $rows): string
    {
        return hash('sha256', implode('', array_map(static fn (array $row): string => $row['activity_id'] . $row['revision'], $rows)));
    }

    /**
     * @param list<array<string, mixed>> $updates
     * @param list<string> $removed
     */
    public function saveSensorActivities(string $owner, string $goal, string $revision, array $updates, array $removed): string|null
    {
        return $this->database->transactional(function () use ($owner, $goal, $revision, $updates, $removed): string|null {
            $storedGoal = $this->storedGoal($owner, $goal, true);
            if ($storedGoal === null) {
                throw new OutOfBoundsException('Unknown reference goal.');
            }

            $query = 'SELECT activity_id, revision FROM training_sensor_activities WHERE owner = ? AND goal_id = ? ORDER BY activity_id';
            $current = $this->database->fetchAllAssociative($query, [$owner, $goal]);
            if ($this->sensorRevision($current) !== $revision) {
                return null;
            }

            $sql = 'INSERT INTO training_sensor_activities (owner, goal_id, activity_id, revision, payload) VALUES (?, ?, ?, ?, ?) AS incoming
                    ON DUPLICATE KEY UPDATE revision = incoming.revision, payload = incoming.payload';
            foreach ($updates as $activity) {
                $payload = json_encode($activity, JSON_THROW_ON_ERROR);
                $hash = hash('sha256', $payload);
                $this->database->executeStatement($sql, [$owner, $goal, $activity['id'], $hash, $payload]);
            }

            $known = array_fill_keys(array_column($current, 'activity_id'), true);
            $legacy = array_fill_keys(array_column($storedGoal['sensorActivities'] ?? [], 'id'), true);
            $deleted = hash('sha256', 'deleted');
            foreach ($removed as $id) {
                if (! isset($known[$id]) && ! isset($legacy[$id])) {
                    continue;
                }

                $this->database->executeStatement($sql, [$owner, $goal, $id, $deleted, null]);
            }

            $usage = $this->database->fetchAssociative(
                "SELECT COUNT(*) AS activities, COALESCE(SUM(JSON_LENGTH(payload, '$.samples')), 0) AS samples,
                    COALESCE(SUM(OCTET_LENGTH(payload)), 0) AS bytes
                 FROM training_sensor_activities WHERE owner = ?",
                [$owner]
            );
            if ((int) $usage['activities'] > 512 || (int) $usage['samples'] > 2_000_000 || (int) $usage['bytes'] > 96_000_000) {
                throw new LengthException('Sensor storage limit reached.');
            }

            return $this->sensorRevision($this->database->fetchAllAssociative($query, [$owner, $goal]));
        });
    }

    /** @return array<string, mixed> */
    private function readWorkspace(string $owner): array
    {
        $account = $this->database->fetchAssociative('SELECT training_revision, training_weekly_goal, training_guidance, training_performance_goals, training_calendar_versions FROM users WHERE id = ?', [$owner]);
        $rows = $this->plans($owner);
        $items = $this->readItems($owner);
        $children = [];
        foreach ($rows as $row) {
            $children[$row['parent'] ?? 0][] = $row;
        }

        $programs = [];
        $active = null;
        $draft = ['name' => 'Mein Training', 'items' => []];
        foreach ($children[0] ?? [] as $row) {
            $key = $row['workspace_key'];
            if ($key === 'draft') {
                $draft = $this->readUnit($row, $items[$row['id']] ?? []);
                continue;
            }

            $split = $row['layout'] === 'Split' || isset($children[$row['id']]);
            $units = $split ? ($children[$row['id']] ?? []) : [$row];
            $programs[] = [
                'id' => $key,
                'name' => $row['name'] ?: 'Trainingsplan ' . $row['id'],
                'type' => $split ? 'split' : 'standard',
                ...($row['objective'] === null ? [] : ['objective' => $row['objective']]),
                ...($row['prescription_goal'] === null ? [] : ['prescriptionGoal' => $row['prescription_goal']]),
                ...($row['training_block'] === null ? [] : ['block' => json_decode($row['training_block'], true, flags: JSON_THROW_ON_ERROR)]),
                'units' => array_map(fn (array $unit): array => $this->readUnit($unit, $items[$unit['id']] ?? []), $units),
            ];
            if ($active !== null || ! $row['active']) {
                continue;
            }

            $active = $key;
        }

        $session = null;
        $history = [];
        $diaries = $this->database->fetchAllAssociative(
            'SELECT id, workout_state FROM training_diaries WHERE creator = ? AND workout_key IS NOT NULL ORDER BY created DESC, id DESC',
            [$owner]
        );
        foreach ($diaries as $row) {
            $workout = json_decode($row['workout_state'], true, flags: JSON_THROW_ON_ERROR);
            $logs = $this->database->fetchAllAssociative(
                'SELECT set_slot, repetitions, weight_kg, effort, duration_seconds, distance_metres, comment FROM training_diary_x_training_plan_exercise
                 WHERE training_diary = ? AND creator = ? AND set_slot IS NOT NULL ORDER BY id',
                [$row['id'], $owner]
            );
            $workout['logs'] = array_map(static fn (array $log): array => [
                'slot' => $log['set_slot'],
                'reps' => $log['repetitions'] === null ? null : (int) $log['repetitions'],
                ...($log['duration_seconds'] !== null ? [
                    'duration' => (int) $log['duration_seconds'],
                    'distance' => $log['distance_metres'] === null ? null : (float) $log['distance_metres'],
                ] : []),
                'weight' => (float) $log['weight_kg'],
                'effort' => $log['effort'] === null ? null : (int) $log['effort'],
                'name' => $log['comment'],
                ...(isset($workout['analysisBySlot'][$log['set_slot']])
                    ? ['analysis' => $workout['analysisBySlot'][$log['set_slot']]]
                    : []),
                ...(isset($workout['deviceMeasurementsBySlot'][$log['set_slot']])
                    ? ['deviceMeasurements' => $workout['deviceMeasurementsBySlot'][$log['set_slot']]]
                    : []),
                ...(isset($workout['treadmillBySlot'][$log['set_slot']])
                    ? ['treadmillPhases' => $workout['treadmillBySlot'][$log['set_slot']]]
                    : []),
            ], $logs);
            unset($workout['treadmillBySlot'], $workout['analysisBySlot'], $workout['deviceMeasurementsBySlot']);
            if (isset($workout['finishedAt'])) {
                $history[] = $workout;
            } else {
                $session = $workout;
            }
        }

        usort($history, static fn (array $a, array $b): int => $b['finishedAt'] <=> $a['finishedAt']);

        return [
            'revision' => (int) $account['training_revision'],
            'document' => [
                'plan' => $draft,
                'programs' => $programs,
                'activeProgramId' => $active,
                'session' => $session,
                'history' => $history,
                'weeklyGoal' => (int) $account['training_weekly_goal'],
                'calendarVersions' => $account['training_calendar_versions'] === null
                    ? []
                    : json_decode($account['training_calendar_versions'], true, flags: JSON_THROW_ON_ERROR),
                'performanceGoals' => $account['training_performance_goals'] === null
                    ? []
                    : json_decode($account['training_performance_goals'], true, flags: JSON_THROW_ON_ERROR),
                ...($account['training_guidance'] === null ? [] : ['guidance' => json_decode($account['training_guidance'], true, flags: JSON_THROW_ON_ERROR)]),
            ],
        ];
    }

    /** @param array<string, mixed> $document */
    public function save(string $owner, int $revision, array $document): bool
    {
        return $this->database->transactional(function () use ($owner, $revision, $document): bool {
            $updated = $this->database->executeStatement(
                'UPDATE users SET training_revision = training_revision + 1, training_weekly_goal = ? WHERE id = ? AND training_revision = ?',
                [$document['weeklyGoal'], $owner, $revision]
            );
            if (! $updated) {
                return false;
            }

            $plans = [];
            foreach ($this->plans($owner) as $row) {
                $plans[$row['workspace_key']] = $row;
            }

            $layouts = $this->database->fetchAllKeyValue('SELECT name, id FROM training_plan_layouts');
            foreach (['Normal', 'Split'] as $name) {
                if (isset($layouts[$name])) {
                    continue;
                }

                $this->database->executeStatement(
                    'INSERT INTO training_plan_layouts (name, creator) VALUES (?, ?) ON DUPLICATE KEY UPDATE name = name',
                    [$name, $owner]
                );
                $layouts[$name] = $this->database->fetchOne('SELECT id FROM training_plan_layouts WHERE name = ?', [$name]);
            }

            $exerciseIds = array_fill_keys($this->database->fetchFirstColumn('SELECT id FROM exercises'), true);
            $optionIds = $this->optionIds($owner);
            $seen = [];
            if ($document['plan']['items'] !== [] || $document['plan']['name'] !== 'Mein Training' || isset($plans['draft'])) {
                $draft = $this->writePlan($owner, $plans, $seen, 'draft', $document['plan'], null, $layouts['Normal'], false, 0);
                $this->writeItems($owner, $draft, $document['plan']['items'], $exerciseIds, $optionIds);
            }

            foreach ($document['programs'] as $index => $program) {
                $split = $program['type'] === 'split';
                $active = $program['id'] === $document['activeProgramId'];
                $unit = $split ? [] : $program['units'][0];
                $payload = ['name' => $program['name'], 'block' => $program['block'] ?? null] + $unit;
                if (array_key_exists('objective', $program)) {
                    $payload['objective'] = $program['objective'];
                }

                $payload['prescriptionGoal'] = $program['prescriptionGoal'] ?? null;
                $id = $this->writePlan($owner, $plans, $seen, $program['id'], $payload, null, $layouts[$split ? 'Split' : 'Normal'], $active, $index + 1);
                if (! $split) {
                    $this->writeItems($owner, $id, $unit['items'], $exerciseIds, $optionIds);
                    continue;
                }

                foreach ($program['units'] as $position => $unit) {
                    $child = $this->writePlan($owner, $plans, $seen, $unit['id'], $unit, $id, $layouts['Normal'], $active, $position + 1);
                    $this->writeItems($owner, $child, $unit['items'], $exerciseIds, $optionIds);
                }
            }

            foreach (array_diff_key($plans, $seen) as $row) {
                $this->database->update('training_plans', ['workspace_archived' => 1, 'active' => 0], ['id' => $row['id'], 'user' => $owner]);
            }

            if (array_key_exists('guidance', $document)) {
                $this->database->update('users', [
                    'training_guidance' => $document['guidance'] === null ? null : json_encode($document['guidance'], JSON_THROW_ON_ERROR),
                ], ['id' => $owner]);
            }

            if (array_key_exists('calendarVersions', $document)) {
                $this->database->update('users', [
                    'training_calendar_versions' => json_encode($document['calendarVersions'], JSON_THROW_ON_ERROR),
                ], ['id' => $owner]);
            }

            if (array_key_exists('performanceGoals', $document)) {
                $this->database->update('users', [
                    'training_performance_goals' => json_encode($document['performanceGoals'], JSON_THROW_ON_ERROR),
                ], ['id' => $owner]);
            }

            $this->writeDiaries($owner, $document['history'], $document['session'], $exerciseIds);

            return true;
        });
    }

    /** @return list<array<string, mixed>> */
    private function plans(string $owner): array
    {
        return $this->database->fetchAllAssociative(
            'SELECT p.*, l.name AS layout FROM training_plans p LEFT JOIN training_plan_layouts l ON l.id = p.training_plan_layout
             WHERE p.user = ? AND p.workspace_key IS NOT NULL AND p.workspace_archived = 0 ORDER BY p.sorting, p.id',
            [$owner]
        );
    }

    /** @return array<int, list<array<string, mixed>>> */
    private function readItems(string $owner): array
    {
        $items = [];
        $exerciseRows = $this->database->fetchAllAssociative(
            'SELECT p.training_plan, p.id, e.id AS exercise, e.name, e.description, e.special_features, e.preview_picture_path, e.setup_position, e.target_per_side, p.remark, p.training_purpose, p.device_targets
             FROM training_plan_x_exercise p JOIN exercises e ON e.id = p.exercise
             JOIN training_plans plan ON plan.id = p.training_plan
             WHERE plan.user = ? AND plan.workspace_key IS NOT NULL AND plan.workspace_archived = 0 AND p.workspace_removed = 0 ORDER BY p.exercise_order, p.id',
            [$owner]
        );
        $optionRows = $this->database->fetchAllAssociative(
            'SELECT v.training_plan_x_exercise AS assignment, e.name, v.option_value
             FROM training_plan_x_exercise_option v JOIN exercise_options e ON e.id = v.exercise_option
             JOIN training_plan_x_exercise x ON x.id = v.training_plan_x_exercise
             JOIN training_plans plan ON plan.id = x.training_plan
             WHERE plan.user = ? AND plan.workspace_key IS NOT NULL AND plan.workspace_archived = 0 AND x.workspace_removed = 0 ORDER BY v.id',
            [$owner]
        );
        $optionsById = [];
        foreach ($optionRows as $option) {
            $optionsById[$option['assignment']][$option['name']] = $option['option_value'];
        }

        foreach ($exerciseRows as $item) {
            $options = $optionsById[$item['id']] ?? [];
            $measure = $options[self::PLAN_OPTIONS['measurement']] ?? null;
            $timed = in_array($measure, ['time', 'cardio'], true)
                || (! is_numeric($options[self::PLAN_OPTIONS['reps']] ?? null) && is_numeric($options[self::PLAN_OPTIONS['duration']] ?? null));
            $items[$item['training_plan']][] = [
                'id' => 'catalog-' . $item['exercise'],
                'name' => $item['name'],
                'description' => $item['description'],
                'specialFeatures' => trim($item['special_features'] . ' ' . $item['remark']),
                'previewPicturePath' => $item['preview_picture_path'],
                'setupPosition' => $item['setup_position'],
                'targetPerSide' => (bool) $item['target_per_side'],
                ...($item['training_purpose'] === null ? [] : ['trainingPurpose' => $item['training_purpose']]),
                ...($item['device_targets'] === null ? [] : ['deviceTargets' => json_decode($item['device_targets'], true, flags: JSON_THROW_ON_ERROR)]),
                'sets' => $this->optionValue($options, 'sets', 2, 1, 30),
                'reps' => $timed ? null : $this->optionValue($options, 'reps', 8, 1, 1000),
                ...($timed ? [
                    'measurement' => $measure === 'cardio' ? 'cardio' : 'time',
                    'duration' => $this->optionValue($options, 'duration', 30, 1, 86400),
                    'distance' => is_numeric($options[self::PLAN_OPTIONS['distance']] ?? null)
                        ? $this->optionValue($options, 'distance', 0, 0, 1000000) : null,
                ] : []),
                'weight' => $this->optionValue($options, 'weight', 0, 0, 9999),
                'rest' => $this->optionValue($options, 'rest', 60, 0, 3600),
                ...array_filter([
                    'lift' => isset($options[self::PLAN_OPTIONS['lift']]) ? $this->optionValue($options, 'lift', 0, 0, 120) : null,
                    'hold' => isset($options[self::PLAN_OPTIONS['hold']]) ? $this->optionValue($options, 'hold', 0, 0, 120) : null,
                    'lower' => isset($options[self::PLAN_OPTIONS['lower']]) ? $this->optionValue($options, 'lower', 0, 0, 120) : null,
                ], static fn (mixed $value): bool => $value !== null),
            ];
        }

        return $items;
    }

    /**
     * @param array<string, mixed> $row
     * @param list<array<string, mixed>> $items
     *
     * @return array<string, mixed>
     */
    private function readUnit(array $row, array $items): array
    {
        return [
            'id' => $row['workspace_unit_key'] ?? $row['workspace_key'],
            'name' => $row['name'] ?: 'Trainingseinheit',
            'days' => $row['training_days'] !== null ? json_decode($row['training_days'], true, flags: JSON_THROW_ON_ERROR) : [],
            'items' => $items,
            ...($row['training_area'] === null ? [] : ['trainingArea' => $row['training_area']]),
        ];
    }

    /** @param array<string, string> $options */
    private function optionValue(array $options, string $key, int $default, int $min, int $max): int|float
    {
        $value = $options[self::PLAN_OPTIONS[$key]] ?? null;
        if (! is_numeric($value)) {
            return $default;
        }

        $number = in_array($key, ['weight', 'distance'], true) ? (float) $value : (int) $value;

        return $number >= $min && $number <= $max ? $number : $default;
    }

    /** @return array<string, int> */
    private function optionIds(string $owner): array
    {
        $ids = $this->database->fetchAllKeyValue('SELECT name, id FROM exercise_options');
        foreach (self::PLAN_OPTIONS as $label) {
            if (isset($ids[$label])) {
                continue;
            }

            $this->database->executeStatement(
                "INSERT INTO exercise_options (name, default_value, creator) VALUES (?, '', ?) ON DUPLICATE KEY UPDATE name = name",
                [$label, $owner]
            );
            $ids[$label] = $this->database->fetchOne('SELECT id FROM exercise_options WHERE name = ?', [$label]);
        }

        return $ids;
    }

    /**
     * @param array<string, array<string, mixed>> $plans
     * @param list<int> $seen
     * @param array<string, mixed> $unit
     */
    private function writePlan(string $owner, array $plans, array &$seen, string $key, array $unit, int|null $parent, int|null $layout, bool $active, int $index): int
    {
        $seen[$key] = true;
        $values = [
            'name' => $unit['name'],
            'training_plan_layout' => $layout,
            'parent' => $parent,
            'active' => (int) $active,
            'sorting' => $index,
            'workspace_key' => $key,
            'workspace_unit_key' => $unit['id'] ?? null,
            'training_days' => json_encode($unit['days'] ?? [], JSON_THROW_ON_ERROR),
            'training_area' => $unit['trainingArea'] ?? null,
        ];
        if (array_key_exists('prescriptionGoal', $unit)) {
            $values['prescription_goal'] = $unit['prescriptionGoal'];
        }

        if (array_key_exists('objective', $unit)) {
            $values['objective'] = $unit['objective'];
        }

        if (array_key_exists('block', $unit)) {
            $values['training_block'] = $unit['block'] === null ? null : json_encode($unit['block'], JSON_THROW_ON_ERROR);
        }

        if (isset($plans[$key])) {
            $id = (int) $plans[$key]['id'];
            $previous = $plans[$key];
            if (! $previous['name'] && $values['name'] === 'Trainingsplan ' . $id) {
                $values['name'] = $previous['name'];
            }

            $this->database->update('training_plans', $values, ['id' => $id, 'user' => $owner]);

            return $id;
        }

        $this->database->insert('training_plans', $values + ['user' => $owner, 'creator' => $owner]);

        return (int) $this->database->lastInsertId();
    }

    /**
     * @param list<array<string, mixed>> $items
     * @param array<string, int> $exerciseIds
     * @param array<string, int> $optionIds
     */
    private function writeItems(string $owner, int $plan, array $items, array $exerciseIds, array $optionIds): void
    {
        $stored = $this->database->fetchAllKeyValue(
            'SELECT exercise, id FROM training_plan_x_exercise WHERE training_plan = ?',
            [$plan]
        );
        foreach ($items as $index => $item) {
            $exercise = $this->exerciseId($item['id'], $exerciseIds);
            $values = ['exercise_order' => $index, 'workspace_removed' => 0];
            if (array_key_exists('trainingPurpose', $item)) {
                $values['training_purpose'] = $item['trainingPurpose'];
            }

            if (array_key_exists('deviceTargets', $item)) {
                $values['device_targets'] = $item['deviceTargets'] ? json_encode($item['deviceTargets'], JSON_THROW_ON_ERROR) : null;
            }

            if (isset($stored[$exercise])) {
                $id = (int) $stored[$exercise];
                $this->database->update('training_plan_x_exercise', $values, ['id' => $id, 'training_plan' => $plan]);
                unset($stored[$exercise]);
            } else {
                $this->database->insert('training_plan_x_exercise', $values + [
                    'exercise' => $exercise,
                    'training_plan' => $plan,
                    'creator' => $owner,
                    'remark' => '',
                ]);
                $id = (int) $this->database->lastInsertId();
            }

            $existing = $this->database->fetchAllAssociativeIndexed(
                'SELECT exercise_option, id, option_value FROM training_plan_x_exercise_option WHERE training_plan_x_exercise = ? ORDER BY id',
                [$id]
            );
            foreach (self::PLAN_OPTIONS as $key => $label) {
                if ($key === 'measurement' && ($item['duration'] ?? null) !== null) {
                    $item[$key] = ($item[$key] ?? null) === 'cardio' ? 'cardio' : 'time';
                }

                $option = $optionIds[$label];
                if (! isset($item[$key])) {
                    if (array_key_exists($key, $item) && isset($existing[$option]) && in_array($key, ['lift', 'hold', 'lower', 'measurement', 'duration', 'distance', 'reps'], true)) {
                        $this->database->delete('training_plan_x_exercise_option', ['id' => $existing[$option]['id']]);
                    }

                    continue;
                }

                $value = ['option_value' => (string) $item[$key]];
                if (isset($existing[$option])) {
                    $current = $existing[$option]['option_value'];
                    $defaults = ['sets' => 2, 'reps' => 8, 'weight' => 0, 'rest' => 60];
                    if ($value['option_value'] !== $current && (is_numeric($current) || $item[$key] !== ($defaults[$key] ?? null))) {
                        $this->database->update('training_plan_x_exercise_option', $value, ['id' => $existing[$option]['id']]);
                    }
                } else {
                    $this->database->insert('training_plan_x_exercise_option', $value + [
                        'exercise_option' => $option,
                        'training_plan_x_exercise' => $id,
                        'creator' => $owner,
                        'created' => gmdate('Y-m-d H:i:s'),
                    ]);
                }
            }
        }

        if ($stored === []) {
            return;
        }

        $this->database->executeStatement(
            'UPDATE training_plan_x_exercise SET workspace_removed = 1 WHERE id IN (?)',
            [array_values($stored)],
            [ArrayParameterType::INTEGER]
        );
    }

    /** @param array<string, int> $known */
    private function exerciseId(string $key, array $known): int
    {
        if (! preg_match('/\Acatalog-([1-9][0-9]*)\z/', $key, $matches) || ! isset($known[$matches[1]])) {
            throw new InvalidArgumentException('Eine Übung ist im Katalog nicht mehr verfügbar.');
        }

        return (int) $matches[1];
    }

    /**
     * @param list<array<string, mixed>> $history
     * @param array<string, int> $exerciseIds
     */
    private function writeDiaries(string $owner, array $history, array|null $session, array $exerciseIds): void
    {
        $existing = $this->database->fetchAllAssociativeIndexed(
            'SELECT workout_key, id, workout_state FROM training_diaries WHERE creator = ? AND workout_key IS NOT NULL',
            [$owner]
        );
        foreach ($session === null ? $history : [...$history, $session] as $entry) {
            $key = (string) $entry['startedAt'];
            $logs = $entry['logs'];
            unset($entry['logs'], $entry['treadmillBySlot'], $entry['analysisBySlot'], $entry['deviceMeasurementsBySlot']);
            foreach ($logs as $log) {
                if (isset($log['analysis'])) {
                    $entry['analysisBySlot'][$log['slot']] = $log['analysis'];
                }

                if (($log['deviceMeasurements'] ?? []) !== []) {
                    $entry['deviceMeasurementsBySlot'][$log['slot']] = $log['deviceMeasurements'];
                }

                if (! (($log['treadmillPhases'] ?? []) !== [])) {
                    continue;
                }

                $entry['treadmillBySlot'][$log['slot']] = $log['treadmillPhases'];
            }

            if (! isset($existing[$key])) {
                foreach ($entry['items'] as $item) {
                    $this->exerciseId($item['id'], $exerciseIds);
                }
            }

            $values = ['workout_state' => json_encode($entry, JSON_THROW_ON_ERROR)];
            if (isset($existing[$key])) {
                $id = (int) $existing[$key]['id'];
                $this->database->update('training_diaries', $values, ['id' => $id, 'creator' => $owner]);
                unset($existing[$key]);
            } else {
                $this->database->insert('training_diaries', $values + [
                    'workout_key' => $key,
                    'creator' => $owner,
                    'created' => gmdate('Y-m-d H:i:s', intdiv($entry['startedAt'], 1000)),
                ]);
                $id = (int) $this->database->lastInsertId();
            }

            $unitKey = $entry['unitId'] ?? 'draft';
            $links = $this->database->fetchAllKeyValue(
                'SELECT e.exercise, e.id FROM training_plan_x_exercise e JOIN training_plans p ON p.id = e.training_plan
                 WHERE p.user = ? AND (p.workspace_unit_key = ? OR p.workspace_key = ?)',
                [$owner, $unitKey, $unitKey]
            );
            $original = $this->database->fetchAllAssociativeIndexed(
                'SELECT set_slot, id, repetitions, weight_kg, effort, duration_seconds, distance_metres FROM training_diary_x_training_plan_exercise
                 WHERE training_diary = ? AND creator = ? AND set_slot IS NOT NULL',
                [$id, $owner]
            );
            foreach ($logs as $log) {
                $slot = $log['slot'];
                $position = (int) explode(':', $slot, 2)[0];
                $item = $entry['items'][$position];
                $values = [
                    'repetitions' => $log['reps'] ?? null,
                    'weight_kg' => $log['weight'],
                    'effort' => $log['effort'] ?? null,
                    'duration_seconds' => $log['duration'] ?? null,
                    'distance_metres' => $log['distance'] ?? null,
                ];
                if (isset($original[$slot])) {
                    $previous = $original[$slot];
                    if (
                        ($previous['repetitions'] === null ? null : (int) $previous['repetitions']) !== $values['repetitions']
                        || (float) $previous['weight_kg'] !== (float) $values['weight_kg']
                        || ($previous['effort'] === null ? null : (int) $previous['effort']) !== $values['effort']
                        || ($previous['duration_seconds'] === null ? null : (int) $previous['duration_seconds']) !== $values['duration_seconds']
                        || ($previous['distance_metres'] === null ? null : (float) $previous['distance_metres']) !== ($values['distance_metres'] === null ? null : (float) $values['distance_metres'])
                    ) {
                        $this->database->update('training_diary_x_training_plan_exercise', $values, ['id' => $previous['id'], 'creator' => $owner]);
                    }

                    unset($original[$slot]);
                    continue;
                }

                $exerciseId = $this->exerciseId($item['id'], $exerciseIds);
                $this->database->insert('training_diary_x_training_plan_exercise', $values + [
                    'training_diary' => $id,
                    'training_plan_x_exercise' => $links[$exerciseId] ?? null,
                    'creator' => $owner,
                    'flag_finished' => 1,
                    'comment' => $item['name'],
                    'created' => gmdate('Y-m-d H:i:s'),
                    'set_slot' => $slot,
                ]);
            }

            foreach ($original as $removed) {
                $this->database->delete('training_diary_x_training_plan_exercise', ['id' => $removed['id'], 'creator' => $owner]);
            }
        }

        foreach ($existing as $row) {
            if (isset(json_decode($row['workout_state'], true, flags: JSON_THROW_ON_ERROR)['finishedAt'])) {
                continue;
            }

            $this->database->executeStatement(
                'DELETE FROM training_diary_x_training_plan_exercise WHERE training_diary = ? AND creator = ? AND set_slot IS NOT NULL',
                [$row['id'], $owner]
            );
            $this->database->delete('training_diaries', ['id' => $row['id'], 'creator' => $owner]);
        }
    }
}
