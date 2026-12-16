<?php

declare(strict_types=1);

namespace App\Service;

use App\Repository\TrainingWorkspaceRepository;

use function array_flip;
use function array_intersect_key;
use function array_map;
use function hash;
use function is_array;

final class KaderblickTrainingExport
{
    public function __construct(
        private readonly TrainingWorkspaceRepository $workspace,
        private readonly TrainingLoadEvidence $evidence,
    ) {
    }

    /** @return array<string, mixed> */
    public function forOwner(string $owner): array
    {
        $document = $this->workspace->load($owner)['document'];
        $report = $this->evidence->summarize($document['history'], $this->workspace->catalog(), []);
        $activities = [];
        foreach ($report['activities'] as $activity) {
            $observations = [];
            foreach ($activity['observations'] as $observation) {
                if ($observation['recordedSets'] === 0) {
                    continue;
                }

                $record = array_intersect_key($observation, array_flip([
                    'at',
                    'sessionIndex',
                    'recordedSets',
                    'plannedSets',
                    'exerciseCompleted',
                    'seconds',
                    'metres',
                    'response',
                    'responsesRecorded',
                    'mixedResponses',
                ]));
                $record['sets'] = array_map(static fn (array $set): array => array_intersect_key($set, array_flip([
                    'kind',
                    'discipline',
                    'ascent',
                    'repetitions',
                    'weight',
                    'seconds',
                    'metres',
                    'effort',
                    'reserve',
                    'heartRate',
                    'power',
                    'restBefore',
                    'response',
                    'treadmillPhases',
                ])), $observation['sets']);
                foreach ($record['sets'] as &$set) {
                    if (! is_array($set['treadmillPhases'] ?? null)) {
                        continue;
                    }

                    $set['treadmillPhases'] = array_map(
                        static fn (array $phase): array => array_intersect_key($phase, array_flip(['at', 'speed', 'incline'])),
                        $set['treadmillPhases']
                    );
                }

                unset($set);
                $observations[] = $record;
            }

            if ($observations === []) {
                continue;
            }

            $activities[] = [
                'exerciseId' => $activity['exerciseId'],
                'name' => $activity['name'],
                'observations' => $observations,
            ];
        }

        return [
            'version' => 1,
            'subject' => hash('sha256', 'kaderblick:' . $owner),
            'activities' => $activities,
        ];
    }
}
