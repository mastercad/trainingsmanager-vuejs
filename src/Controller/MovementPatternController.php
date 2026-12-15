<?php

declare(strict_types=1);

namespace App\Controller;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Symfony\Component\HttpFoundation\Exception\JsonException;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

use function bin2hex;
use function is_string;
use function mb_strlen;
use function preg_replace;
use function random_bytes;
use function trim;

#[AsController]
#[IsGranted('ROLE_ADMIN')]
final class MovementPatternController
{
    #[Route('/api/movement-patterns', methods: ['GET'])]
    public function list(Connection $db): JsonResponse
    {
        return new JsonResponse($db->fetchAllAssociative('SELECT id AS value, label FROM movement_patterns ORDER BY label'));
    }

    #[Route('/api/movement-patterns', methods: ['POST'])]
    #[Route('/api/movement-patterns/{id}', requirements: ['id' => '[a-z0-9-]{1,32}'], methods: ['PATCH'])]
    public function save(Request $request, Connection $db, string|null $id = null): JsonResponse
    {
        try {
            $input = $request->toArray();
        } catch (JsonException) {
            return new JsonResponse(['message' => 'Ungültige Eingabe.'], 422);
        }

        $label = is_string($input['label'] ?? null) ? preg_replace('/\s+/u', ' ', trim($input['label'])) : null;
        if ($label === null || $label === '' || mb_strlen($label) > 80) {
            return new JsonResponse(['message' => 'Gib eine Bezeichnung mit 1 bis 80 Zeichen ein.'], 422);
        }

        $create = $id === null;
        $id ??= 'custom-' . bin2hex(random_bytes(12));
        try {
            if ($create) {
                $db->insert('movement_patterns', ['id' => $id, 'label' => $label, 'primary_side' => 0]);
            } elseif (! $db->fetchOne('SELECT 1 FROM movement_patterns WHERE id = ?', [$id])) {
                return new JsonResponse(['message' => 'Dieses Bewegungsmuster ist nicht vorhanden.'], 404);
            } else {
                $db->update('movement_patterns', ['label' => $label], ['id' => $id]);
            }
        } catch (UniqueConstraintViolationException) {
            return new JsonResponse(['message' => 'Diese Bezeichnung ist bereits vergeben.'], 409);
        }

        return new JsonResponse(['value' => $id, 'label' => $label], $create ? 201 : 200);
    }
}
