import axios from 'axios';

const endpoint = '/api/training-workspace';
const publicClient = axios.create();
const demo = active => endpoint + (active ? '/demo/aktiv' : '/demo');
const muscles = id => endpoint + '/catalog/' + id + '/muscles';

export default {
  deviceExercises(id) { return axios.get(endpoint + '/devices/' + id + '/exercises'); },
  muscle(id) { return axios.get(endpoint + '/muscles/' + id); },
  exerciseMuscles(id) { return axios.get(muscles(id)); },
  saveMuscleLoad(id, muscle, level) { return axios.put(muscles(id) + '/' + muscle, { level }); },
  removeMuscleLoad(id, muscle) { return axios.delete(muscles(id) + '/' + muscle); },
  guidance() { return publicClient.get(endpoint + '/guidance'); },
  loadDemo(active = false) { return publicClient.get(demo(active)); },
  saveDemo(result, active = false) { return publicClient.put(demo(active), result); },
  deleteDemo(active = false) { return publicClient.delete(demo(active)); },
  starters() { return publicClient.get(endpoint + '/starters'); },
  catalog() { return axios.get(endpoint + '/catalog'); },
  loadSensors(goal) { return axios.get(endpoint + '/goals/' + goal + '/sensors'); },
  saveSensors(goal, revision, updates, removed) {
    return axios.put(endpoint + '/goals/' + goal + '/sensors', { revision, updates, removed });
  },
  loadEvidence() { return axios.get(endpoint + '/load-evidence'); },
  load() { return axios.get(endpoint); },
  save(revision, document) { return axios.put(endpoint, { revision, document }); }
};
