<?php

declare(strict_types=1);

namespace App\Tests\Unit\Entity;

use App\Entity\Exercises;
use App\Entity\ExerciseTypes;
use App\Entity\ExerciseXExerciseType;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Validator\Validation;

final class ExercisePublicationTest extends TestCase
{
    public function testAnUnpublishedExerciseCanBeSavedWithoutCatalogueDetails(): void
    {
        $exercise = (new Exercises())->setName('Übungsentwurf')->setCatalogSelectable(false);
        $validator = Validation::createValidatorBuilder()->enableAttributeMapping()->getValidator();

        self::assertCount(0, $validator->validate($exercise));
    }

    public function testPublicationRequiresAnImageInstructionsTypeAndEquipment(): void
    {
        $exercise = (new Exercises())->setName('Übungsentwurf')->setCatalogSelectable(true);
        $validator = Validation::createValidatorBuilder()->enableAttributeMapping()->getValidator();

        $paths = [];
        foreach ($validator->validate($exercise) as $error) {
            $paths[] = $error->getPropertyPath();
        }

        self::assertContains('description', $paths);
        self::assertContains('previewPicturePath', $paths);
        self::assertContains('exerciseXExerciseType', $paths);
        self::assertContains('exerciseXDevices', $paths);
    }

    public function testBodyweightMovementCanBePublishedWithoutAGearRecord(): void
    {
        $exercise = (new Exercises())->setName('Kniebeuge')->setDescription('Hüfte und Knie gemeinsam beugen.')
            ->setPreviewPicturePath('/images/content/instructions/kniebeuge-ohne-gewicht/01-start.webp');
        $type = new ExerciseXExerciseType();
        $type->setExerciseType((new ExerciseTypes())->setName('Eigengewicht'));
        $exercise->addExerciseXExerciseType($type);
        $exercise->setCatalogSelectable(true);
        $validator = Validation::createValidatorBuilder()->enableAttributeMapping()->getValidator();

        self::assertCount(0, $validator->validate($exercise));
    }
}
