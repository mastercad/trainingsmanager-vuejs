<?php

declare(strict_types=1);

namespace App\Repository;

use Doctrine\DBAL\Connection;

use function array_map;
use function hash_equals;

final class KaderblickTokenRepository
{
    public function __construct(private readonly Connection $database)
    {
    }

    /** @return list<array{id: string, label: string, application: string|null, createdAt: int, lastUsedAt: int|null}> */
    public function list(string $owner): array
    {
        $rows = $this->database->fetchAllAssociative(
            'SELECT digest, label, application, created_at, last_used_at FROM training_export_tokens WHERE owner_id = ? ORDER BY created_at DESC, digest',
            [$owner]
        );

        return array_map(static fn (array $row): array => [
            'id' => $row['digest'],
            'label' => $row['label'],
            'application' => $row['application'],
            'createdAt' => (int) $row['created_at'],
            'lastUsedAt' => $row['last_used_at'] === null ? null : (int) $row['last_used_at'],
        ], $rows);
    }

    public function create(string $owner, string $digest, string $label, string|null $application, int $now): void
    {
        $this->database->insert('training_export_tokens', [
            'owner_id' => $owner,
            'digest' => $digest,
            'label' => $label,
            'application' => $application,
            'created_at' => $now,
        ]);
    }

    public function revoke(string $owner, string $digest): void
    {
        $this->database->delete('training_export_tokens', ['owner_id' => $owner, 'digest' => $digest]);
    }

    public function markUsed(string $digest, int $now): string|null
    {
        return $this->database->transactional(static function (Connection $database) use ($digest, $now): string|null {
            $owner = $database->fetchOne('SELECT owner_id FROM training_export_tokens WHERE digest = ? FOR UPDATE', [$digest]);
            if ($owner === false) {
                return null;
            }

            $database->update('training_export_tokens', ['last_used_at' => $now], ['digest' => $digest]);

            return (string) $owner;
        });
    }

    public function grant(string $owner, string $digest, string $challenge, int $now): void
    {
        $this->database->executeStatement('DELETE FROM training_export_grants WHERE owner_id = ? AND expires_at <= ?', [$owner, $now]);
        $this->database->insert('training_export_grants', [
            'owner_id' => $owner,
            'digest' => $digest,
            'challenge' => $challenge,
            'expires_at' => $now + 300,
        ]);
    }

    public function redeem(string $grant, string $challenge, string $token, int $now): bool
    {
        return $this->database->transactional(function (Connection $database) use ($grant, $challenge, $token, $now): bool {
            $row = $database->fetchAssociative('SELECT owner_id, expires_at, challenge FROM training_export_grants WHERE digest = ? FOR UPDATE', [$grant]);
            if ($row === false || (int) $row['expires_at'] <= $now || ! hash_equals($row['challenge'], $challenge)) {
                return false;
            }

            $database->delete('training_export_grants', ['digest' => $grant]);
            $this->create($row['owner_id'], $token, 'Kaderblick', 'kaderblick', $now);

            return true;
        });
    }
}
