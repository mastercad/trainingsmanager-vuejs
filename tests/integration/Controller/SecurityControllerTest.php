<?php

declare(strict_types=1);

namespace App\Tests\Integration\Controller;

use ApiPlatform\Symfony\Bundle\Test\ApiTestCase;
use ApiPlatform\Symfony\Bundle\Test\Client;
use App\Tests\ApiHelper;
use Symfony\Bundle\FrameworkBundle\Test\MailerAssertionsTrait;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Mime\Email;

use function bin2hex;
use function getenv;
use function json_decode;
use function json_encode;
use function preg_match;
use function random_bytes;

final class SecurityControllerTest extends ApiTestCase
{
    use MailerAssertionsTrait;

    private ApiHelper $apiHelper;

    private Client $client;

    public function setUp(): void
    {
        $this->client = self::createClient();
        $container = self::getContainer();

        $this->apiHelper = $container->get(ApiHelper::class);
        $this->apiHelper->init($this, $container, $this->client);
    }

    public function testLoginWorks(): void
    {
        $this->client->request(
            Request::METHOD_POST,
            '/login',
            [
                'headers' => ['CONTENT_TYPE' => 'application/json'],
                'body' => json_encode([
                    'email' => 'test@example.com',
                    'password' => (string) getenv('TRAINING_FIXTURE_PASSWORD')
                ])
            ]
        );

        self::assertResponseStatusCodeSame(200);
        self::assertResponseHeaderSame('content-type', 'application/json');
        self::assertResponseFormatSame('json');

        $response = json_decode($this->client->getResponse()->getContent(), true);
        self::assertIsArray($response);
        self::assertCount(3, $response);
        self::assertArrayHasKey('isAuthenticated', $response);
        self::assertTrue($response['isAuthenticated']);
        self::assertArrayHasKey('token', $response);
        self::assertIsString($response['token']);
        self::assertArrayHasKey('user', $response);
        self::assertIsString($response['user']);
    }

    public function testLoginWithWrongCredentials(): void
    {
        $this->client->request(
            Request::METHOD_POST,
            '/login',
            [
                'headers' => ['CONTENT_TYPE' => 'application/json'],
                'body' => json_encode([
                    'email' => 'test@example.com',
                    'password' => 'WrongPassword'
                ])
            ]
        );

        self::assertResponseStatusCodeSame(401);
        self::assertResponseHeaderSame('content-type', 'application/json');
        self::assertResponseFormatSame('json');

        $response = json_decode($this->client->getResponse()->getContent(false), true);
        self::assertIsArray($response);
        self::assertCount(1, $response);
        self::assertArrayHasKey('error', $response);
        self::assertSame('Invalid credentials.', $response['error']);
    }

    public function testLoginCheckWorks(): void
    {
        $this->client->request(
            Request::METHOD_POST,
            '/api/login_check',
            [
                'headers' => ['CONTENT_TYPE' => 'application/json'],
                'body' => json_encode([
                    'email' => 'test@example.com',
                    'password' => (string) getenv('TRAINING_FIXTURE_PASSWORD')
                ])
            ]
        );

        self::assertResponseStatusCodeSame(200);
        self::assertResponseHeaderSame('content-type', 'application/json');
        self::assertResponseFormatSame('json');

        $response = json_decode($this->client->getResponse()->getContent(), true);
        self::assertIsArray($response);
        self::assertArrayHasKey('token', $response);
        self::assertArrayHasKey('refresh_token', $response);
    }

    public function testLoginCheckWithWrongUser(): void
    {
        $this->client->request(
            Request::METHOD_POST,
            '/api/login_check',
            [
                'headers' => ['CONTENT_TYPE' => 'application/json'],
                'body' => json_encode([
                    'email' => 'test2@example.com',
                    'password' => (string) getenv('TRAINING_FIXTURE_PASSWORD')
                ])
            ]
        );

        self::assertResponseStatusCodeSame(401);
        self::assertResponseHeaderSame('content-type', 'application/json');
        self::assertResponseFormatSame('json');

        $response = json_decode($this->client->getResponse()->getContent(false), true);
        self::assertIsArray($response);
        self::assertCount(2, $response);
        self::assertArrayHasKey('code', $response);
        self::assertSame(401, $response['code']);
        self::assertArrayHasKey('message', $response);
        self::assertSame('Invalid credentials.', $response['message']);
    }

    public function testRefreshDoesNotWorkWithoutLogin(): void
    {
        $this->apiHelper->request(Request::METHOD_POST, '/api/refresh');

        self::assertResponseStatusCodeSame(401);
    }

    public function testRefreshWorks(): void
    {
        $this->apiHelper->loginUser('another_user_test@example.com');

        $response = $this->apiHelper->request(Request::METHOD_POST, '/api/refresh');

        self::assertResponseIsSuccessful();
        self::assertIsArray($response);
        self::assertCount(3, $response);
        self::assertArrayHasKey('isAuthenticated', $response);
        self::assertTrue($response['isAuthenticated']);
        self::assertArrayHasKey('user', $response);

        $user = json_decode($response['user'], true);
        self::assertIsArray($user);
        self::assertArrayHasKey('id', $user);
        self::assertIsString($user['id']);
        self::assertArrayHasKey('token', $response);
        self::assertIsString($response['token']);
    }

    public function testLogoutWithoutLogin(): void
    {
        $this->client->request(Request::METHOD_GET, '/logout');

        self::assertResponseRedirects('http://localhost/');
    }

    public function testLogoutWithLogin(): void
    {
        $this->apiHelper->loginUser('another_user_test@example.com');

        $this->client->request(Request::METHOD_GET, '/logout');

        self::assertResponseRedirects('http://localhost/');
    }

    public function testPublicRegistrationRejectsInvalidInputWithFieldErrors(): void
    {
        $this->client->request(Request::METHOD_POST, '/api/account/register', [
            'json' => [
                'firstName' => 'Tina',
                'lastName' => 'Beispiel',
                'email' => 'ungültig',
                'plainPassword' => ['first' => 'too-short', 'second' => 'does-not-match'],
            ]
        ]);

        self::assertResponseStatusCodeSame(422);
        $response = $this->client->getResponse()->toArray(false);
        self::assertArrayHasKey('email', $response['errors']);
        self::assertArrayHasKey('plainPassword', $response['errors']);
    }

    public function testPublicRegistrationCanSignInAndDuplicateAddressIsRejected(): void
    {
        $email = 'account-' . bin2hex(random_bytes(6)) . '@example.com';
        $password = 'Lange Beispiel-Passphrase 123';
        $account = [
            'firstName' => 'Tina',
            'lastName' => 'Beispiel',
            'email' => $email,
            'plainPassword' => ['first' => $password, 'second' => $password],
        ];

        $this->client->request(Request::METHOD_POST, '/api/account/register', ['json' => $account]);
        self::assertResponseStatusCodeSame(201);

        $this->client->request(Request::METHOD_POST, '/api/account/register', ['json' => $account]);
        self::assertResponseStatusCodeSame(422);

        $response = $this->client->request(Request::METHOD_POST, '/api/login_check', [
            'json' => [
                'email' => $email,
                'password' => $password,
            ]
        ]);
        self::assertResponseStatusCodeSame(200);

        $this->client->request(Request::METHOD_GET, '/api/training-workspace', ['auth_bearer' => $response->toArray()['token']]);
        self::assertResponseStatusCodeSame(200);
        self::assertFalse($this->client->getResponse()->toArray()['account']['admin']);
    }

    public function testPasswordResetDoesNotRevealWhetherEmailExists(): void
    {
        $known = $this->client->request(Request::METHOD_POST, '/api/account/password/request', ['json' => ['email' => 'test@example.com']])->toArray();
        self::assertResponseStatusCodeSame(202);
        self::assertEmailCount(1);

        $unknown = $this->client->request(Request::METHOD_POST, '/api/account/password/request', ['json' => ['email' => 'unknown@example.invalid']])->toArray();
        self::assertResponseStatusCodeSame(202);
        self::assertEmailCount(0);
        self::assertSame($known, $unknown);
    }

    public function testPasswordResetRejectsAnInvalidTokenAndConsumesAValidTokenOnlyOnce(): void
    {
        $email = 'reset-' . bin2hex(random_bytes(6)) . '@example.com';
        $original = 'Alte Beispiel-Passphrase 123';
        $replacement = 'Neue Beispiel-Passphrase 456';
        $this->client->request(Request::METHOD_POST, '/api/account/register', [
            'json' => [
                'firstName' => 'Tina',
                'lastName' => 'Beispiel',
                'email' => $email,
                'plainPassword' => ['first' => $original, 'second' => $original],
            ]
        ]);
        self::assertResponseStatusCodeSame(201);

        $this->client->request(Request::METHOD_POST, '/api/account/password/request', ['json' => ['email' => $email]]);
        self::assertResponseStatusCodeSame(202);
        $message = self::getMailerMessage();
        self::assertInstanceOf(Email::class, $message);
        self::assertSame(1, preg_match('~#token=([a-f0-9.-]+)~', (string) $message->getTextBody(), $matches));

        $this->client->request(Request::METHOD_POST, '/api/account/password/reset', ['json' => ['token' => 'invalid', 'password' => $replacement]]);
        self::assertResponseStatusCodeSame(422);

        $payload = ['json' => ['token' => $matches[1], 'password' => $replacement]];
        $this->client->request(Request::METHOD_POST, '/api/account/password/reset', $payload);
        self::assertResponseStatusCodeSame(204);
        $this->client->request(Request::METHOD_POST, '/api/account/password/reset', $payload);
        self::assertResponseStatusCodeSame(422);

        $this->client->request(Request::METHOD_POST, '/api/login_check', ['json' => ['email' => $email, 'password' => $original]]);
        self::assertResponseStatusCodeSame(401);
        $this->client->request(Request::METHOD_POST, '/api/login_check', ['json' => ['email' => $email, 'password' => $replacement]]);
        self::assertResponseStatusCodeSame(200);
    }

    public function testRegisterWithMissingRequirements(): void
    {
        $this->apiHelper->loginUser('test@example.com');

        $this->client->request(
            Request::METHOD_POST,
            '/register',
            [
                'headers' => [
                    'CONTENT_TYPE' => 'multipart/form-data'
                ],
                'json' => [
                    'firstName' => 'test_user'
                ]
            ]
        );

        $response = json_decode($this->client->getResponse()->getContent(), true);
        self::assertCount(2, $response);
        self::assertArrayHasKey('success', $response);
        self::assertFalse($response['success']);
        self::assertArrayHasKey('errors', $response);

        $errors = json_decode($response['errors'], true);
        self::assertCount(3, $errors);
        self::assertArrayHasKey('code', $errors);
        self::assertNull($errors['code']);
        self::assertArrayHasKey('message', $errors);
        self::assertSame('Validation Failed', $errors['message']);
        self::assertArrayHasKey('errors', $errors);

        $validationErrors = $errors['errors'];
        self::assertIsArray($validationErrors);
        self::assertCount(1, $validationErrors);
        self::assertArrayHasKey('children', $validationErrors);
        self::assertCount(5, $validationErrors['children']);
        self::assertArrayHasKey('email', $validationErrors['children']);
        self::assertIsArray($validationErrors['children']['email']);
        self::assertArrayHasKey('errors', $validationErrors['children']['email']);
        self::assertIsArray($validationErrors['children']['email']['errors']);
        self::assertArrayHasKey(0, $validationErrors['children']['email']['errors']);
        self::assertSame('This value should not be blank.', $validationErrors['children']['email']['errors'][0]);
        self::assertIsArray($validationErrors['children']['login']);
        self::assertArrayHasKey('errors', $validationErrors['children']['login']);
        self::assertIsArray($validationErrors['children']['login']['errors']);
        self::assertArrayHasKey(0, $validationErrors['children']['login']['errors']);
        self::assertSame('This value should not be blank.', $validationErrors['children']['login']['errors'][0]);
        self::assertIsArray($validationErrors['children']['lastName']);
        self::assertArrayHasKey('errors', $validationErrors['children']['lastName']);
        self::assertIsArray($validationErrors['children']['lastName']['errors']);
        self::assertArrayHasKey(0, $validationErrors['children']['lastName']['errors']);
        self::assertSame('This value should not be blank.', $validationErrors['children']['lastName']['errors'][0]);
        self::assertIsArray($validationErrors['children']['plainPassword']);
        self::assertArrayHasKey('children', $validationErrors['children']['plainPassword']);
        self::assertIsArray($validationErrors['children']['plainPassword']['children']);
        self::assertCount(2, $validationErrors['children']['plainPassword']['children']);
        self::assertArrayHasKey('first', $validationErrors['children']['plainPassword']['children']);
        self::assertIsArray($validationErrors['children']['plainPassword']['children']['first']);
        self::assertArrayHasKey('errors', $validationErrors['children']['plainPassword']['children']['first']);
        self::assertIsArray($validationErrors['children']['plainPassword']['children']['first']['errors']);
        self::assertArrayHasKey(0, $validationErrors['children']['plainPassword']['children']['first']['errors']);
        self::assertSame('This value should not be blank.', $validationErrors['children']['plainPassword']['children']['first']['errors'][0]);
        self::assertArrayHasKey('second', $validationErrors['children']['plainPassword']['children']);
        self::assertIsArray($validationErrors['children']['plainPassword']['children']['second']);
    }

    public function testRegisterWithAllRequirementsButWrongSecondPassword(): void
    {
        $this->apiHelper->loginUser('test@example.com');

        $this->client->request(
            Request::METHOD_POST,
            '/register',
            [
                'headers' => [
                    'CONTENT_TYPE' => 'multipart/form-data'
                ],
                'json' => [
                    'firstName' => 'test_user',
                    'lastName' => 'lastName',
                    'email' => 'testRefgas@example.com',
                    'login' => 'testRefgas@example.com',
                    'plainPassword' => [
                        'first' => 'password',
                        'second' => 'anotherPassword'
                    ]
                ]
            ]
        );

        $response = json_decode($this->client->getResponse()->getContent(), true);
        self::assertCount(2, $response);
        self::assertArrayHasKey('success', $response);
        self::assertFalse($response['success']);
        self::assertArrayHasKey('errors', $response);

        $errors = json_decode($response['errors'], true);
        self::assertCount(3, $errors);
        self::assertArrayHasKey('code', $errors);
        self::assertNull($errors['code']);
        self::assertArrayHasKey('message', $errors);
        self::assertSame('Validation Failed', $errors['message']);
        self::assertArrayHasKey('errors', $errors);

        $validationErrors = $errors['errors'];
        self::assertIsArray($validationErrors);
        self::assertCount(1, $validationErrors);
        self::assertArrayHasKey('children', $validationErrors);
        self::assertCount(5, $validationErrors['children']);
        self::assertArrayHasKey('email', $validationErrors['children']);
        self::assertIsArray($validationErrors['children']['email']);
        self::assertEmpty($validationErrors['children']['email']);
        self::assertIsArray($validationErrors['children']['login']);
        self::assertEmpty($validationErrors['children']['login']);
        self::assertIsArray($validationErrors['children']['firstName']);
        self::assertEmpty($validationErrors['children']['firstName']);
        self::assertIsArray($validationErrors['children']['lastName']);
        self::assertEmpty($validationErrors['children']['lastName']);
        self::assertIsArray($validationErrors['children']['plainPassword']);
        self::assertArrayHasKey('children', $validationErrors['children']['plainPassword']);
        self::assertIsArray($validationErrors['children']['plainPassword']['children']);
        self::assertCount(2, $validationErrors['children']['plainPassword']['children']);
        self::assertArrayHasKey('first', $validationErrors['children']['plainPassword']['children']);
        self::assertIsArray($validationErrors['children']['plainPassword']['children']['first']);
        self::assertArrayHasKey('errors', $validationErrors['children']['plainPassword']['children']['first']);
        self::assertIsArray($validationErrors['children']['plainPassword']['children']['first']['errors']);
        self::assertArrayHasKey(0, $validationErrors['children']['plainPassword']['children']['first']['errors']);
        self::assertSame('The values do not match.', $validationErrors['children']['plainPassword']['children']['first']['errors'][0]);
        self::assertArrayHasKey('second', $validationErrors['children']['plainPassword']['children']);
        self::assertIsArray($validationErrors['children']['plainPassword']['children']['second']);
    }

    public function testRegisterWithAllRequirementsButAlreadyUsedEmail(): void
    {
        $this->apiHelper->loginUser('test@example.com');

        $this->client->request(
            Request::METHOD_POST,
            '/register',
            [
                'headers' => [
                    'CONTENT_TYPE' => 'multipart/form-data'
                ],
                'json' => [
                    'firstName' => 'test_user',
                    'lastName' => 'lastName',
                    'email' => 'test@example.com',
                    'login' => 'test@example.com',
                    'plainPassword' => [
                        'first' => 'password',
                        'second' => 'password'
                    ]
                ]
            ]
        );

        $response = json_decode($this->client->getResponse()->getContent(), true);

        self::assertCount(2, $response);
        self::assertArrayHasKey('success', $response);
        self::assertFalse($response['success']);
        self::assertArrayHasKey('errors', $response);

        $errors = json_decode($response['errors'], true);
        self::assertCount(3, $errors);
        self::assertArrayHasKey('code', $errors);
        self::assertNull($errors['code']);
        self::assertArrayHasKey('message', $errors);
        self::assertSame('Validation Failed', $errors['message']);
        self::assertArrayHasKey('errors', $errors);

        $validationErrors = $errors['errors'];
        self::assertIsArray($validationErrors);
        self::assertCount(1, $validationErrors);
        self::assertArrayHasKey('children', $validationErrors);
        self::assertCount(5, $validationErrors['children']);
        self::assertArrayHasKey('email', $validationErrors['children']);
        self::assertIsArray($validationErrors['children']['email']);
        self::assertCount(1, $validationErrors['children']['email']);
        self::assertArrayHasKey('errors', $validationErrors['children']['email']);
        self::assertIsArray($validationErrors['children']['email']['errors']);
        self::assertArrayHasKey(0, $validationErrors['children']['email']['errors']);
        self::assertSame('This value is already used.', $validationErrors['children']['email']['errors'][0]);
        self::assertCount(1, $validationErrors['children']['email']['errors']);
        self::assertIsArray($validationErrors['children']['email']['errors']);
        self::assertIsArray($validationErrors['children']['login']);
        self::assertEmpty($validationErrors['children']['login']);
        self::assertIsArray($validationErrors['children']['firstName']);
        self::assertEmpty($validationErrors['children']['firstName']);
        self::assertIsArray($validationErrors['children']['lastName']);
        self::assertEmpty($validationErrors['children']['lastName']);
        self::assertIsArray($validationErrors['children']['plainPassword']);
        self::assertArrayHasKey('children', $validationErrors['children']['plainPassword']);
        self::assertIsArray($validationErrors['children']['plainPassword']['children']);
        self::assertCount(2, $validationErrors['children']['plainPassword']['children']);
        self::assertArrayHasKey('first', $validationErrors['children']['plainPassword']['children']);
        self::assertIsArray($validationErrors['children']['plainPassword']['children']['first']);
        self::assertEmpty($validationErrors['children']['plainPassword']['children']['first']);
        self::assertArrayHasKey('second', $validationErrors['children']['plainPassword']['children']);
        self::assertIsArray($validationErrors['children']['plainPassword']['children']['second']);
        self::assertEmpty($validationErrors['children']['plainPassword']['children']['second']);
    }

    public function testRegisterWithAllRequirementsSuccess(): void
    {
        $this->apiHelper->loginUser('test@example.com');

        $this->client->request(
            Request::METHOD_POST,
            '/register',
            [
                'headers' => [
                    'CONTENT_TYPE' => 'multipart/form-data'
                ],
                'json' => [
                    'firstName' => 'test_user',
                    'lastName' => 'lastName',
                    'email' => 'testUnique@example.com',
                    'login' => 'testUnique@example.com',
                    'plainPassword' => [
                        'first' => 'password',
                        'second' => 'password'
                    ]
                ]
            ]
        );

        $response = json_decode($this->client->getResponse()->getContent(), true);

        self::assertResponseIsSuccessful();
        self::assertIsArray($response);
        self::assertCount(3, $response);
        self::assertArrayHasKey('isAuthenticated', $response);
        self::assertTrue($response['isAuthenticated']);
        self::assertArrayHasKey('user', $response);

        $user = json_decode($response['user'], true);
        self::assertIsArray($user);
        self::assertArrayHasKey('id', $user);
        self::assertIsString($user['id']);
        self::assertArrayHasKey('token', $response);
        self::assertIsString($response['token']);
    }
}
