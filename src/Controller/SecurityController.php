<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Users;
use App\Form\UserType;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Ramsey\Uuid\Nonstandard\Uuid;
use RuntimeException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Annotation\Route;
use Symfony\Component\Serializer\Encoder\JsonEncoder;
use Symfony\Component\Serializer\SerializerInterface;

use function assert;
use function filter_var;
use function is_array;
use function is_string;
use function json_decode;
use function json_encode;
use function mb_strlen;
use function mb_strtolower;
use function strlen;
use function trim;

use const FILTER_VALIDATE_EMAIL;

final class SecurityController extends AbstractController
{
    public function __construct(private SerializerInterface $serializer, private JWTTokenManagerInterface $jWTManager)
    {
    }

    #[Route(path: '/login', name: 'login', methods: ['POST'])]
    public function loginAction(): JsonResponse
    {
        $user = $this->getUser();
        assert($user instanceof Users);

        if (! $user instanceof Users) {
            return new JsonResponse(null, Response::HTTP_FORBIDDEN, []);
        }

        $userClone = clone $user;
        $userClone->setPassword('');
        $token = $this->jWTManager->create($userClone);

        $data['isAuthenticated'] = true;
        $data['user'] = $this->serializer->serialize($userClone, JsonEncoder::FORMAT);
        $data['token'] = $token;

        return new JsonResponse(json_encode($data), Response::HTTP_OK, [], true);
    }

    #[Route(path: '/api/refresh', name: 'api_refresh', methods: ['POST'])]
    public function refreshAction(): JsonResponse
    {
        $user = $this->getUser();

        if (! $user instanceof Users) {
            return new JsonResponse(null, Response::HTTP_FORBIDDEN, []);
        }

        $userClone = clone $user;
        $userClone->setPassword('');
        $token = $this->jWTManager->create($userClone);

        $data['isAuthenticated'] = true;
        $data['user'] = $this->serializer->serialize($userClone, JsonEncoder::FORMAT);
        $data['token'] = $token;

        return new JsonResponse(json_encode($data), Response::HTTP_OK, [], true);
    }

    /** @throws RuntimeException */
    #[Route(path: '/logout', name: 'api_logout')]
    public function logoutAction(): never
    {
    }

    #[Route(path: '/api/account/register', name: 'public_account_registration', methods: ['POST'])]
    public function registerAccount(
        Request $request,
        UserPasswordHasherInterface $passwordHasher,
        EntityManagerInterface $entityManager,
        RateLimiterFactory $accountRegistrationLimiter,
    ): JsonResponse {
        $limit = $accountRegistrationLimiter->create($request->getClientIp() ?? 'unknown')->consume();
        if (! $limit->isAccepted()) {
            return new JsonResponse(['message' => 'Zu viele Versuche. Bitte warte einen Moment.'], Response::HTTP_TOO_MANY_REQUESTS);
        }

        $payload = json_decode($request->getContent(), true);
        if (! is_array($payload)) {
            return new JsonResponse(['message' => 'Das Formular konnte nicht gelesen werden.'], Response::HTTP_BAD_REQUEST);
        }

        $names = ['firstName' => 'Vorname', 'lastName' => 'Nachname'];
        $input = [];
        $errors = [];
        foreach ($names as $key => $label) {
            $input[$key] = is_string($payload[$key] ?? null) ? trim($payload[$key]) : '';
            if ($input[$key] !== '' && mb_strlen($input[$key]) <= 250) {
                continue;
            }

            $errors[$key] = $label . ' eingeben (maximal 250 Zeichen).';
        }

        $email = is_string($payload['email'] ?? null) ? mb_strtolower(trim($payload['email'])) : '';
        if (! filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 250) {
            $errors['email'] = 'Gib eine gültige E-Mail-Adresse ein.';
        }

        $passwords = $payload['plainPassword'] ?? null;
        $first = is_array($passwords) ? ($passwords['first'] ?? null) : null;
        $second = is_array($passwords) ? ($passwords['second'] ?? null) : null;
        if (! is_string($first) || mb_strlen($first) < 12 || strlen($first) > 72) {
            $errors['plainPassword'] = 'Wähle ein Passwort mit mindestens 12 Zeichen und höchstens 72 Byte.';
        } elseif ($first !== $second) {
            $errors['plainPassword'] = 'Die beiden Passwörter stimmen nicht überein.';
        }

        if ($errors !== []) {
            return new JsonResponse(['errors' => $errors], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $user = (new Users())
            ->setEmail($email)
            ->setLogin($email)
            ->setFirstName($input['firstName'])
            ->setLastName($input['lastName'])
            ->setRoles(['ROLE_USER']);
        $user->setPassword($passwordHasher->hashPassword($user, $first));
        $entityManager->persist($user);
        try {
            $entityManager->flush();
        } catch (UniqueConstraintViolationException) {
            return new JsonResponse(['errors' => ['email' => 'Für diese E-Mail-Adresse konnte kein Konto angelegt werden. Prüfe, ob du bereits ein Konto hast.']], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        return new JsonResponse(['created' => true], Response::HTTP_CREATED);
    }

    #[Route(path: '/register', name: 'user_registration', methods: ['POST'])]
    public function register(
        Request $request,
        UserPasswordHasherInterface $passwordHasher,
        EntityManagerInterface $entityManager,
    ): JsonResponse {
        $user = new Users();
        $form = $this->createForm(UserType::class, $user);
        $jsonData = json_decode($request->getContent(), true);

        $form->submit($jsonData);

        if ($form->isValid()) {
            $user->setPassword($passwordHasher->hashPassword($user, $user->getPlainPassword()));
            $user->setId(Uuid::uuid4());

            $entityManager->persist($user);
            $entityManager->flush();

            $userClone = clone $user;
            $userClone->setPassword('');
            $token = $this->jWTManager->create($userClone);

            $data['isAuthenticated'] = true;
            $data['user'] = $this->serializer->serialize($userClone, JsonEncoder::FORMAT);
            $data['token'] = $token;

            return new JsonResponse(json_encode($data), Response::HTTP_OK, [], true);
        }

        return new JsonResponse(
            json_encode(
                ['success' => false, 'errors' => $this->serializer->serialize($form, JsonEncoder::FORMAT)]
            ),
            Response::HTTP_OK,
            [],
            true
        );
    }
}
