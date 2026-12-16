<?php

declare(strict_types=1);

namespace App\Service;

use function array_column;
use function array_filter;
use function array_flip;
use function array_intersect_key;
use function array_key_first;
use function array_map;
use function array_reverse;
use function array_sum;
use function array_unique;
use function array_values;
use function count;
use function explode;
use function in_array;
use function is_numeric;
use function ksort;
use function trim;
use function usort;

use const ARRAY_FILTER_USE_BOTH;
use const ARRAY_FILTER_USE_KEY;

final class TrainingLoadEvidence
{
    private const array RESPONSES = ['manageable', 'difficult', 'uncertain'];

    /**
     * @param list<array<string, mixed>> $history
     * @param list<array<string, mixed>> $catalog
     * @param list<array<string, mixed>> $calendar
     *
     * @return array{activities: list<array<string, mixed>>, unitsWithMeasurements: int}
     */
    public function summarize(array $history, array $catalog, array $calendar): array
    {
        $profiles = array_column($catalog, null, 'id');
        $activities = [];
        $unitsWithMeasurements = 0;
        usort($history, static fn (array $a, array $b): int => ($b['finishedAt'] ?? 0) <=> ($a['finishedAt'] ?? 0));

        foreach ($history as $sessionIndex => $entry) {
            if (! isset($entry['finishedAt'])) {
                continue;
            }

            $logs = [];
            foreach ($entry['logs'] ?? [] as $log) {
                [$position, $set] = explode(':', $log['slot'], 2);
                $log['set'] = (int) $set;
                $logs[(int) $position][] = $log;
            }

            if ($logs !== []) {
                ++$unitsWithMeasurements;
            }

            foreach ($entry['items'] ?? [] as $position => $item) {
                $exerciseId = $item['id'];
                $sets = $logs[$position] ?? [];
                usort($sets, static fn (array $a, array $b): int => $a['set'] <=> $b['set']);
                $practiceNote = ($entry['feedbackExercise'] ?? null) === $exerciseId ? ($entry['feedback'] ?? null) : null;
                if ($sets === [] && $practiceNote === null) {
                    continue;
                }

                $profile = $profiles[$exerciseId] ?? [];
                $deviceSettings = array_column($profile['deviceSettings'] ?? [], null, 'id');
                $measurements = array_map(fn (array $log): array => $this->measurement($log, $deviceSettings), $sets);
                $seconds = array_column($measurements, 'seconds');
                $distance = array_column($measurements, 'metres');
                $responses = array_values(array_unique(array_filter(array_column($measurements, 'response'))));
                $calendarLabel = $this->scheduledLabel($entry, $calendar);
                $observed = [
                    'at' => $entry['finishedAt'],
                    'sessionIndex' => $sessionIndex,
                    'sessionName' => $entry['name'],
                    'scheduledFor' => $entry['scheduledFor'] ?? null,
                    'planName' => $entry['programName'] ?? $calendarLabel,
                    'source' => 'training_log',
                    'recordedSets' => count($sets),
                    'plannedSets' => $item['sets'],
                    'plannedRestSeconds' => $item['rest'] ?? null,
                    'exerciseCompleted' => count($sets) >= $item['sets'],
                    'seconds' => count(array_filter($seconds, 'is_numeric')) ? array_sum($seconds) : null,
                    'metres' => count(array_filter($distance, 'is_numeric')) ? array_sum($distance) : null,
                    'response' => count($responses) === 1 ? $responses[0] : null,
                    'responsesRecorded' => count(array_filter(array_column($measurements, 'response'))),
                    'mixedResponses' => count($responses) > 1,
                    'practiceNote' => $practiceNote,
                    'sets' => $measurements,
                ];

                if (! isset($activities[$exerciseId])) {
                    $activities[$exerciseId] = [
                        'exerciseId' => $exerciseId,
                        'name' => $profile['name'] ?? $item['name'],
                        'movement' => $profile['movementLabel'] ?? $item['movementLabel'] ?? null,
                        'style' => $profile['style'] ?? $item['style'] ?? null,
                        'observations' => [],
                        'latest' => $observed,
                    ];
                }

                $activities[$exerciseId]['observations'][] = $observed;
            }
        }

        foreach ($activities as &$activity) {
            $activity['latestMeasured'] = null;
            $activity['comparableObservations'] = [];
            $signature = null;
            foreach ($activity['observations'] as $observation) {
                if ($observation['recordedSets'] === 0) {
                    continue;
                }

                $candidate = $this->comparisonSignature($observation);
                if ($activity['latestMeasured'] === null) {
                    $activity['latestMeasured'] = $observation;
                    $signature = $candidate;
                } elseif ($signature !== null && $candidate === $signature && $observation['sessionIndex'] !== $activity['latestMeasured']['sessionIndex']) {
                    $activity['comparableObservations'][] = [
                        'at' => $observation['at'],
                        'recordedSets' => $observation['recordedSets'],
                        'response' => $observation['response'],
                        'responsesRecorded' => $observation['responsesRecorded'],
                        'mixedResponses' => $observation['mixedResponses'],
                    ];
                }
            }
        }

        unset($activity);

        return ['activities' => array_values($activities), 'unitsWithMeasurements' => $unitsWithMeasurements];
    }

    /**
     * @param array<string, mixed> $observation
     *
     * @return list<array<string, mixed>|int|null>|null
     */
    private function comparisonSignature(array $observation): array|null
    {
        if (! $observation['exerciseCompleted']) {
            return null;
        }

        $signature = [];
        foreach ($observation['sets'] as $set) {
            if ($set['context'] === null || ($set['repetitions'] === null && $set['seconds'] === null && $set['metres'] === null)) {
                return null;
            }

            $signature[] = array_intersect_key($set, array_flip(['context', 'repetitions', 'weight', 'deviceLoad', 'devicePace', 'seconds', 'metres', 'kind', 'discipline', 'ascent', 'power', 'treadmillPhases', 'deviceMeasurements', 'restBefore']));
        }

        return [$observation['plannedRestSeconds'], ...$signature];
    }

    /**
     * @param array<string, mixed> $log
     * @param array<string, mixed> $deviceSettings
     *
     * @return array<string, mixed>
     */
    private function measurement(array $log, array $deviceSettings): array
    {
        $analysis = $log['analysis'] ?? [];
        $context = trim($analysis['execution'] ?? '');
        $response = $analysis['response'] ?? null;

        $deviceMeasurements = $log['deviceMeasurements'] ?? [];
        ksort($deviceMeasurements);
        $deviceLoads = array_filter($deviceMeasurements, static fn (mixed $value, string $field): bool => ($deviceSettings[$field]['measurement']['role'] ?? null) === 'load' && is_numeric($value), ARRAY_FILTER_USE_BOTH);
        $devicePaces = array_filter($deviceMeasurements, static fn (mixed $value, string $field): bool => ($deviceSettings[$field]['measurement']['role'] ?? null) === 'pace' && is_numeric($value), ARRAY_FILTER_USE_BOTH);
        $paceField = count($devicePaces) === 1 && ($log['duration'] ?? null) !== null ? array_key_first($devicePaces) : null;
        $loadField = count($deviceLoads) === 1 && ($log['reps'] ?? null) !== null ? array_key_first($deviceLoads) : null;

        return [
            'deviceMeasurements' => $deviceMeasurements,
            'deviceConditions' => array_filter($deviceMeasurements, static fn (string $field): bool => $field !== $loadField && $field !== $paceField
                && ($deviceSettings[$field]['measurement']['role'] ?? null) !== 'outcome', ARRAY_FILTER_USE_KEY),
            'devicePace' => $paceField === null ? null : ['id' => $paceField, 'value' => $devicePaces[$paceField]],
            'deviceLoad' => $loadField === null ? null : ['id' => $loadField, 'label' => $deviceSettings[$loadField]['name'], 'value' => $deviceLoads[$loadField]],
            'kind' => $analysis['kind'] ?? null,
            'discipline' => $analysis['discipline'] ?? null,
            'ascent' => $analysis['ascent'] ?? null,
            'treadmillPhases' => $log['treadmillPhases'] ?? null,
            'repetitions' => $log['reps'] ?? null,
            'weight' => ($log['reps'] ?? null) === null ? null : ($log['weight'] ?? null),
            'seconds' => $log['duration'] ?? null,
            'metres' => $log['distance'] ?? null,
            'effort' => $log['effort'] ?? null,
            'reserve' => $analysis['reserve'] ?? null,
            'restBefore' => $analysis['restBefore'] ?? null,
            'heartRate' => $analysis['heartRate'] ?? null,
            'power' => $analysis['power'] ?? null,
            'context' => $context !== '' ? $context : null,
            'response' => in_array($response, self::RESPONSES, true) ? $response : null,
        ];
    }

    /**
     * @param array<string, mixed> $entry
     * @param list<array<string, mixed>> $calendar
     */
    private function scheduledLabel(array $entry, array $calendar): string|null
    {
        if (! isset($entry['programId'], $entry['scheduledFor'])) {
            return null;
        }

        foreach (array_reverse($calendar) as $version) {
            if ($version['from'] <= $entry['scheduledFor']) {
                return $version['programId'] === $entry['programId'] ? ($version['programName'] ?? null) : null;
            }
        }

        return null;
    }
}
