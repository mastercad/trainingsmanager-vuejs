import axios from 'axios';
import Exercises from '../../controllers/exercises';

jest.mock('axios');

it('sends publication and variant fields through the actual create and update API calls', () => {
  const exercise = {
    id: 21, name: 'Kabelrudern', catalogSelectable: true, easierVariant: '/api/exercises/24',
    exerciseXDevices: [{ device: '/api/devices/3', optionalEquipment: true }]
  };

  Exercises.create(exercise);
  Exercises.update(exercise);

  const publication = expect.objectContaining({
    catalogSelectable: true,
    easierVariant: '/api/exercises/24',
    exerciseXDevices: [{ device: '/api/devices/3', optionalEquipment: true }]
  });
  expect(axios.post).toHaveBeenCalledWith('/api/exercises', publication);
  expect(axios.put).toHaveBeenCalledWith('/api/exercises/21', publication);
});
