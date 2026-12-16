<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Users;
use App\Repository\KaderblickTokenRepository;
use App\Service\KaderblickTrainingExport;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

use function bin2hex;
use function hash;
use function http_build_query;
use function is_string;
use function mb_strlen;
use function preg_match;
use function random_bytes;
use function time;
use function trim;

#[AsController]
final class KaderblickExportController
{
    public function __construct(
        private readonly KaderblickTokenRepository $tokens,
        private readonly KaderblickTrainingExport $export,
    ) {
    }

    #[Route('/api/account/kaderblick-token', methods: ['GET'])]
    public function list(#[CurrentUser]
    Users $user): JsonResponse
    {
        return $this->json(['tokens' => $this->tokens->list($user->getId()->toString())]);
    }

    #[Route('/api/account/kaderblick-token', methods: ['POST'])]
    public function issue(#[CurrentUser]
    Users $user, Request $request): JsonResponse
    {
        $label = $request->getPayload()->all()['label'] ?? null;
        if (! is_string($label) || trim($label) === '' || mb_strlen($label) > 80) {
            return $this->json(['message' => 'Invalid label'], 422);
        }

        $token = 'tm_kb_' . bin2hex(random_bytes(32));
        $this->tokens->create($user->getId()->toString(), hash('sha256', $token), trim($label), null, time());

        return $this->json(['token' => $token], 201);
    }

    #[Route('/api/account/kaderblick-token/{id}', requirements: ['id' => '[a-f0-9]{64}'], methods: ['DELETE'])]
    public function revoke(#[CurrentUser]
    Users $user, string $id): Response
    {
        $this->tokens->revoke($user->getId()->toString(), $id);

        return new Response(null, 204, ['Cache-Control' => 'no-store']);
    }

    #[Route('/api/account/kaderblick-authorize', methods: ['POST'])]
    public function authorize(#[CurrentUser]
    Users $user, Request $request): JsonResponse
    {
        $payload = $request->getPayload()->all();
        $challenge = $payload['challenge'] ?? null;
        $state = $payload['state'] ?? null;
        $origin = $payload['origin'] ?? null;
        if (
            ! is_string($challenge) || ! preg_match('/^[a-f0-9]{64}$/D', $challenge)
            || ! is_string($state) || ! preg_match('/^[a-f0-9]{64}$/D', $state)
            || ! is_string($origin) || ! preg_match('~^https://(?:staging\.)?kaderblick\.de$~D', $origin)
        ) {
            return $this->json(['message' => 'Invalid authorization request'], 422);
        }

        $code = bin2hex(random_bytes(32));
        $this->tokens->grant($user->getId()->toString(), hash('sha256', $code), $challenge, time());

        return $this->json([
            'code' => $code,
            'redirectUrl' => $origin . '/trainingsmanager-verbindung?' . http_build_query(['code' => $code, 'state' => $state]),
        ], 201);
    }

    #[Route('/api/integrations/kaderblick/v1/exchange', methods: ['POST'])]
    public function exchange(Request $request): JsonResponse
    {
        $input = $request->getPayload()->all();
        $code = $input['code'] ?? null;
        $verifier = $input['verifier'] ?? null;
        if (
            ! is_string($code) || ! preg_match('/^[a-f0-9]{64}$/D', $code)
            || ! is_string($verifier) || ! preg_match('/^[a-f0-9]{64}$/D', $verifier)
        ) {
            return $this->json(['message' => 'Invalid grant'], 422);
        }

        $token = 'tm_kb_' . bin2hex(random_bytes(32));
        if (! $this->tokens->redeem(hash('sha256', $code), hash('sha256', $verifier), hash('sha256', $token), time())) {
            return $this->json(['message' => 'Invalid grant'], 401);
        }

        return $this->json(['token' => $token], 201);
    }

    #[Route('/api/integrations/kaderblick/v1/training', methods: ['GET'])]
    public function read(Request $request): JsonResponse
    {
        $header = $request->headers->get('Authorization', '');
        $owner = preg_match('/^Bearer (tm_kb_[a-f0-9]{64})$/D', $header, $matches)
            ? $this->tokens->markUsed(hash('sha256', $matches[1]), time())
            : null;
        if ($owner === null) {
            $response = $this->json(['message' => 'Invalid integration token'], 401);
            $response->headers->set('WWW-Authenticate', 'Bearer');

            return $response;
        }

        return $this->json($this->export->forOwner($owner));
    }

    /** @param array<string, mixed> $data */
    private function json(array $data, int $status = 200): JsonResponse
    {
        return new JsonResponse($data, $status, ['Cache-Control' => 'no-store']);
    }
}
