<?php

declare(strict_types=1);

namespace App\DataFixtures;

use App\Entity\Users;
use Doctrine\DBAL\Connection;
use Doctrine\Persistence\ObjectManager;
use LogicException;

use function array_intersect_key;
use function array_key_exists;
use function file_get_contents;
use function implode;
use function in_array;
use function json_decode;
use function json_encode;

use const JSON_THROW_ON_ERROR;

final class TrainingCatalogLoader
{
    private const array IDENTITIES = [
        'muscle_groups' => 'seo_link',
        'muscles' => 'seo_link',
        'device_groups' => 'seo_link',
        'device_options' => 'name',
        'exercise_options' => 'name',
        'exercise_types' => 'name',
        'devices' => 'seo_link',
        'exercises' => 'seo_link',
        'training_plan_layouts' => 'name',
        'widgets' => 'name',
        'user_state' => 'name',
    ];

    private const array LINKS = [
        'muscle_x_muscle_group' => ['muscle', 'muscle_group'],
        'device_x_device_group' => ['device', 'device_group'],
        'device_x_device_option' => ['device', 'device_option'],
        'exercise_x_device' => ['exercise', 'device'],
        'exercise_x_device_option' => ['exercise', 'device_option'],
        'exercise_x_exercise_option' => ['exercise', 'exercise_option'],
        'exercise_x_exercise_type' => ['exercise', 'exercise_type'],
        'exercise_x_muscle' => ['exercise', 'muscle'],
    ];

    private const array REFERENCES = [
        'muscle' => 'muscles',
        'muscle_group' => 'muscle_groups',
        'device' => 'devices',
        'replacement_device' => 'devices',
        'device_group' => 'device_groups',
        'device_option' => 'device_options',
        'exercise' => 'exercises',
        'easier_variant_id' => 'exercises',
        'exercise_option' => 'exercise_options',
        'exercise_type' => 'exercise_types',
    ];

    public function __construct(
        private readonly Connection $database,
        private readonly MovementPatternLoader $movements,
    ) {
    }

    public function load(ObjectManager $manager): void
    {
        $creator = $this->catalogueCreator($manager);
        $this->movements->load();
        $catalogue = json_decode(file_get_contents(__DIR__ . '/training-catalogue.json'), true, flags: JSON_THROW_ON_ERROR);
        $ids = $this->loadEntries($catalogue, $creator);
        $this->loadEntries($this->exerciseAdditions(), $creator, $ids, true);
        $this->loadPrescriptions();
        $this->loadDeviceMeasurements();
    }

    public function loadExerciseAdditions(ObjectManager $manager): void
    {
        $ids = [];
        foreach (['devices', 'device_groups', 'exercise_types', 'muscles'] as $table) {
            $ids[$table] = $this->database->fetchAllKeyValue('SELECT ' . self::IDENTITIES[$table] . ', id FROM ' . $table);
        }

        $this->loadEntries($this->exerciseAdditions(), $this->catalogueCreator($manager), $ids, true);
        $this->loadPrescriptions();
        $this->loadDeviceMeasurements();
    }

    public function loadDeviceMeasurements(): int
    {
        $definitions = json_decode(file_get_contents(__DIR__ . '/training-device-measurements.json'), true, flags: JSON_THROW_ON_ERROR);
        $links = json_decode(file_get_contents(__DIR__ . '/training-device-measurement-links.json'), true, flags: JSON_THROW_ON_ERROR);
        $creator = $this->database->fetchOne('SELECT creator FROM device_options WHERE creator IS NOT NULL ORDER BY id LIMIT 1');
        if ($creator === false) {
            return 0;
        }

        $count = 0;
        foreach ($definitions as $name => $definition) {
            $optionId = $this->database->fetchOne('SELECT id FROM device_options WHERE name = ?', [$name]);
            if ($optionId === false) {
                $optionId = $this->saveEntry('device_options', ['name' => $name], ['name' => $name, 'default_value' => 'Falls vorhanden erfassen'], $creator, true);
            }

            $count += $this->database->executeStatement(
                'UPDATE device_options SET measurement = ? WHERE id = ? AND measurement IS NULL',
                [json_encode($definition, JSON_THROW_ON_ERROR), $optionId]
            );
            if (! isset($definition['role'])) {
                continue;
            }

            $count += $this->database->executeStatement(
                "UPDATE device_options SET measurement = JSON_SET(measurement, '$.role', ?) WHERE id = ? AND JSON_EXTRACT(measurement, '$.role') IS NULL",
                [$definition['role'], $optionId]
            );
        }

        foreach ($links as $slug => $options) {
            $deviceId = $this->database->fetchOne('SELECT id FROM devices WHERE seo_link = ? AND replacement_device IS NULL', [$slug]);
            if ($deviceId === false) {
                continue;
            }

            foreach ($options as $name) {
                $count += $this->database->executeStatement(
                    'INSERT INTO device_x_device_option (device, device_option, device_option_value, creator)
                     SELECT ?, id, ?, ? FROM device_options
                     WHERE name = ? AND NOT EXISTS (
                         SELECT 1 FROM device_x_device_option linked WHERE linked.device = ? AND linked.device_option = device_options.id
                     )',
                    [$deviceId, 'Falls vorhanden erfassen', $creator, $name, $deviceId]
                );
            }
        }

        return $count;
    }

    /** @return array<string, list<array<string, mixed>>> */
    private function exerciseAdditions(): array
    {
        $entries = json_decode(file_get_contents(__DIR__ . '/training-exercise-additions.json'), true, flags: JSON_THROW_ON_ERROR);
        foreach ($entries['exercises'] as &$exercise) {
            $exercise['prescriptions'] = json_encode($exercise['prescriptions'], JSON_THROW_ON_ERROR);
        }

        return $entries;
    }

    private function catalogueCreator(ObjectManager $manager): string
    {
        $manager->flush();
        $creator = null;
        foreach ($manager->getRepository(Users::class)->findAll() as $user) {
            if (in_array('ROLE_ADMIN', $user->getRoles(), true)) {
                $creator = (string) $user->getId();

                break;
            }
        }

        if ($creator === null) {
            throw new LogicException('The training catalogue needs an existing administrator as its creator.');
        }

        return $creator;
    }

    /**
     * @param array<string, list<array<string, mixed>>> $catalogue
     * @param array<string, array<string, int|string>> $ids
     *
     * @return array<string, array<string, int|string>>
     */
    private function loadEntries(array $catalogue, string $creator, array $ids = [], bool $insertOnly = false): array
    {
        foreach (self::IDENTITIES as $table => $column) {
            foreach ($catalogue[$table] ?? [] as $entry) {
                $key = $entry[$column];
                $values = $entry;
                unset($values['replacement_device'], $values['easier_variant_id']);
                $ids[$table][$key] = $this->saveEntry($table, [$column => $key], $values, $creator, $insertOnly);
            }
        }

        foreach ($catalogue as $table => $entries) {
            foreach ($entries as $entry) {
                $references = array_intersect_key(self::REFERENCES, $entry);
                foreach ($references as $column => $target) {
                    if ($entry[$column] === null) {
                        continue;
                    }

                    $entry[$column] = $ids[$target][$entry[$column]];
                }

                if (isset(self::IDENTITIES[$table])) {
                    if ($references !== [] && ! $insertOnly) {
                        $id = $ids[$table][$entry[self::IDENTITIES[$table]]];
                        $this->database->update($table, array_intersect_key($entry, $references), ['id' => $id]);
                    }

                    continue;
                }

                [$left, $right] = self::LINKS[$table];
                $this->saveEntry($table, [$left => $entry[$left], $right => $entry[$right]], $entry, $creator, $insertOnly);
            }
        }

        return $ids;
    }

    public function loadPrescriptions(): int
    {
        $raw = file_get_contents(__DIR__ . '/training-prescriptions.json');
        if ($raw === false) {
            throw new LogicException('The training prescriptions fixture is missing.');
        }

        $count = 0;
        foreach (json_decode($raw, true, flags: JSON_THROW_ON_ERROR) as $slug => $prescriptions) {
            $count += $this->database->executeStatement(
                'UPDATE exercises SET prescriptions = ? WHERE seo_link = ? AND prescriptions IS NULL',
                [json_encode($prescriptions, JSON_THROW_ON_ERROR), $slug],
            );
        }

        $goals = json_decode(file_get_contents(__DIR__ . '/training-goal-presets.json'), true, flags: JSON_THROW_ON_ERROR);
        foreach ($goals as $key => $goal) {
            $target = '$."' . $key . '"';
            $source = '$."' . $goal['sourcePreset'] . '"';
            $count += $this->database->executeStatement(
                'UPDATE exercises
                 SET prescriptions = JSON_SET(prescriptions, ?, JSON_SET(JSON_EXTRACT(prescriptions, ?), "$.label", ?))
                 WHERE JSON_CONTAINS_PATH(prescriptions, "one", ?) AND NOT JSON_CONTAINS_PATH(prescriptions, "one", ?)',
                [$target, $source, $goal['label'], $source, $target],
            );
        }

        return $count;
    }

    /**
     * @param array<string, int|string|null> $identity
     * @param array<string, mixed> $values
     */
    private function saveEntry(string $table, array $identity, array $values, string $creator, bool $insertOnly): int
    {
        $conditions = [];
        $parameters = [];
        foreach ($identity as $column => $value) {
            if ($value === null) {
                $conditions[] = $column . ' IS NULL';
            } else {
                $conditions[] = $column . ' = ?';
                $parameters[] = $value;
            }
        }

        $matches = $this->database->fetchFirstColumn('SELECT id FROM ' . $table . ' WHERE ' . implode(' AND ', $conditions), $parameters);
        if (array_key_exists(1, $matches)) {
            throw new LogicException('The catalogue identity is ambiguous in ' . $table . '.');
        }

        if ($matches === []) {
            $this->database->insert($table, $values + ['creator' => $creator]);

            return (int) $this->database->lastInsertId();
        }

        $id = (int) $matches[0];
        if ($insertOnly) {
            return $id;
        }

        if ($table === 'exercises') {
            unset($values['movement_pattern']);
        }

        $this->database->update($table, $values, ['id' => $id]);

        return $id;
    }
}
