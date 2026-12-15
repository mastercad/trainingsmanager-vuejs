const regions = {
  'Brust': ['anterior', 46, 20, 'Brustkorb vorne'],
  'Schulter': ['anterior', 37, 17, 'Schulter'],
  'Rotatorenmanschette': ['posterior', 40, 28, 'Tief im Schulterbereich um das Schulterblatt'],
  'Oberer Rücken und Schulterblatt': ['posterior', 51, 25, 'Oberer Rücken am Schulterblatt'],
  'Breiter Rücken': ['posterior', 54, 35, 'Seitlicher Rücken unterhalb des Schulterblatts'],
  'Rückenstrecker': ['posterior', 48, 37, 'Entlang der Wirbelsäule'],
  'Rücken': ['posterior', 47, 34, 'Rücken'],
  'Hals und Nacken': ['posterior', 47, 17, 'Hals und Nacken'],
  'Oberarmbeuger': ['anterior', 63, 26, 'Vorderseite des Oberarms'],
  'Oberarmstrecker': ['posterior', 37, 33, 'Rückseite des Oberarms'],
  'Arme': ['anterior', 63, 27, 'Oberarm'],
  'Unterarm und Hand': ['anterior', 66, 37, 'Unterarm und Hand'],
  'Bauch und Rumpf': ['anterior', 47, 33, 'Bauchwand und Rumpf'],
  'Bauch': ['anterior', 47, 33, 'Bauchwand'],
  'Atemmuskulatur': ['anterior', 47, 25, 'Im Brustkorb, teils unterhalb der sichtbaren Muskeln'],
  'Beckenboden': ['anterior', 47, 46, 'Tief im unteren Becken'],
  'Gesäß und Hüftabduktoren': ['posterior', 43, 46, 'Gesäß und seitliche Hüfte'],
  'Tiefe Hüftrotatoren': ['posterior', 51, 48, 'Tief im hinteren Hüftbereich'],
  'Hüftbeuger': ['anterior', 52, 43, 'Vorderseite der Hüfte, teilweise tief im Becken'],
  'Hüftadduktoren': ['anterior', 51, 50, 'Innenseite des Oberschenkels'],
  'Vorderer Oberschenkel': ['anterior', 43, 53, 'Vorderseite des Oberschenkels'],
  'Hinterer Oberschenkel': ['posterior', 43, 55, 'Rückseite des Oberschenkels'],
  'Wade': ['posterior', 43, 69, 'Rückseite des Unterschenkels'],
  'Unterschenkel und Fuß': ['anterior', 42, 75, 'Unterschenkel und Fuß']
};

const individual = {
  'Unterer Bauch': ['anterior', 47, 39, 'Unterer Abschnitt der Bauchwand'],
  'Oberer Rücken': regions['Oberer Rücken und Schulterblatt'],
  'Unterer Rücken': ['posterior', 48, 42, 'Unterer Rücken'],
  'Großer Rückenmuskel': regions['Breiter Rücken'],
  Bizeps: regions.Oberarmbeuger,
  Trizeps: regions.Oberarmstrecker,
  'Oberer Brustmuskel': regions.Brust,
  'Tibialis anterior': ['anterior', 43, 69, 'Vorne am Schienbein'],
  'Rectus femoris': regions['Vorderer Oberschenkel'],
  'Rectus abdominis': regions['Bauch und Rumpf'],
  'Diaphragma': ['anterior', 47, 25, 'Das Zwerchfell liegt im Rumpf zwischen Brust- und Bauchraum.']
};

const specificRegions = [
  [/^(Lumbricales manus|Interossei .*manus|Interossei palmares|.*(?:pollicis|digiti minimi).*manus|Opponens (?:pollicis|digiti minimi)|Adductor pollicis|Abductor pollicis brevis|Flexor pollicis brevis)$/, ['anterior', 70, 49, 'Hand und Daumenballen']],
  [/^(.*(?:hallucis|digiti|minimi).*(?:pedis|brevis)|Lumbricales pedis|Interossei .*pedis|Interossei plantares|Quadratus plantae|Abductor hallucis|Adductor hallucis|Flexor digitorum brevis)$/, ['anterior', 49, 82, 'Fuß, teilweise an der Fußsohle']],
  [/^(Extensor carpi|Extensor digitorum$|Extensor indicis|Extensor pollicis|Extensor digiti minimi$|Abductor pollicis longus|Supinator)/, ['posterior', 65, 38, 'Rückseite des Unterarms']],
  [/^(Flexor carpi|Flexor digitorum (?:profundus|superficialis)|Flexor pollicis longus|Palmaris longus|Pronator)/, ['anterior', 67, 38, 'Vorderseite des Unterarms']],
  [/^(Tibialis posterior|Flexor (?:digitorum|hallucis) longus|Plantaris)$/, ['posterior', 52, 70, 'Tiefer Bereich an der Rückseite des Unterschenkels']],
  [/^(Extensor (?:hallucis|digitorum) longus|Fibularis tertius)$/, ['anterior', 43, 69, 'Vorderseite des Unterschenkels']],
  [/^(Fibularis longus|Fibularis brevis)$/, ['anterior', 42, 69, 'Außenseite des Unterschenkels']],
  [/^Deltoideus pars spinalis$/, ['posterior', 58, 25, 'Hinterer Anteil des Deltamuskels an der Schulter']],
  [/^(Obliquus externus abdominis|Obliquus internus abdominis|Transversus abdominis)$/, ['anterior', 39, 34, 'Seitliche Bauchwand']],
  [/^(Longus capitis|Longus colli|Scalenus|Sternocleidomastoideus)/, ['anterior', 47, 13, 'Vordere und seitliche Halsregion']],
  [/^(Trapezius pars descendens)$/, ['posterior', 48, 21, 'Oberer Anteil des Kapuzenmuskels zwischen Nacken und Schulter']],
  [/^(Trapezius pars transversa)$/, ['posterior', 50, 26, 'Mittlerer Anteil des Kapuzenmuskels zwischen den Schulterblättern']],
  [/^(Trapezius pars ascendens)$/, ['posterior', 51, 32, 'Unterer Anteil des Kapuzenmuskels am oberen Rücken']]
];

export function muscleAnatomy(muscle) {
  const specific = specificRegions.find(([pattern]) => pattern.test(muscle.name))?.[1];
  const view = individual[muscle.name] ?? specific ?? muscle.muscleXMuscleGroups
    ?.map(link => regions[link.muscleGroup?.name]).find(Boolean);
  if (!view) return null;
  const [side, x, y, location] = view;
  return { side, x, y, location };
}
