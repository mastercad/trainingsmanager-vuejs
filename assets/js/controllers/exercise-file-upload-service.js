import axios from 'axios';

export function upload(formData) {
  return axios.post('/api/exercises/images', formData);
}
