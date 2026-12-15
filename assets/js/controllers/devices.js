import axios from "axios";

function relatedIri(record, resource) {
  return typeof record === 'string' ? record : record?.['@id'] ?? '/api/' + resource + '/' + record.id;
}

function devicePayload(device) {
  return {
    name: device.name,
    seoLink: device.seoLink,
    previewPicturePath: device.previewPicturePath,
    deviceXDeviceOptions: device.deviceXDeviceOptions?.map(link => ({
      deviceOption: relatedIri(link.deviceOption, 'device_options'),
      deviceOptionValue: link.deviceOptionValue
    })),
    deviceXDeviceGroups: device.deviceXDeviceGroups?.map(link => ({
      deviceGroup: relatedIri(link.deviceGroup, 'device_groups')
    }))
  };
}

export default {
  create(device) {
    return axios.post("/api/devices", devicePayload(device));
  },
  update(device) {
    return axios.put("/api/devices/" + device.id, devicePayload(device));
  },
  delete(id) {
    return axios.delete("/api/devices/"+id, {
    });
  },
  findAll() {
    return axios.get("/api/devices");
  },
  findDevice(id) {
    return axios.get("/api/devices/"+id);
  },
  findDeviceForEdit(id) {
    return axios.get("/api/devices/"+id+"/1");
  },
  loadImages(id) {
    return axios.get("/api/devices/"+id+"/images");
  },
  deleteUploadImage(image) {
    return axios.delete("/api/uploads/image/"+image, {
    });
  },
  deleteDeviceImage(image, id) {
    return axios.delete("/api/devices/"+id+"/image/"+image, {
    });
  }
};
