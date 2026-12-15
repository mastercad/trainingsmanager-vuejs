<?php

declare(strict_types=1);

namespace App\Tests\Integration\Controller;

use ApiPlatform\Symfony\Bundle\Test\ApiTestCase;
use App\Tests\ApiHelper;

use function substr;

final class ExercisePublicationTest extends ApiTestCase
{
    public function testAnIncompleteDraftIsRetainedButCannotBePublished(): void
    {
        $client = self::createClient();
        $container = self::getContainer();
        $helper = $container->get(ApiHelper::class);
        $helper->init($this, $container, $client);
        $helper->loginUser('test@example.com');

        $catalogue = $helper->request('GET', '/api/training-workspace/catalog');
        $draft = null;
        foreach ($catalogue as $exercise) {
            if ($exercise['name'] === 'Second Exercise') {
                $draft = $exercise;
                break;
            }
        }

        self::assertNotNull($draft);
        self::assertFalse($draft['selectable']);

        $id = substr($draft['id'], 8);
        $helper->request('PUT', '/api/exercises/' . $id, [
            'name' => $draft['name'],
            'description' => '',
            'specialFeatures' => '',
            'previewPicturePath' => '',
            'catalogSelectable' => true,
        ]);
        self::assertResponseStatusCodeSame(422);

        $record = $helper->request('GET', '/api/exercises/' . $id);
        self::assertSame($draft['name'], $record['name']);
        self::assertFalse($record['catalogSelectable']);
    }
}
