<?php

declare(strict_types=1);

namespace App\Tests\Unit\Controller;

use App\Controller\TrainingWorkspaceController;
use App\Repository\TrainingWorkspaceRepository;
use Doctrine\DBAL\Connection;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Session\Session;
use Symfony\Component\HttpFoundation\Session\Storage\MockArraySessionStorage;

use function array_replace;
use function json_encode;

use const JSON_THROW_ON_ERROR;

final class TrainingExampleSessionTest extends TestCase
{
    public function testMalformedRequestsDoNotReplaceAnExampleInTheSession(): void
    {
        $database = $this->createMock(Connection::class);
        $database->expects(self::never())->method('transactional');
        $controller = new TrainingWorkspaceController(new TrainingWorkspaceRepository($database));
        $session = new Session(new MockArraySessionStorage());
        $item = ['id' => 'catalog-12', 'name' => 'Wandliegestütz', 'sets' => 1, 'reps' => 5, 'weight' => 0, 'rest' => 0];
        $result = [
            'name' => 'Beispiel',
            'items' => [$item],
            'startedAt' => 1000,
            'finishedAt' => 2000,
            'skipped' => [],
            'logs' => [['slot' => '0:1', 'reps' => 5, 'weight' => 0]]
        ];
        $request = static function (string $method, string|null $body = null) use ($session): Request {
            $request = Request::create('/api/training-workspace/demo', $method, server: ['CONTENT_TYPE' => 'application/json'], content: $body);
            $request->setSession($session);

            return $request;
        };
        self::assertSame(200, $controller->demo($request('PUT', json_encode($result, JSON_THROW_ON_ERROR)))->getStatusCode());
        self::assertSame(422, $controller->demo($request('PUT', '{'))->getStatusCode());
        self::assertJsonStringEqualsJsonString(json_encode(['result' => $result], JSON_THROW_ON_ERROR), $controller->demo($request('GET'))->getContent());
        self::assertJsonStringEqualsJsonString('{"result":null}', $controller->demo($request('DELETE'))->getContent());
    }

    public function testActiveGuestWorkoutRetainsTimerUntilCompleted(): void
    {
        $database = $this->createMock(Connection::class);
        $database->expects(self::never())->method('transactional');
        $controller = new TrainingWorkspaceController(new TrainingWorkspaceRepository($database));
        $session = new Session(new MockArraySessionStorage());
        $item = ['id' => 'catalog-12', 'name' => 'Gehen', 'sets' => 1, 'reps' => null, 'duration' => 120, 'weight' => 0, 'rest' => 0];
        $draft = [
            'name' => 'Begleitetes Training',
            'items' => [$item],
            'startedAt' => 1000,
            'skipped' => [],
            'logs' => [],
            'guided' => true,
            'guidanceGoal' => 'endurance',
            'guestGuidance' => ['goal' => 'endurance', 'experience' => 'first', 'minutes' => 5, 'equipment' => [], 'place' => 'outdoors'],
            'guestIntervalStartedAt' => 1500,
        ];
        $request = static function (string $method, array|null $value = null) use ($session): Request {
            $request = Request::create(
                '/api/training-workspace/demo/aktiv',
                $method,
                server: ['CONTENT_TYPE' => 'application/json'],
                content: $value === null ? null : json_encode($value, JSON_THROW_ON_ERROR)
            );
            $request->setSession($session);

            return $request;
        };
        self::assertSame(200, $controller->demo($request('PUT', $draft), true)->getStatusCode());
        $invalid = array_replace($draft, ['guestIntervalStartedAt' => 900]);
        self::assertSame(422, $controller->demo($request('PUT', $invalid), true)->getStatusCode());
        self::assertJsonStringEqualsJsonString(json_encode(['result' => $draft, 'completed' => null], JSON_THROW_ON_ERROR), $controller->demo($request('GET'), true)->getContent());

        $finished = array_replace($draft, ['finishedAt' => 3500, 'logs' => [['slot' => '0:1', 'reps' => null, 'duration' => 2, 'weight' => 0]]]);
        unset($finished['guestIntervalStartedAt']);
        self::assertSame(200, $controller->demo($request('PUT', $finished))->getStatusCode());
        self::assertJsonStringEqualsJsonString(json_encode(['result' => null, 'completed' => $finished], JSON_THROW_ON_ERROR), $controller->demo($request('GET'), true)->getContent());
    }
}
