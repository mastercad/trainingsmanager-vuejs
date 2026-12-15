import axios from "axios";

export default {
  create(plan) {
    return axios.post("/api/training_plans", plan);
  },
  update(id, changes) {
    return axios.put("/api/training_plans/" + id, changes);
  },
  delete(id) {
    return axios.delete("/api/training_plans/" + id);
  },
  findAll() {
    return axios.get("/api/training_plans");
  },
  users() {
    return axios.get("/api/users");
  }
};
