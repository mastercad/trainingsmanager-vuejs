<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Users;
use App\Service\GoogleSignInClient;
use App\Service\KaderblickSignInClient;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Security\Http\Authentication\AuthenticationSuccessHandler;
use RuntimeException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\Annotation\Route;
use Symfony\Contracts\HttpClient\Exception\ExceptionInterface;

use function bin2hex;
use function filter_var;
use function hash_equals;
use function is_array;
use function is_string;
use function mb_strtolower;
use function mb_substr;
use function preg_match;
use function random_bytes;
use function strlen;
use function time;

use const FILTER_VALIDATE_EMAIL;

#[Route('/api/auth/{provider}', requirements: ['provider' => 'google|kaderblick'])]
final class SocialSignInController extends AbstractController
{
    private const string REQUEST_KEY = '_sign_in_request';
    private const string GRANT_KEY = '_sign_in_grant';

    public function __construct(
        private readonly GoogleSignInClient $google,
        private readonly KaderblickSignInClient $kaderblick,
        private readonly EntityManagerInterface $entities,
        private readonly UserPasswordHasherInterface $passwords,
        private readonly AuthenticationSuccessHandler $loginHandler,
    ) {
    }

    #[Route('/availability', methods: ['GET'])]
    public function availability(string $provider): JsonResponse
    {
        return $this->json(['available' => $this->client($provider)->isConfigured()], headers: ['Cache-Control' => 'no-store']);
    }

    #[Route('/start', methods: ['GET'])]
    public function start(Request $request, string $provider): Response
    {
        if (! $this->client($provider)->isConfigured()) {
            return $this->loginPage($provider, 'unavailable');
        }

        $redirect = $request->query->get('redirect', '/home');
        if (! is_string($redirect) || strlen($redirect) > 512 || preg_match('~^/(?![/\\\\])[^\\\\[:cntrl:]]*$~D', $redirect) !== 1) {
            $redirect = '/home';
        }

        return new RedirectResponse($this->startFlow($request, $provider, $redirect), 303, ['Cache-Control' => 'no-store']);
    }

    #[Route('/link', methods: ['POST'])]
    public function link(Request $request, string $provider): JsonResponse
    {
        $user = $this->getUser();
        if (! $user instanceof Users || ! $this->client($provider)->isConfigured()) {
            throw $this->createAccessDeniedException();
        }

        return $this->json([
            'url' => $this->startFlow($request, $provider, '/profil', $user->getId()->toString()),
        ], headers: ['Cache-Control' => 'no-store']);
    }

    #[Route('/callback', methods: ['GET'])]
    public function callback(Request $request, string $provider): RedirectResponse
    {
        $session = $request->getSession();
        $pending = $session->get($provider . self::REQUEST_KEY);
        $state = $request->query->get('state');
        if (! is_array($pending) || ! is_string($state) || ! hash_equals($pending['state'], $state) || $pending['until'] <= time()) {
            return $this->loginPage($provider, 'failed');
        }

        $session->remove($provider . self::REQUEST_KEY);
        $failure = $pending['owner'] === null ? $this->loginPage($provider, 'failed') : $this->profilePage($provider, 'failed');
        if ($request->query->get('error') === 'access_denied') {
            return $pending['owner'] === null ? $this->loginPage($provider, 'cancelled') : $this->profilePage($provider, 'cancelled');
        }

        $code = $request->query->get('code');
        if (! $this->client($provider)->isConfigured() || ! is_string($code) || $code === '' || strlen($code) > 2048) {
            return $failure;
        }

        try {
            $identity = $this->client($provider)->identity($code, $pending['verifier']);
        } catch (ExceptionInterface | RuntimeException) {
            return $failure;
        }

        $subject = $identity['sub'] ?? null;
        $email = $identity['email'] ?? null;
        if (
            ! is_string($subject) || $subject === '' || strlen($subject) > 255 || ! is_string($email)
            || strlen($email) > 250 || ! filter_var($email, FILTER_VALIDATE_EMAIL) || ($identity['email_verified'] ?? null) !== true
        ) {
            return $failure;
        }

        $users = $this->entities->getRepository(Users::class);
        $linked = $users->findOneBy([$provider . 'Subject' => $subject]);
        if ($pending['owner'] !== null) {
            $owner = $users->find($pending['owner']);
            if (
                ! $owner instanceof Users || ($linked !== null && $owner !== $linked)
                || ($owner->getSocialSubject($provider) !== null && $owner->getSocialSubject($provider) !== $subject)
            ) {
                return $this->profilePage($provider, 'conflict');
            }

            try {
                $owner->setSocialSubject($provider, $subject);
                $this->entities->flush();
            } catch (UniqueConstraintViolationException) {
                return $this->profilePage($provider, 'conflict');
            }

            return $this->profilePage($provider, 'linked');
        }

        $email = mb_strtolower($email);
        if ($linked === null && $users->findOneBy(['email' => $email]) !== null) {
            return $this->loginPage($provider, 'link_required');
        }

        if (! $linked instanceof Users) {
            $given = $identity['given_name'] ?? null;
            $family = $identity['family_name'] ?? null;
            $linked = (new Users())
                ->setEmail($email)
                ->setLogin($email)
                ->setFirstName(is_string($given) ? mb_substr($given, 0, 250) : '')
                ->setLastName(is_string($family) ? mb_substr($family, 0, 250) : '')
                ->setRoles(['ROLE_USER']);
            $linked->setSocialSubject($provider, $subject);
            $linked->setPassword($this->passwords->hashPassword($linked, bin2hex(random_bytes(32))));
            try {
                $this->entities->persist($linked);
                $this->entities->flush();
            } catch (UniqueConstraintViolationException) {
                return $this->loginPage($provider, 'link_required');
            }
        }

        $session->migrate(true);
        $session->set($provider . self::GRANT_KEY, ['id' => $linked->getId()->toString(), 'until' => time() + 60, 'redirect' => $pending['redirect']]);

        return $this->loginPage($provider, 'complete');
    }

    #[Route('/finish', methods: ['POST'])]
    public function finish(Request $request, string $provider): Response
    {
        $grant = $request->getSession()->remove($provider . self::GRANT_KEY);
        $user = is_array($grant) && $grant['until'] > time()
            ? $this->entities->getRepository(Users::class)->find($grant['id'])
            : null;
        if (! $user instanceof Users) {
            return $this->json(['message' => 'Diese Anmeldung ist abgelaufen.'], 401, ['Cache-Control' => 'no-store']);
        }

        $response = $this->loginHandler->handleAuthenticationSuccess($user, data: ['redirect' => $grant['redirect']]);
        $response->headers->set('Cache-Control', 'no-store');

        return $response;
    }

    private function startFlow(Request $request, string $provider, string $redirect, string|null $owner = null): string
    {
        $state = bin2hex(random_bytes(32));
        $verifier = bin2hex(random_bytes(32));
        $request->getSession()->remove($provider . self::GRANT_KEY);
        $request->getSession()->set($provider . self::REQUEST_KEY, [
            'state' => $state,
            'verifier' => $verifier,
            'until' => time() + 600,
            'owner' => $owner,
            'redirect' => $redirect,
        ]);

        return $this->client($provider)->authorizationUrl($state, $verifier);
    }

    private function client(string $provider): GoogleSignInClient|KaderblickSignInClient
    {
        return $provider === 'google' ? $this->google : $this->kaderblick;
    }

    private function loginPage(string $provider, string $status): RedirectResponse
    {
        return new RedirectResponse('/login?' . $provider . '=' . $status, 303, ['Cache-Control' => 'no-store', 'Referrer-Policy' => 'no-referrer']);
    }

    private function profilePage(string $provider, string $status): RedirectResponse
    {
        return new RedirectResponse('/profil?' . $provider . '=' . $status, 303, ['Cache-Control' => 'no-store', 'Referrer-Policy' => 'no-referrer']);
    }
}
