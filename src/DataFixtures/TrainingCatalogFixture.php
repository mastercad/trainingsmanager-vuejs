<?php

declare(strict_types=1);

namespace App\DataFixtures;

use App\Entity\DeviceGroups;
use App\Entity\DeviceOptions;
use App\Entity\Devices;
use App\Entity\DeviceXDeviceGroup;
use App\Entity\DeviceXDeviceOption;
use App\Entity\ExerciseOptions;
use App\Entity\Exercises;
use App\Entity\ExerciseTypes;
use App\Entity\ExerciseXDevice;
use App\Entity\ExerciseXExerciseOption;
use App\Entity\ExerciseXExerciseType;
use App\Entity\MuscleGroups;
use App\Entity\Muscles;
use App\Entity\MuscleXMuscleGroup;
use App\Entity\Users;
use DateTime;
use Doctrine\Bundle\FixturesBundle\Fixture;
use Doctrine\Bundle\FixturesBundle\FixtureGroupInterface;
use Doctrine\Common\DataFixtures\OrderedFixtureInterface;
use Doctrine\Persistence\ObjectManager;
use LogicException;
use Symfony\Component\DependencyInjection\Attribute\When;
use Symfony\Component\String\Slugger\AsciiSlugger;

use function array_intersect;
use function count;
use function in_array;
use function is_file;

#[When(env: 'dev')]
final class TrainingCatalogFixture extends Fixture implements FixtureGroupInterface, OrderedFixtureInterface
{
    /** @return list<string> */
    public static function getGroups(): array
    {
        return ['training-catalog'];
    }

    public function getOrder(): int
    {
        return 10;
    }

    public function load(ObjectManager $manager): void
    {
        $creator = $manager->getRepository(Users::class)->findOneBy(['email' => 'test@example.com']);
        if (! $creator instanceof Users) {
            foreach ($manager->getRepository(Users::class)->findAll() as $user) {
                if (in_array('ROLE_ADMIN', $user->getRoles(), true)) {
                    $creator = $user;

                    break;
                }
            }
        }

        if (! $creator instanceof Users) {
            throw new LogicException('The training catalogue needs an existing administrator as its creator.');
        }

        $created = new DateTime();
        $slugger = new AsciiSlugger('de');
        $this->loadMuscles($manager, $creator, $created, $slugger);
        $devices = $this->loadDevices($manager, $creator, $created, $slugger);
        $this->loadExercises($manager, $creator, $created, $slugger, $devices);

        $manager->flush();
    }

    private function loadMuscles(ObjectManager $manager, Users $creator, DateTime $created, AsciiSlugger $slugger): void
    {
        $muscles = [];
        foreach (TrainingCatalogData::MUSCLE_GROUPS as $name => [$color, $members]) {
            $slug = $this->slug($slugger, $name);
            $groups = $manager->getRepository(MuscleGroups::class);
            $group = $groups->findOneBy(['name' => $name]) ?? $groups->findOneBy(['seoLink' => $slug]);
            if ($group === null) {
                $group = (new MuscleGroups())
                    ->setName($name)->setColor($color)->setSeoLink($slug)->setCreator($creator)->setCreated($created);
                $manager->persist($group);
            }

            foreach ($members as $member) {
                if (! isset($muscles[$member])) {
                    $slug = $this->slug($slugger, $member);
                    $repository = $manager->getRepository(Muscles::class);
                    $muscle = $repository->findOneBy(['name' => $member]) ?? $repository->findOneBy(['seoLink' => $slug]);
                    if ($muscle === null) {
                        $muscle = (new Muscles())
                            ->setName($member)->setSeoLink($slug)->setCreator($creator)->setCreated($created);
                        $manager->persist($muscle);
                    }

                    $muscles[$member] = $muscle;
                }

                if (
                    $muscles[$member]->getMuscleXMuscleGroups()->exists(
                        static fn ($index, MuscleXMuscleGroup $link): bool => $link->getMuscleGroup() === $group,
                    )
                ) {
                    continue;
                }

                $membership = (new MuscleXMuscleGroup())
                    ->setMuscle($muscles[$member])
                    ->setMuscleGroup($group)
                    ->setStrain(100)
                    ->setCreator($creator)
                    ->setCreated($created);
                $muscles[$member]->addMuscleXMuscleGroup($membership);
                $manager->persist($membership);
            }
        }
    }

    /** @return array<string, Devices> */
    private function loadDevices(ObjectManager $manager, Users $creator, DateTime $created, AsciiSlugger $slugger): array
    {
        $options = [];
        foreach (TrainingCatalogData::DEVICE_OPTIONS as $name => $default) {
            $option = $manager->getRepository(DeviceOptions::class)->findOneBy(['name' => $name]);
            if ($option === null) {
                $option = (new DeviceOptions())->setName($name)->setDefaultValue($default)->setCreator($creator)->setCreated($created);
                $manager->persist($option);
            }

            $options[$name] = $option;
        }

        $devices = [];
        foreach (TrainingCatalogData::DEVICE_GROUPS as $groupName => $members) {
            $slug = $this->slug($slugger, $groupName);
            $groups = $manager->getRepository(DeviceGroups::class);
            $group = $groups->findOneBy(['name' => $groupName]) ?? $groups->findOneBy(['seoLink' => $slug]);
            if ($group === null) {
                $group = (new DeviceGroups())->setName($groupName)->setSeoLink($slug)->setCreator($creator)->setCreated($created);
                $manager->persist($group);
            }

            foreach ($members as $name => $values) {
                $slug = $this->slug($slugger, $name);
                $repository = $manager->getRepository(Devices::class);
                $device = $repository->findOneBy(['name' => $name]) ?? $repository->findOneBy(['seoLink' => $slug]);
                if ($device === null) {
                    $device = (new Devices())->setName($name)->setSeoLink($slug)
                        ->setPreviewPicturePath('')->setCreator($creator)->setCreated($created);
                    $manager->persist($device);
                }

                $devices[$name] = $device;

                if (
                    ! $device->getDeviceXDeviceGroups()->exists(
                        static fn ($index, DeviceXDeviceGroup $link): bool => $link->getDeviceGroup() === $group,
                    )
                ) {
                    $membership = (new DeviceXDeviceGroup())
                        ->setDevice($device)
                        ->setDeviceGroup($group)
                        ->setCreator($creator)
                        ->setCreated($created);
                    $device->addDeviceXDeviceGroup($membership);
                    $manager->persist($membership);
                }

                foreach ($values as $option => $value) {
                    $definition = $options[$option];
                    if (
                        $device->getDeviceXDeviceOptions()->exists(
                            static fn ($index, DeviceXDeviceOption $link): bool => $link->getDeviceOption() === $definition,
                        )
                    ) {
                        continue;
                    }

                    $setting = (new DeviceXDeviceOption())
                        ->setDevice($device)
                        ->setDeviceOption($definition)
                        ->setDeviceOptionValue($value === '' ? TrainingCatalogData::DEVICE_OPTIONS[$option] : $value)
                        ->setCreator($creator)
                        ->setCreated($created);
                    $device->addDeviceXDeviceOption($setting);
                    $manager->persist($setting);
                }
            }
        }

        return $devices;
    }

    /** @param array<string, Devices> $devices */
    private function loadExercises(
        ObjectManager $manager,
        Users $creator,
        DateTime $created,
        AsciiSlugger $slugger,
        array $devices,
    ): void {
        $types = [];
        foreach (TrainingCatalogData::EXERCISE_TYPES as $name) {
            $type = $manager->getRepository(ExerciseTypes::class)->findOneBy(['name' => $name]);
            if ($type === null) {
                $type = (new ExerciseTypes())->setName($name)->setCreator($creator)->setCreated($created);
                $manager->persist($type);
            }

            $types[$name] = $type;
        }

        $options = [];
        foreach (TrainingCatalogData::EXERCISE_OPTIONS as $name => $default) {
            $option = $manager->getRepository(ExerciseOptions::class)->findOneBy(['name' => $name]);
            if ($option === null) {
                $option = (new ExerciseOptions())->setName($name)->setDefaultValue($default)->setCreator($creator)->setCreated($created);
                $manager->persist($option);
            }

            $options[$name] = $option;
        }

        $repository = $manager->getRepository(Exercises::class);
        $identities = [];
        foreach ($repository->findAll() as $existingExercise) {
            $identity = ExerciseCatalogData::identity($this->slug($slugger, $existingExercise->getName()));
            $identities[$identity][] = $existingExercise;
        }

        foreach (ExerciseCatalogData::EXERCISES as $category) {
            foreach ($category as [$name, $classifiedAs, $equipment, $description, $notes]) {
                $slug = $this->slug($slugger, $name);
                $identity = ExerciseCatalogData::identity($slug);
                $exercise = $repository->findOneBy(['name' => $name]) ?? $repository->findOneBy(['seoLink' => $slug]);
                if ($exercise === null) {
                    $matches = $identities[$identity] ?? [];
                    if (count($matches) > 1) {
                        throw new LogicException('Mehrdeutige Katalogzuordnung für „' . $name . '“.');
                    }

                    $exercise = $matches[0] ?? null;
                }

                if ($exercise === null) {
                    $exercise = (new Exercises())->setName($name)->setSeoLink($slug)
                        ->setDescription($description)->setSpecialFeatures($notes)->setPreviewPicturePath('')->setCatalogSelectable(true)
                        ->setCreator($creator)->setCreated($created);
                    foreach (ExerciseCatalogData::SETUP_POSITIONS as $position => $names) {
                        if (in_array($slug, $names, true)) {
                            $exercise->setSetupPosition($position);

                            break;
                        }
                    }

                    $exercise->setTargetPerSide(in_array($slug, ExerciseCatalogData::TARGET_PER_SIDE, true));
                    $manager->persist($exercise);
                    $identities[$identity][] = $exercise;
                } else {
                    if ($exercise->getDescription() === '') {
                        $exercise->setDescription($description);
                    }

                    if ($exercise->getSpecialFeatures() === '') {
                        $exercise->setSpecialFeatures($notes);
                    }
                }

                if (isset(ExerciseCatalogData::BEGINNER_GOALS[$slug])) {
                    $exercise->setBeginnerGoal(ExerciseCatalogData::BEGINNER_GOALS[$slug]);
                }

                $preview = '/images/content/instructions/' . $slug . '/01-start.webp';
                if ($exercise->getPreviewPicturePath() === '' && is_file(__DIR__ . '/../../public' . $preview)) {
                    $exercise->setPreviewPicturePath($preview);
                }

                foreach ($classifiedAs as $typeName) {
                    $definition = $types[$typeName];
                    if (
                        $exercise->getExerciseXExerciseType()->exists(
                            static fn ($index, ExerciseXExerciseType $link): bool => $link->getExerciseType() === $definition,
                        )
                    ) {
                        continue;
                    }

                    $type = (new ExerciseXExerciseType())
                        ->setExercise($exercise)->setExerciseType($definition)->setCreator($creator)->setCreated($created);
                    $exercise->addExerciseXExerciseType($type);
                    $manager->persist($type);
                }

                foreach ($equipment as $deviceName) {
                    $device = $devices[$deviceName];
                    if (
                        $exercise->getExerciseXDevices()->exists(
                            static fn ($index, ExerciseXDevice $link): bool => $link->getDevice() === $device,
                        )
                    ) {
                        continue;
                    }

                    $requirement = (new ExerciseXDevice())
                        ->setExercise($exercise)->setDevice($device)->setOptionalEquipment($deviceName === 'Trainingsmatte')
                        ->setAlternativeEquipment(
                            ($slug === 'brustpresse-sitzend' && in_array($deviceName, ['Brustpresse', 'Brustpresse-Ruder-Kombigerät'], true))
                            || ($slug === 'rudern-an-der-maschine' && in_array($deviceName, ['Rudermaschine', 'Brustpresse-Ruder-Kombigerät'], true)),
                        )
                        ->setCreator($creator)->setCreated($created);
                    $exercise->addExerciseXDevice($requirement);
                    $manager->persist($requirement);
                }

                foreach ($this->optionNames($classifiedAs) as $optionName) {
                    $definition = $options[$optionName];
                    if (
                        $exercise->getExerciseXExerciseOptions()->exists(
                            static fn ($index, ExerciseXExerciseOption $link): bool => $link->getExerciseOption() === $definition,
                        )
                    ) {
                        continue;
                    }

                    $setting = (new ExerciseXExerciseOption())
                        ->setExercise($exercise)
                        ->setExerciseOption($definition)
                        ->setExerciseOptionValue(TrainingCatalogData::EXERCISE_OPTIONS[$optionName])
                        ->setCreator($creator)
                        ->setCreated($created);
                    $exercise->addExerciseXExerciseOption($setting);
                    $manager->persist($setting);
                }
            }
        }
    }

    /**
     * @param list<string> $types
     *
     * @return list<string>
     */
    private function optionNames(array $types): array
    {
        if (in_array('Ausdauer', $types, true)) {
            return ['Dauer (s)', 'Distanz (m)', 'Intensität'];
        }

        if (array_intersect(['Isometrie', 'Atmung', 'Dehnung', 'Gleichgewicht'], $types) !== []) {
            return ['Sätze', 'Dauer (s)', 'Satzpause (s)', 'Seite'];
        }

        if (in_array('Krafttraining', $types, true)) {
            return ['Sätze', 'Wiederholungen', 'Zusatzgewicht (kg)', 'Satzpause (s)', 'Tempo', 'Seite'];
        }

        return ['Sätze', 'Wiederholungen', 'Satzpause (s)', 'Tempo', 'Seite'];
    }

    private function slug(AsciiSlugger $slugger, string $value): string
    {
        return $slugger->slug($value)->lower()->toString();
    }
}
