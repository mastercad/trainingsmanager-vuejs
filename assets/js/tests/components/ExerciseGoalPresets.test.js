import axios from 'axios';
import Exercises from '../../controllers/exercises';

test('sends the edited catalogue prescriptions to the exercise API without flattening the goal keys', async () => {
  const prescriptions = {
    endurance: { label: 'Grundlagenausdauer', sets: 1, duration: 1800, minimumDuration: 900, rest: 0 },
    activity: { label: 'Bewegungszeit', sets: 1, duration: 900, rest: 0 }
  };
  const request = jest.spyOn(axios, 'put').mockResolvedValue({});
  try {
    await Exercises.update({ id: 8, name: 'Laufband', prescriptions });
    expect(request).toHaveBeenCalledWith('/api/exercises/8', expect.objectContaining({ prescriptions }));
  } finally {
    request.mockRestore();
  }
});
