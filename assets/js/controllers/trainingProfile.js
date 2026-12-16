import axios from 'axios';

const endpoint = '/api/training-profile';

export default {
  load() { return axios.get(endpoint); },
  saveEquipment(ids) { return axios.put(endpoint + '/equipment', { ids }); },
  saveMeasurements(date, values) { return axios.put(endpoint + '/measurements/' + date, { values }); },
  deleteMeasurements(date) { return axios.delete(endpoint + '/measurements/' + date); }
};
