import axios from "axios";

function exercisePayload(exercise) {
  return {
    name: exercise.name,
    seoLink: exercise.seoLink,
    description: exercise.description,
    specialFeatures: exercise.specialFeatures,
    previewPicturePath: exercise.previewPicturePath,
    movementPattern: exercise.movementPattern,
    setupPosition: exercise.setupPosition,
    targetPerSide: exercise.targetPerSide,
    beginnerGoal: exercise.beginnerGoal,
    prescriptions: exercise.prescriptions,
    catalogSelectable: exercise.catalogSelectable,
    easierVariant: exercise.easierVariant,
    exerciseXDeviceOptions: exercise.exerciseXDeviceOptions,
    exerciseXExerciseOptions: exercise.exerciseXExerciseOptions,
    exerciseXDevices: exercise.exerciseXDevices,
    exerciseXExerciseType: exercise.exerciseXExerciseType
  };
}

export default {
  create(exercise) {
    return axios.post("/api/exercises", exercisePayload(exercise));
  },
  update(exercise) {
    return axios.put("/api/exercises/" + exercise.id, exercisePayload(exercise));
  },
  delete(id) {
    return axios.delete("/api/exercises/"+id, {
    });
  },
  findAll() {
    return axios.get("/api/exercises");
  },
  findExercise(id) {
    return axios.get("/api/exercises/"+id);
  },
  findExerciseForEdit(id) {
    return axios.get("/api/exercises/"+id+"/1");
  },
  loadImages(id) {
    return axios.get("/api/exercises/"+id+"/images");
  },
  deleteUploadImage(image) {
    return axios.delete("/api/uploads/image/"+image, {
    });
  },
  deleteExerciseImage(image, id) {
    return axios.delete("/api/exercises/"+id+"/image/"+image, {
    });
  }
};
