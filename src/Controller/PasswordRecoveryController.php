<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Users;
use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Mime\Email;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;

use function bin2hex;
use function filter_var;
use function hash;
use function hash_equals;
use function is_string;
use function json_decode;
use function mb_strlen;
use function mb_strtolower;
use function preg_match;
use function random_bytes;
use function rawurlencode;
use function rtrim;
use function str_contains;
use function str_starts_with;
use function strlen;
use function time;
use function trim;

use const FILTER_VALIDATE_EMAIL;

#[AsController]
final class PasswordRecoveryController
{
    #[Route('/api/account/password/request', name: 'account_password_request', methods: ['POST'])]
    public function requestLink(
        Request $request,
        EntityManagerInterface $entities,
        Connection $database,
        MailerInterface $mailer,
        LoggerInterface $logger,
        RateLimiterFactory $accountRecoveryLimiter,
        #[Autowire('%env(ACCOUNT_RESET_ORIGIN)%')]
        string $origin,
        #[Autowire('%env(ACCOUNT_MAIL_FROM)%')]
        string $sender,
    ): JsonResponse {
        $limit = $accountRecoveryLimiter->create('request:' . ($request->getClientIp() ?? 'unknown'))->consume();
        if (! $limit->isAccepted()) {
            return new JsonResponse(['message' => 'Zu viele Versuche. Bitte warte einen Moment.'], 429);
        }

        $payload = json_decode($request->getContent(), true);
        $email = $payload['email'] ?? null;
        if (! is_string($email) || ! filter_var(trim($email), FILTER_VALIDATE_EMAIL) || strlen(trim($email)) > 250) {
            return new JsonResponse(['message' => 'Gib eine gültige E-Mail-Adresse ein.'], 422);
        }

        $email = mb_strtolower(trim($email));
        $response = new JsonResponse(['message' => 'Wenn zu dieser Adresse ein Konto besteht, erhältst du einen Link zum Zurücksetzen.'], 202);
        $user = $entities->getRepository(Users::class)->findOneBy(['email' => $email]);
        if (! $user instanceof Users) {
            return $response;
        }

        $id = $user->getId()->toString();
        $secret = bin2hex(random_bytes(32));
        $stored = 'password-reset:' . (time() + 1800) . ':' . hash('sha256', $secret);
        $database->update('users', ['validate_hash' => $stored], ['id' => $id]);
        $link = rtrim($origin, '/') . '/passwort-neu#token=' . $id . '.' . $secret;
        $redirect = $payload['redirect'] ?? null;
        if (
            is_string($redirect) && strlen($redirect) <= 2000 && str_starts_with($redirect, '/')
            && ! str_starts_with($redirect, '//') && ! str_contains($redirect, '\\')
            && ! preg_match('/[\x00-\x20\x7F]/', $redirect)
        ) {
            $link .= '&redirect=' . rawurlencode($redirect);
        }

        try {
            $mailer->send((new Email())->from($sender)->to($email)
                ->subject('Passwort für den Trainingsmanager zurücksetzen')
                ->text("Öffne diesen Link innerhalb von 30 Minuten, um dein Passwort zu ändern:\n\n" . $link
                    . "\n\nFalls du keinen Link angefordert hast, kannst du diese Nachricht ignorieren."));
        } catch (TransportExceptionInterface) {
            $database->update('users', ['validate_hash' => null], ['id' => $id, 'validate_hash' => $stored]);
            $logger->error('Password recovery email could not be delivered.');
        }

        return $response;
    }

    #[Route('/api/account/password/reset', name: 'account_password_reset', methods: ['POST'])]
    public function reset(
        Request $request,
        EntityManagerInterface $entities,
        Connection $database,
        UserPasswordHasherInterface $hasher,
        RateLimiterFactory $accountRecoveryLimiter,
    ): JsonResponse {
        $limit = $accountRecoveryLimiter->create('reset:' . ($request->getClientIp() ?? 'unknown'))->consume();
        if (! $limit->isAccepted()) {
            return new JsonResponse(['message' => 'Zu viele Versuche. Bitte warte einen Moment.'], 429);
        }

        $payload = json_decode($request->getContent(), true);
        $token = $payload['token'] ?? null;
        $password = $payload['password'] ?? null;
        if (! is_string($token) || ! preg_match('/^([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\.([a-f0-9]{64})$/D', $token, $parts)) {
            return $this->invalidLink();
        }

        if (! is_string($password) || mb_strlen($password) < 12 || strlen($password) > 72) {
            return new JsonResponse(['message' => 'Wähle ein Passwort mit mindestens 12 Zeichen und höchstens 72 Byte.'], 422);
        }

        $user = $entities->getRepository(Users::class)->find($parts[1]);
        if (
            ! $user instanceof Users || ! preg_match('/^password-reset:([0-9]+):([a-f0-9]{64})$/D', $user->getValidateHash() ?? '', $stored)
            || (int) $stored[1] < time() || ! hash_equals($stored[2], hash('sha256', $parts[2]))
        ) {
            return $this->invalidLink();
        }

        $newPassword = $hasher->hashPassword($user, $password);
        $changed = $database->transactional(static function (Connection $connection) use ($user, $stored, $newPassword): bool {
            $changed = $connection->update('users', ['password' => $newPassword, 'validate_hash' => null], [
                'id' => $user->getId()->toString(),
                'validate_hash' => $stored[0],
            ]);
            if ($changed !== 1) {
                return false;
            }

            $connection->delete('refresh_tokens', ['username' => $user->getUserIdentifier()]);

            return true;
        });

        return $changed ? new JsonResponse(null, 204) : $this->invalidLink();
    }

    private function invalidLink(): JsonResponse
    {
        return new JsonResponse(['message' => 'Dieser Link ist ungültig oder abgelaufen. Fordere einen neuen Link an.', 'invalidLink' => true], 422);
    }
}
