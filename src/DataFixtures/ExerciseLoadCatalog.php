<?php

declare(strict_types=1);

namespace App\DataFixtures;

use function array_fill_keys;
use function array_keys;
use function explode;

/**
 * Coarse estimates for the catalogued execution. Numbers use the existing 1–5 storage scale.
 * The visible bands are 1–2 stabilizing, 3 assisting, 4–5 primary.
 */
final class ExerciseLoadCatalog
{
    /** @return array<string, array{movement: ?string, muscles: array<string, int>}> */
    public static function entries(): array
    {
        $quads = ['Rectus femoris' => 5, 'Vastus lateralis' => 5, 'Vastus medialis' => 5, 'Vastus intermedius' => 5];
        $hamstrings = ['Biceps femoris caput longum' => 5, 'Semitendinosus' => 5, 'Semimembranosus' => 5];
        $triceps = ['Triceps brachii caput longum' => 5, 'Triceps brachii caput laterale' => 5, 'Triceps brachii caput mediale' => 5];
        $elbowFlexors = ['Biceps brachii' => 5, 'Brachialis' => 5, 'Brachioradialis' => 3];
        $core = ['Rectus abdominis' => 2, 'Obliquus externus abdominis' => 2, 'Transversus abdominis' => 2];
        $erectors = ['Longissimus' => 5, 'Iliocostalis' => 5, 'Spinalis' => 5];
        $glutes = ['Gluteus maximus' => 5, 'Gluteus medius' => 2];
        $rows = [
            'Latissimus dorsi' => 5,
            'Trapezius pars transversa' => 5,
            'Rhomboideus major' => 5,
            'Deltoideus pars spinalis' => 3,
            'Biceps brachii' => 3,
            'Brachialis' => 3
        ];
        $horizontalPush = ['Pectoralis major' => 5, 'Deltoideus pars clavicularis' => 3]
            + array_fill_keys(array_keys($triceps), 3);
        $verticalPull = [
            'Latissimus dorsi' => 5,
            'Teres major' => 3,
            'Biceps brachii' => 3,
            'Brachialis' => 3,
            'Trapezius pars ascendens' => 3
        ];
        $verticalPush = [
            'Deltoideus pars clavicularis' => 5,
            'Deltoideus pars acromialis' => 3,
            'Trapezius pars ascendens' => 3,
            'Serratus anterior' => 3
        ] + array_fill_keys(array_keys($triceps), 3);
        $squat = $quads + ['Gluteus maximus' => 5, 'Adductor magnus' => 3, 'Gluteus medius' => 2] + $core;
        $hinge = $glutes + $hamstrings + array_fill_keys(array_keys($erectors), 3) + $core;
        $calf = ['Gastrocnemius caput mediale' => 5, 'Gastrocnemius caput laterale' => 5, 'Soleus' => 5];
        $hipAbductors = ['Gluteus medius' => 5, 'Gluteus minimus' => 3, 'Tensor fasciae latae' => 3];
        $adductors = ['Adductor longus' => 5, 'Adductor brevis' => 5, 'Adductor magnus' => 5, 'Gracilis' => 3];
        $hipFlexors = ['Psoas major' => 5, 'Iliacus' => 5, 'Rectus femoris' => 3] + $core;
        $crunch = ['Rectus abdominis' => 5, 'Obliquus externus abdominis' => 3];
        $rotation = ['Obliquus externus abdominis' => 5, 'Obliquus internus abdominis' => 5, 'Transversus abdominis' => 2];
        $grip = ['Flexor digitorum superficialis' => 5, 'Flexor digitorum profundus' => 5, 'Flexor pollicis longus' => 3];
        $cable = ['Subscapularis' => 5, 'Pectoralis major' => 3, 'Latissimus dorsi' => 3];

        $families = [
            ['liegestuetz erhoehter-liegestuetz liegestuetz-an-ringen wandliegestuetz', 'horizontal-push', $horizontalPush + ['Serratus anterior' => 3] + $core],
            ['bankdruecken-mit-langhantel kurzhantel-floor-press brustpresse-sitzend trx-bankdruecken trx-bankdruecken-einarmig lh-bankdruecken-flachbank', 'horizontal-push', $horizontalPush],
            ['kurzhantel-schraegbankdruecken lh-schraegbankdruecken-langhantel', 'incline-push', ['Deltoideus pars clavicularis' => 5] + $horizontalPush],
            ['kabel-flys butterfly kh-fliegende-bewegung-auf-der-schraegbank', 'shoulder-horizontal-adduct', ['Pectoralis major' => 5, 'Deltoideus pars clavicularis' => 3]],
            ['dips-am-barren assistierte-dips', null, $triceps + ['Pectoralis major' => 5, 'Deltoideus pars clavicularis' => 3]],
            ['schulterblatt-liegestuetz', 'scapula-protract', ['Serratus anterior' => 5] + $core],
            ['kabelrudern-sitzend rudern-an-der-maschine brustgestuetztes-kurzhantelrudern horizontales-rudern-an-ringen trx-rudern-einarmig dr-wolff-rudern-sitzend', 'horizontal-pull', $rows + $core],
            ['kurzhantelrudern-einarmig langhantelrudern', 'horizontal-pull', $rows + array_fill_keys(array_keys($erectors), 2) + $core],
            ['klimmzug-im-obergriff klimmzug-im-untergriff assistierter-klimmzug latzug-zur-brust', 'vertical-pull', $verticalPull],
            ['schulterblatt-klimmzug', 'scapula-depress', ['Latissimus dorsi' => 5, 'Trapezius pars ascendens' => 3, 'Teres major' => 3]],
            ['zug-mit-gestreckten-armen', 'shoulder-extend', ['Latissimus dorsi' => 5, 'Trapezius pars ascendens' => 3, 'Teres major' => 3]],
            ['schulterdruecken-mit-kurzhanteln schulterpresse-an-der-maschine pike-push-up', 'vertical-push', $verticalPush],
            ['landmine-press-einarmig', 'diagonal-push', $verticalPush],
            ['trx-front-delta-fly', 'shoulder-flex', ['Deltoideus pars clavicularis' => 5, 'Pectoralis major' => 3]],
            ['seitheben-mit-kurzhanteln seitheben-am-kabelzug', 'shoulder-abduct', ['Deltoideus pars acromialis' => 5, 'Supraspinatus' => 3]],
            ['reverse-butterfly trx-geteilter-deltamuskelmuskel-fly reha-fliegende-bewegung-hintere-schulter', 'shoulder-horizontal-abduct', ['Deltoideus pars spinalis' => 5, 'Trapezius pars transversa' => 3, 'Rhomboideus major' => 3]],
            ['face-pull', 'shoulder-face-pull', ['Deltoideus pars spinalis' => 5, 'Infraspinatus' => 3, 'Teres minor' => 3, 'Trapezius pars transversa' => 3]],
            ['schulterblatt-y-heben', 'shoulder-abduct', ['Trapezius pars ascendens' => 5, 'Deltoideus pars spinalis' => 3]],
            ['reha-nackenziehen-51', 'shoulder-upright-row', ['Deltoideus pars acromialis' => 5, 'Trapezius pars descendens' => 5, 'Biceps brachii' => 3]],
            ['schulterheben-mit-kurzhanteln', 'scapula-elevate', ['Trapezius pars descendens' => 5, 'Levator scapulae' => 3]],
            ['schulter-aussenrotation-mit-band dr-wolff-aussenrotation', 'shoulder-external', ['Infraspinatus' => 5, 'Teres minor' => 5]],
            ['schulter-innenrotation-mit-band', 'shoulder-internal', $cable],
            ['bizepscurl-mit-kurzhanteln scottcurl kabelcurl trx-bizeps-curl trx-bizep-curl-einarmig trx-bizep-curl-beidarmig', 'elbow-flex', $elbowFlexors],
            ['hammercurl', 'elbow-flex', ['Brachioradialis' => 5] + $elbowFlexors],
            ['trizepsdruecken-mit-seil trizepsstrecken-ueber-kopf trx-trizeppresse trx-trizepstrecken', 'elbow-extend', $triceps + ['Anconeus' => 3]],
            ['handgelenkbeugen', 'wrist-flex', ['Flexor carpi radialis' => 5, 'Flexor carpi ulnaris' => 5, 'Palmaris longus' => 3]],
            ['handgelenkstrecken', 'wrist-extend', ['Extensor carpi radialis longus' => 5, 'Extensor carpi radialis brevis' => 5, 'Extensor carpi ulnaris' => 5]],
            ['unterarmrotation-mit-kurzhantel', 'forearm-rotate', ['Pronator teres' => 5, 'Pronator quadratus' => 5, 'Supinator' => 5]],
            ['handtrainer-zusammendruecken', 'grip', $grip],
            ['farmer-s-walk', 'carry', $grip + ['Trapezius pars descendens' => 3] + $core],
            ['kniebeuge-ohne-gewicht kniebeuge-mit-langhantel frontkniebeuge goblet-squat hackenschmidt-kniebeuge beinpresse belt-squat reha-beinpressen-57 reha-kniebeugen-53 trx-einbeinig-kniebeuge', 'knee-dominant', $squat],
            ['step-up rueckwaertsausfallschritt bulgarischer-ausfallschritt trx-ausfallschritt-nach-hinten trx-ueberkreuzkniebeuge dr-wolff-po-beinpressen', 'knee-dominant', ['Gluteus medius' => 3] + $squat],
            ['seitlicher-ausfallschritt trx-ausfallschritt-seitlich', 'knee-dominant', ['Adductor magnus' => 5] + $squat],
            ['wandsitz', 'knee-dominant', $quads],
            ['beinstrecken-sitzend reha-beinstrecken-59', 'knee-extend', $quads],
            ['kreuzheben trap-bar-kreuzheben', 'hip-dominant', $hinge + array_fill_keys(array_keys($quads), 3)],
            ['rumaenisches-kreuzheben einbeiniges-kreuzheben kettlebell-swing', 'hip-dominant', $hinge],
            ['beckenheben einbeiniges-beckenheben hip-thrust-mit-langhantel hip-thrust-an-der-maschine trx-beckenheben trx-huefte-extension', 'hip-dominant', $glutes + array_fill_keys(array_keys($hamstrings), 3) + $core],
            ['beinbeugen-sitzend beinbeugen-liegend nordic-hamstring-curl beinbeugen-am-gymnastikball', 'knee-flex', $hamstrings + ['Biceps femoris caput breve' => 5, 'Gastrocnemius caput mediale' => 3]],
            ['rueckenstrecken-an-der-bank dr-wolff-hyperextension', 'hip-dominant', $erectors + $glutes + array_fill_keys(array_keys($hamstrings), 3)],
            ['unterarmstuetz dead-bug bauchroller-aus-dem-kniestand', 'trunk-anti-extension', ['Rectus abdominis' => 5, 'Transversus abdominis' => 3] + $core],
            ['trx-bauch-front', 'hip-flex', ['Rectus abdominis' => 5, 'Transversus abdominis' => 3] + $core],
            ['seitstuetz', 'trunk-anti-lateral-flex', ['Obliquus externus abdominis' => 5, 'Obliquus internus abdominis' => 5, 'Gluteus medius' => 2] + $core],
            ['pallof-press', 'trunk-anti-rotation', ['Obliquus externus abdominis' => 5, 'Obliquus internus abdominis' => 5, 'Gluteus medius' => 2] + $core],
            ['bird-dog', 'trunk-anti-rotation', ['Multifidus' => 3, 'Gluteus maximus' => 3, 'Longissimus' => 3] + $core],
            ['beinheben-im-hang trx-beinheben-mit-haendedruck trx-laufbewegung-in-rueckenlage-mit-widerstand hueftbeugung-im-stand-mit-band', 'hip-flex', $hipFlexors],
            ['dr-wolff-beinheben', 'trunk-flex', $hipFlexors],
            ['kabel-crunch dr-wolff-crunch-front bauchpressen rumpfbeugen', 'trunk-flex', $crunch],
            ['reha-bauchziehen-54', 'hip-flex', $crunch],
            ['dr-wolff-seitlicher-crunch', 'trunk-lateral-flex', $rotation],
            ['dr-wolff-lws-rotieren trx-ganzkoerperrotation', 'trunk-rotate', $rotation],
            ['bauchatmung-in-rueckenlage', null, ['Diaphragma' => 3]],
            ['beckenboden-anspannen-und-loesen', 'pelvic-floor', ['Pubococcygeus' => 5, 'Puborectalis' => 5, 'Iliococcygeus' => 5]],
            ['seitliches-bandgehen hueftabduktion-am-kabel', 'hip-abduction', $hipAbductors],
            ['clamshell', 'hip-external', ['Gluteus medius' => 5, 'Gluteus maximus' => 3]],
            ['hueftadduktion-am-kabel copenhagen-side-plank', 'hip-adduction', $adductors + $core],
            ['wadenheben-stehend', 'ankle-plantar', $calf],
            ['wadenheben-sitzend', 'ankle-plantar', ['Soleus' => 5, 'Gastrocnemius caput mediale' => 3, 'Gastrocnemius caput laterale' => 3]],
            ['fussheben-an-der-wand', 'ankle-dorsal', ['Tibialis anterior' => 5, 'Extensor hallucis longus' => 3, 'Extensor digitorum longus' => 3]],
            ['fuss-nach-aussen-fuehren-mit-band', 'ankle-evert', ['Fibularis longus' => 5, 'Fibularis brevis' => 5]],
            ['fuss-nach-innen-fuehren-mit-band', 'ankle-invert', ['Tibialis posterior' => 5, 'Tibialis anterior' => 3]],
            ['kurzer-fuss', 'foot-control', ['Abductor hallucis' => 3, 'Flexor digitorum brevis' => 3]],
            ['einbeinstand-auf-balancekissen dr-wolff-kreiselstand', 'balance', ['Tibialis posterior' => 2, 'Fibularis longus' => 2, 'Gluteus medius' => 2]],
            ['gehen-am-laufband gehen-auf-ebener-strecke crosstrainer', null, ['Gluteus maximus' => 3, 'Rectus femoris' => 3, 'Soleus' => 3]],
            ['fahrradergometer air-bike-intervalle treppensteigen-am-geraet', null, ['Vastus lateralis' => 3, 'Vastus medialis' => 3, 'Gluteus maximus' => 3]],
            ['rudern-am-ergometer', null, ['Vastus lateralis' => 3, 'Latissimus dorsi' => 3, 'Gluteus maximus' => 3, 'Biceps brachii' => 3]],
            ['doppelstockzug-am-skierg', null, ['Latissimus dorsi' => 3, 'Triceps brachii caput longum' => 3, 'Rectus abdominis' => 3]],
            ['seilspringen-beidbeinig', null, $calf + $core],
            ['box-jump schlitten-schieben', 'knee-dominant', $squat + array_fill_keys(array_keys($calf), 3)],
            ['battle-rope-wechselschlaege', null, ['Deltoideus pars clavicularis' => 3, 'Deltoideus pars acromialis' => 3] + $core],
            ['seitliche-schritte-in-der-koordinationsleiter', 'agility', ['Gluteus medius' => 2, 'Soleus' => 2, 'Tibialis anterior' => 2]],
            ['dr-wolff-extension-hws', 'neck-extend', ['Splenius capitis' => 3, 'Splenius cervicis' => 3, 'Semispinalis' => 3]],
            ['sanftes-halsnicken-in-rueckenlage', 'mobility', ['Longus colli' => 2, 'Longus capitis' => 2]],
            ['brustwirbelsaeulenrotation-in-seitenlage', 'mobility', ['Obliquus internus abdominis' => 2, 'Multifidus' => 2]],
            ['hueftbeugerdehnung-im-halbkniestand sprunggelenksmobilisation-an-der-wand wadendehnung-an-der-wand', 'mobility', []],
            ['90-90-hueftwechsel', 'mobility', ['Gluteus medius' => 2, 'Piriformis' => 2, 'Obturator internus' => 2]],
        ];

        $catalog = [];
        foreach ($families as [$slugs, $movement, $muscles]) {
            foreach (explode(' ', $slugs) as $slug) {
                $catalog[$slug] = ['movement' => $movement, 'muscles' => $muscles];
            }
        }

        return $catalog;
    }
}
