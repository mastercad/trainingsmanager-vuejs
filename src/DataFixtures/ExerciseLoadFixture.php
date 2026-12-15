<?php

declare(strict_types=1);

namespace App\DataFixtures;

use App\Entity\Devices;
use App\Entity\Exercises;
use App\Entity\ExerciseXMuscle;
use App\Entity\Muscles;
use App\Entity\Users;
use DateTime;
use Doctrine\Bundle\FixturesBundle\Fixture;
use Doctrine\Bundle\FixturesBundle\FixtureGroupInterface;
use Doctrine\Common\DataFixtures\OrderedFixtureInterface;
use Doctrine\DBAL\Connection;
use Doctrine\Persistence\ObjectManager;
use LogicException;
use Symfony\Component\DependencyInjection\Attribute\When;

use function basename;
use function in_array;
use function is_file;
use function preg_match;

#[When(env: 'dev')]
final class ExerciseLoadFixture extends Fixture implements FixtureGroupInterface, OrderedFixtureInterface
{
    public function __construct(private readonly Connection $database)
    {
    }

    /** @return list<string> */
    public static function getGroups(): array
    {
        return ['exercise-load'];
    }

    public function getOrder(): int
    {
        return 20;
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
            throw new LogicException('Exercise loads require an existing administrator as creator.');
        }

        $muscles = [];
        foreach ($manager->getRepository(Muscles::class)->findAll() as $muscle) {
            $muscles[$muscle->getName()] = $muscle;
        }

        $ratings = $manager->getRepository(ExerciseXMuscle::class);
        $catalog = ExerciseLoadCatalog::entries();
        $date = new DateTime();
        foreach ($manager->getRepository(Exercises::class)->findAll() as $exercise) {
            $slug = $exercise->getSeoLink();
            $mediaSlug = match ($slug) {
                'lh-bankdruecken-flachbank' => 'bankdruecken-mit-langhantel',
                'dr-wolff-beinheben' => 'bauchbank-beckenheben',
                'dr-wolff-crunch-front' => 'bauchbank-crunch',
                'dr-wolff-seitlicher-crunch' => 'seitenbeugenbank',
                'bauchpressen' => 'crunch-mit-knieauflage',
                'dr-wolff-hyperextension' => 'rueckenstrecken-kniend',
                'dr-wolff-extension-hws' => 'nackentrainer-sitzend',
                'reha-innen-und-aussenschenkel-55' => 'hueft-ab-adduktion-sitzend',
                'dr-wolff-lws-rotieren' => 'rumpfrotation-maschine',
                'dr-wolff-po-beinpressen' => 'gluteus-kickback-maschine',
                'dr-wolff-rudern-sitzend' => 'rudern-an-der-maschine',
                'dr-wolff-kreiselstand' => 'balancekreisel-einbein',
                'dr-wolff-aussenrotation' => 'cable-rotator-support',
                'reha-beinstrecken-59' => 'beinstrecken-sitzend',
                'reha-beinpressen-57' => 'beinpresse',
                'reha-bauchziehen-54' => 'bauchziehen-kniend',
                'reha-kniebeugen-53' => 'kniebeuge-mit-schulterpolstern',
                'reha-fliegende-bewegung-hintere-schulter' => 'reverse-butterfly',
                'reha-nackenziehen-51' => 'aufrechtes-rudern-kabel',
                default => $slug,
            };
            $current = $exercise->getPreviewPicturePath();
            if (
                preg_match('/\A[a-z0-9-]+\z/', $mediaSlug)
                && ($current === '' || ($current === basename($current)
                    && ! is_file(__DIR__ . '/../../public/images/content/dynamic/exercises/' . $exercise->getId() . '/' . $current)))
            ) {
                $preview = '/images/content/instructions/' . $mediaSlug . '/01-start.webp';
                if (is_file(__DIR__ . '/../../public' . $preview)) {
                    $this->database->executeStatement(
                        'UPDATE exercises SET preview_picture_path = ? WHERE id = ? AND preview_picture_path = ?',
                        [$preview, $exercise->getId(), $current]
                    );
                }
            }

            $entry = $catalog[$slug] ?? null;
            if ($entry !== null && $entry['movement'] !== null) {
                $this->database->executeStatement(
                    'UPDATE exercises SET movement_pattern = ? WHERE id = ? AND movement_pattern IS NULL',
                    [$entry['movement'], $exercise->getId()]
                );
            }

            if ($entry === null) {
                continue;
            }

            foreach ($entry['muscles'] as $name => $weight) {
                $muscle = $muscles[$name] ?? null;
                if (! $muscle instanceof Muscles || $ratings->findOneBy(['exercise' => $exercise, 'muscle' => $muscle]) !== null) {
                    continue;
                }

                $manager->persist((new ExerciseXMuscle())->setExercise($exercise)->setMuscle($muscle)
                    ->setMuscleUse($weight)->setCreator($creator)->setCreated($date));
            }
        }

        $manager->flush();
        $this->linkDeviceMedia($manager);
    }

    private function linkDeviceMedia(ObjectManager $manager): void
    {
        $illustrations = [
            'schlingentrainer' => 'trx-bankdruecken',
            'widerstandsband' => 'schulter-aussenrotation-mit-band',
            'verstellbare-hantelbank' => 'kurzhantel-schraegbankdruecken',
            'hackenschmidt-maschine' => 'hackenschmidt-kniebeuge',
            'lower-abdominal-trainer-346' => 'bauchbank-beckenheben',
            'abdominaltrainer-336' => 'bauchbank-crunch',
            'lateraltrainer-316' => 'seitenbeugenbank',
            'bauch-32a' => 'crunch-mit-knieauflage',
            'lumbaltrainer-306' => 'rueckenstrecken-kniend',
            'cervex-506' => 'nackentrainer-sitzend',
            'reha-abduktoren-adduktoren-55' => 'hueft-ab-adduktion-sitzend',
            'rotationstrainer-300' => 'rumpfrotation-maschine',
            'elypso-406' => 'gluteus-kickback-maschine',
            'rhomboflex-506' => 'rudern-an-der-maschine',
            'reha-brust-ruecken-58' => 'reha-bankdruecken-rueckenziehen-58',
            'reha-bizep-trizep-56' => 'reha-armbeugen-armstrecken-56',
            'reha-bauch-extension-50' => 'reha-rueckenstrecken-bauchcrunch-50',
            'reha-schulterpresse-latzug-60' => 'reha-schulterdruecken-nackenzug-60',
            'reha-beinstrecker-beinbeuger-59' => 'beinstrecken-sitzend',
            'reha-beinpresse-57' => 'beinpresse',
            'reha-butterfly-hintere-schulter-52' => 'reverse-butterfly',
            'reha-nackenzug-51' => 'aufrechtes-rudern-kabel',
            'reha-kniebeuge-53' => 'kniebeuge-mit-schulterpolstern',
            'reha-bauchschaukel-54' => 'bauchziehen-kniend',
            'kreisel' => 'balancekreisel-einbein',
            'schulterhorn' => 'cable-rotator-support',
            'skierg' => 'doppelstockzug-am-skierg',
        ];

        foreach ($illustrations as $deviceSlug => $mediaSlug) {
            $device = $manager->getRepository(Devices::class)->findOneBy(['seoLink' => $deviceSlug]);
            if (! $device instanceof Devices) {
                continue;
            }

            $current = $device->getPreviewPicturePath();
            $preview = '/images/content/instructions/' . $mediaSlug . '/01-start.webp';
            if (
                ! is_file(__DIR__ . '/../../public' . $preview)
                || ($current !== '' && ($current !== basename($current)
                    || is_file(__DIR__ . '/../../public/images/content/dynamic/devices/' . $device->getId() . '/' . $current)))
            ) {
                continue;
            }

            $this->database->executeStatement(
                'UPDATE devices SET preview_picture_path = ? WHERE id = ? AND preview_picture_path = ?',
                [$preview, $device->getId(), $current]
            );
        }
    }
}
