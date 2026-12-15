<?php

declare(strict_types=1);

namespace App\Tests\Integration\Controller;

use ApiPlatform\Symfony\Bundle\Test\ApiTestCase;
use App\Tests\ApiHelper;

final class TrainingGuidanceTest extends ApiTestCase
{
    public function testGuidanceChoicesAreStoredWithTheWorkspaceAndInvalidChoicesAreRejected(): void
    {
        $client = self::createClient();
        $container = self::getContainer();
        $helper = $container->get(ApiHelper::class);
        $helper->init($this, $container, $client);
        $helper->loginUser('test@example.com');

        $workspace = $helper->request('GET', '/api/training-workspace');
        $workspace['document']['guidance'] = [
            'goal' => 'strength',
            'experience' => 'first',
            'minutes' => 10,
            'equipment' => [],
        ];
        $helper->request('PUT', '/api/training-workspace', $workspace);
        self::assertResponseStatusCodeSame(200);

        $loaded = $helper->request('GET', '/api/training-workspace');
        self::assertEquals($workspace['document']['guidance'], $loaded['document']['guidance']);

        $loaded['document']['guidance']['minutes'] = 9999;
        $helper->request('PUT', '/api/training-workspace', $loaded);
        self::assertResponseStatusCodeSame(422);

        $afterFailure = $helper->request('GET', '/api/training-workspace');
        self::assertSame(10, $afterFailure['document']['guidance']['minutes']);
    }
}
