import { equipmentAlternatives } from '../../shared/exerciseEquipment';

it('suggests a similar movement that needs different equipment within the published catalogue', () => {
  const muscles = [{ id: 5, level: 'primary' }];
  const exercise = { id: 'a', equipment: 'Brustpresse', requiredEquipment: ['Brustpresse'], movement: 'horizontal-push', muscles };
  const withoutMachine = { id: 'b', equipment: 'Ohne Geräte', requiredEquipment: [], movement: 'horizontal-push', muscles };
  const sameMachine = { id: 'c', equipment: 'Brustpresse', requiredEquipment: ['Brustpresse'], movement: 'horizontal-push', muscles };
  const anotherMovement = { id: 'd', equipment: 'Ohne Geräte', requiredEquipment: [], movement: 'horizontal-pull', muscles };
  const unpublished = { ...withoutMachine, id: 'e', selectable: false };
  const noCommonPrimary = { ...withoutMachine, id: 'f', muscles: [{ id: 8, level: 'primary' }] };

  expect(equipmentAlternatives(exercise, [exercise, sameMachine, anotherMovement, unpublished, noCommonPrimary, withoutMachine])).toEqual([withoutMachine]);
});
