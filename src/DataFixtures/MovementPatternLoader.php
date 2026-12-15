<?php

declare(strict_types=1);

namespace App\DataFixtures;

use Doctrine\DBAL\Connection;

use function explode;

final class MovementPatternLoader
{
    private const array DEFAULTS = [
        ['horizontal-push', 'Horizontales Drücken', 'horizontal-pull', 'Horizontales Drücken und Ziehen', 'Drücken'],
        ['horizontal-pull', 'Horizontales Ziehen', 'horizontal-push', 'Horizontales Drücken und Ziehen', 'Ziehen'],
        ['vertical-push', 'Vertikales Drücken', 'vertical-pull', 'Vertikales Drücken und Ziehen', 'Drücken'],
        ['vertical-pull', 'Vertikales Ziehen', 'vertical-push', 'Vertikales Drücken und Ziehen', 'Ziehen'],
        ['knee-dominant', 'Kniebetonte Übungen', 'hip-dominant', 'Knie- und hüftbetonte Übungen', 'Kniebetont'],
        ['hip-dominant', 'Hüftbetonte Übungen', 'knee-dominant', 'Knie- und hüftbetonte Übungen', 'Hüftbetont'],
        ['elbow-flex', 'Ellenbogen beugen', 'elbow-extend', 'Ellenbogen beugen und strecken', 'Beugen'],
        ['elbow-extend', 'Ellenbogen strecken', 'elbow-flex', 'Ellenbogen beugen und strecken', 'Strecken'],
        ['wrist-flex', 'Handgelenk beugen', 'wrist-extend', 'Handgelenk beugen und strecken', 'Beugen'],
        ['wrist-extend', 'Handgelenk strecken', 'wrist-flex', 'Handgelenk beugen und strecken', 'Strecken'],
        ['shoulder-external', 'Schulter nach außen drehen', 'shoulder-internal', 'Schulter nach außen und innen drehen', 'Außenrotation'],
        ['shoulder-internal', 'Schulter nach innen drehen', 'shoulder-external', 'Schulter nach außen und innen drehen', 'Innenrotation'],
        ['hip-abduction', 'Bein abspreizen', 'hip-adduction', 'Bein abspreizen und heranführen', 'Abspreizen'],
        ['hip-adduction', 'Bein heranführen', 'hip-abduction', 'Bein abspreizen und heranführen', 'Heranführen'],
        ['ankle-plantar', 'Fuß senken', 'ankle-dorsal', 'Fuß senken und heben', 'Senken'],
        ['ankle-dorsal', 'Fuß heben', 'ankle-plantar', 'Fuß senken und heben', 'Heben'],
        ['ankle-evert', 'Fuß nach außen führen', 'ankle-invert', 'Fuß nach außen und innen führen', 'Nach außen'],
        ['ankle-invert', 'Fuß nach innen führen', 'ankle-evert', 'Fuß nach außen und innen führen', 'Nach innen'],
        ['shoulder-flex', 'Frontheben', null, null, null],
        ['shoulder-abduct', 'Seitliches Armheben', null, null, null],
        ['shoulder-horizontal-adduct', 'Arme vor der Brust zusammenführen', null, null, null],
        ['shoulder-horizontal-abduct', 'Arme auf Schulterhöhe öffnen', null, null, null],
        ['shoulder-extend', 'Gestreckte Arme absenken', null, null, null],
        ['scapula-protract', 'Schulterblätter nach vorn führen', null, null, null],
        ['scapula-depress', 'Schulterblätter absenken', null, null, null],
        ['scapula-elevate', 'Schulterblätter anheben', null, null, null],
        ['shoulder-upright-row', 'Aufrechtes Rudern', null, null, null],
        ['shoulder-face-pull', 'Zug zum Gesicht', null, null, null],
        ['forearm-rotate', 'Unterarm drehen', null, null, null],
        ['grip', 'Griffkraft', null, null, null],
        ['carry', 'Tragen', null, null, null],
        ['knee-extend', 'Knie strecken', null, null, null],
        ['knee-flex', 'Knie beugen', null, null, null],
        ['hip-flex', 'Hüfte beugen', null, null, null],
        ['hip-external', 'Hüfte nach außen drehen', null, null, null],
        ['trunk-flex', 'Rumpf beugen', null, null, null],
        ['trunk-lateral-flex', 'Rumpf seitlich beugen', null, null, null],
        ['trunk-rotate', 'Rumpf drehen', null, null, null],
        ['trunk-anti-extension', 'Rumpf gegen Überstreckung stabilisieren', null, null, null],
        ['trunk-anti-lateral-flex', 'Rumpf gegen Seitneigung stabilisieren', null, null, null],
        ['trunk-anti-rotation', 'Rumpf gegen Drehung stabilisieren', null, null, null],
        ['neck-extend', 'Nacken strecken', null, null, null],
        ['foot-control', 'Fußgewölbe aktivieren', null, null, null],
        ['pelvic-floor', 'Beckenboden aktivieren', null, null, null],
        ['balance', 'Gleichgewicht', null, null, null],
        ['agility', 'Seitliche Schritte und Koordination', null, null, null],
        ['diagonal-push', 'Diagonales Drücken', null, null, null],
        ['incline-push', 'Schräges Drücken', null, null, null],
        ['mobility', 'Mobilität und Dehnung', null, null, null]
    ];

    private const array CORRECTIONS = [
        ['diagonal-push', 'vertical-push', 'landmine-press-einarmig'],
        ['shoulder-flex', null, 'trx-front-delta-fly'],
        ['shoulder-abduct', null, 'seitheben-mit-kurzhanteln seitheben-am-kabelzug schulterblatt-y-heben'],
        ['shoulder-horizontal-adduct', null, 'kh-fliegende-bewegung-auf-der-schraegbank kabel-flys butterfly'],
        ['shoulder-horizontal-abduct', null, 'trx-geteilter-deltamuskelmuskel-fly reha-fliegende-bewegung-hintere-schulter reverse-butterfly'],
        ['shoulder-extend', null, 'zug-mit-gestreckten-armen'],
        ['scapula-protract', null, 'schulterblatt-liegestuetz'],
        ['scapula-depress', null, 'schulterblatt-klimmzug'],
        ['scapula-elevate', null, 'schulterheben-mit-kurzhanteln'],
        ['shoulder-upright-row', null, 'reha-nackenziehen-51'],
        ['shoulder-face-pull', null, 'face-pull'],
        ['forearm-rotate', null, 'unterarmrotation-mit-kurzhantel'],
        ['grip', null, 'handtrainer-zusammendruecken'],
        ['carry', null, 'farmer-s-walk'],
        ['knee-extend', null, 'reha-beinstrecken-59 beinstrecken-sitzend'],
        ['knee-flex', null, 'beinbeugen-sitzend beinbeugen-liegend nordic-hamstring-curl beinbeugen-am-gymnastikball'],
        ['hip-flex', null, 'trx-bauch-front trx-beinheben-mit-haendedruck trx-laufbewegung-in-rueckenlage-mit-widerstand reha-bauchziehen-54 beinheben-im-hang hueftbeugung-im-stand-mit-band'],
        ['hip-external', null, 'clamshell'],
        ['trunk-flex', null, 'dr-wolff-beinheben dr-wolff-crunch-front bauchpressen rumpfbeugen kabel-crunch'],
        ['trunk-lateral-flex', null, 'dr-wolff-seitlicher-crunch'],
        ['trunk-rotate', null, 'trx-ganzkoerperrotation dr-wolff-lws-rotieren'],
        ['trunk-anti-extension', null, 'unterarmstuetz dead-bug bauchroller-aus-dem-kniestand'],
        ['trunk-anti-lateral-flex', null, 'seitstuetz'],
        ['trunk-anti-rotation', null, 'pallof-press bird-dog'],
        ['neck-extend', null, 'dr-wolff-extension-hws'],
        ['foot-control', null, 'kurzer-fuss'],
        ['pelvic-floor', null, 'beckenboden-anspannen-und-loesen'],
        ['balance', null, 'dr-wolff-kreiselstand einbeinstand-auf-balancekissen'],
        ['agility', null, 'seitliche-schritte-in-der-koordinationsleiter'],
        ['knee-dominant', null, 'wandsitz'],
        ['mobility', null, 'brustwirbelsaeulenrotation-in-seitenlage 90-90-hueftwechsel sanftes-halsnicken-in-rueckenlage'],
        ['incline-push', 'horizontal-push', 'kurzhantel-schraegbankdruecken lh-schraegbankdruecken-langhantel']
    ];

    public function __construct(private readonly Connection $database)
    {
    }

    public function load(): void
    {
        foreach (self::DEFAULTS as $index => [$id, $label, $counterpart, $pairLabel, $side]) {
            $state = $this->database->fetchOne('SELECT primary_side FROM movement_patterns WHERE id = ?', [$id]);
            $values = [
                'label' => $label,
                'counterpart' => $counterpart,
                'pair_label' => $pairLabel,
                'pair_side' => $side,
                'primary_side' => $counterpart !== null && $index % 2 === 0 ? 1 : 0,
            ];
            if ($state === false) {
                $this->database->insert('movement_patterns', ['id' => $id] + $values);
            } elseif ((int) $state === -1) {
                $this->database->update('movement_patterns', $values, ['id' => $id, 'primary_side' => -1]);
            }
        }

        foreach (self::CORRECTIONS as [$movement, $previous, $links]) {
            foreach (explode(' ', $links) as $link) {
                $this->database->executeStatement(
                    'UPDATE exercises SET movement_pattern = ? WHERE seo_link = ? AND movement_pattern <=> ?',
                    [$movement, $link, $previous]
                );
            }
        }
    }
}
