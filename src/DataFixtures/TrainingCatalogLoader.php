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

        $this->movements->load();
        $catalogue = json_decode(file_get_contents(__DIR__ . '/training-catalogue.json'), true, flags: JSON_THROW_ON_ERROR);
        $ids = [];
        foreach (self::IDENTITIES as $table => $column) {
            foreach ($catalogue[$table] as $entry) {
                $key = $entry[$column];
                $values = $entry;
                unset($values['replacement_device'], $values['easier_variant_id']);
                $ids[$table][$key] = $this->saveEntry($table, [$column => $key], $values, $creator);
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
                    if ($references !== []) {
                        $id = $ids[$table][$entry[self::IDENTITIES[$table]]];
                        $this->database->update($table, array_intersect_key($entry, $references), ['id' => $id]);
                    }

                    continue;
                }

                [$left, $right] = self::LINKS[$table];
                $this->saveEntry($table, [$left => $entry[$left], $right => $entry[$right]], $entry, $creator);
            }
        }
    }

    /**
     * @param array<string, int|string|null> $identity
     * @param array<string, mixed> $values
     */
    private function saveEntry(string $table, array $identity, array $values, string $creator): int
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
        if ($table === 'exercises') {
            unset($values['movement_pattern']);
        }

        $this->database->update($table, $values, ['id' => $id]);

        return $id;
    }
}
