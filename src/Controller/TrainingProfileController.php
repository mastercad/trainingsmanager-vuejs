<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Users;
use DateTimeImmutable;
use Doctrine\DBAL\Connection;
use Symfony\Component\HttpFoundation\Exception\JsonException;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

use function array_diff;
use function array_diff_key;
use function array_intersect;
use function array_is_list;
use function array_map;
use function array_unique;
use function array_values;
use function count;
use function in_array;
use function intval;
use function is_array;
use function is_finite;
use function is_float;
use function is_int;
use function json_decode;
use function json_encode;
use function strlen;

use const JSON_THROW_ON_ERROR;

#[AsController]
#[IsGranted('IS_AUTHENTICATED_FULLY')]
#[Route('/api/training-profile')]
final class TrainingProfileController
{
    private const array FIELDS = [
        'weight' => ['Körpergewicht', 'kg', 5, 700, 'Möglichst dieselbe Waage und ähnliche Tageszeit.'],
        'height' => ['Körpergröße', 'cm', 30, 300, 'Barfuß aufrecht im Stehen messen.'],
        'waist' => ['Taillenumfang', 'cm', 10, 350, 'Das Band waagerecht oberhalb des Beckenkamms anlegen und nach normalem Ausatmen ablesen.'],
        'hip' => ['Hüftumfang', 'cm', 10, 350, 'An der breitesten Stelle über dem Gesäß waagerecht messen.'],
        'upperArmLeft' => ['Oberarm links', 'cm', 5, 180, 'Am Mittelpunkt zwischen Schulter und Ellbogen messen. Den Arm locker hängen lassen.'],
        'upperArmRight' => ['Oberarm rechts', 'cm', 5, 180, 'Am Mittelpunkt zwischen Schulter und Ellbogen messen. Den Arm locker hängen lassen.'],
        'thighLeft' => ['Oberschenkel links', 'cm', 5, 220, 'Auf halber Strecke zwischen Leistenfalte und oberem Kniescheibenrand messen.'],
        'thighRight' => ['Oberschenkel rechts', 'cm', 5, 220, 'Auf halber Strecke zwischen Leistenfalte und oberem Kniescheibenrand messen.'],
        'calfLeft' => ['Wade links', 'cm', 5, 160, 'An der stärksten Stelle mit lockerem Muskel messen.'],
        'calfRight' => ['Wade rechts', 'cm', 5, 160, 'An der stärksten Stelle mit lockerem Muskel messen.'],
        'chest' => ['Brustumfang', 'cm', 10, 350, 'Das Band auf gleicher Höhe um den Brustkorb führen und nach normalem Ausatmen messen.'],
    ];

    public function __construct(private readonly Connection $database)
    {
    }

    #[Route('', methods: ['GET'])]
    public function read(#[CurrentUser]
    Users $user): JsonResponse
    {
        $owner = $user->getId()->toString();
        $devices = $this->catalogueDevices();
        $equipment = $this->database->fetchFirstColumn('SELECT device_id FROM training_profile_equipment WHERE owner_id = ? ORDER BY device_id', [$owner]);
        $rows = $this->database->fetchAllAssociative('SELECT measured_on, measurements FROM training_body_measurements WHERE owner_id = ? ORDER BY measured_on', [$owner]);

        return new JsonResponse([
            'devices' => array_map(static fn (array $device): array => ['id' => (int) $device['id'], 'name' => $device['name']], $devices),
            'equipment' => array_values(array_intersect(array_map(intval(...), $equipment), array_map(static fn (array $device): int => (int) $device['id'], $devices))),
            'fields' => array_diff_key(self::FIELDS, ['height' => true]),
            'records' => array_map(static fn (array $row): array => [
                'date' => $row['measured_on'],
                'values' => json_decode($row['measurements'], true, flags: JSON_THROW_ON_ERROR),
            ], $rows),
        ], 200, ['Cache-Control' => 'no-store']);
    }

    #[Route('/equipment', methods: ['PUT'])]
    public function equipment(Request $request, #[CurrentUser]
    Users $user): JsonResponse
    {
        $ids = $this->input($request)['ids'] ?? null;
        if (! is_array($ids) || ! array_is_list($ids) || count($ids) > 500) {
            return $this->invalid();
        }

        $available = array_map(static fn (array $device): int => (int) $device['id'], $this->catalogueDevices());
        foreach ($ids as $id) {
            if (! is_int($id) || ! in_array($id, $available, true)) {
                return $this->invalid();
            }
        }

        $owner = $user->getId()->toString();
        $this->database->transactional(function () use ($owner, $ids, $available): void {
            $this->database->fetchOne('SELECT id FROM users WHERE id = ? FOR UPDATE', [$owner]);
            $saved = array_map(intval(...), $this->database->fetchFirstColumn(
                'SELECT device_id FROM training_profile_equipment WHERE owner_id = ?',
                [$owner]
            ));
            foreach (array_diff(array_intersect($saved, $available), $ids) as $id) {
                $this->database->delete('training_profile_equipment', ['owner_id' => $owner, 'device_id' => $id]);
            }

            foreach (array_diff(array_unique($ids), $saved) as $id) {
                $this->database->insert('training_profile_equipment', ['owner_id' => $owner, 'device_id' => $id]);
            }
        });

        return $this->read($user);
    }

    #[Route('/measurements/{date}', requirements: ['date' => '\d{4}-\d{2}-\d{2}'], methods: ['PUT', 'DELETE'])]
    public function measurement(string $date, Request $request, #[CurrentUser]
    Users $user): JsonResponse
    {
        $day = DateTimeImmutable::createFromFormat('!Y-m-d', $date);
        if (! $day || $day->format('Y-m-d') !== $date || $date < '1900-01-01' || $date > (new DateTimeImmutable('tomorrow'))->format('Y-m-d')) {
            return $this->invalid();
        }

        $owner = $user->getId()->toString();
        if ($request->isMethod('DELETE')) {
            $this->database->delete('training_body_measurements', ['owner_id' => $owner, 'measured_on' => $date]);

            return $this->read($user);
        }

        $values = $this->input($request)['values'] ?? null;
        if (! is_array($values) || ! $values) {
            return $this->invalid();
        }

        foreach ($values as $key => $value) {
            if (
                ! isset(self::FIELDS[$key]) || (! is_int($value) && ! is_float($value))
                || ! is_finite($value) || $value < self::FIELDS[$key][2] || $value > self::FIELDS[$key][3]
            ) {
                return $this->invalid();
            }
        }

        $this->database->executeStatement(
            'INSERT INTO training_body_measurements (owner_id, measured_on, measurements) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE measurements = VALUES(measurements)',
            [$owner, $date, json_encode($values, JSON_THROW_ON_ERROR)]
        );

        return $this->read($user);
    }

    /** @return list<array<string, mixed>> */
    private function catalogueDevices(): array
    {
        return $this->database->fetchAllAssociative(
            'SELECT DISTINCT d.id, d.name FROM exercise_x_device x
             JOIN exercises e ON e.id = x.exercise
             JOIN devices original ON original.id = x.device
             JOIN devices d ON d.id = COALESCE(original.replacement_device, original.id)
             WHERE e.catalog_selectable = 1 AND d.name IS NOT NULL
             ORDER BY d.name, d.id'
        );
    }

    /** @return array<string, mixed> */
    private function input(Request $request): array
    {
        if ($request->getContentTypeFormat() !== 'json' || strlen($request->getContent()) > 12000) {
            return [];
        }

        try {
            return $request->toArray();
        } catch (JsonException) {
            return [];
        }
    }

    private function invalid(): JsonResponse
    {
        return new JsonResponse(['message' => 'Prüfe die ausgewählten Geräte oder die eingegebenen Messwerte.'], 422);
    }
}
