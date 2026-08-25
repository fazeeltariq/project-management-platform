import api from "../api/client.js";

export const resourceService = {
  async list(workspaceId) {
    return (await api.get(`/resources/${workspaceId}`)).data.resources;
  },
  async get(workspaceId, resourceId) {
    return (await api.get(`/resources/${workspaceId}/${resourceId}`)).data.resource;
  },
  async create(workspaceId, input) {
    return (await api.post(`/resources/${workspaceId}`, input)).data;
  },
  async update(workspaceId, resourceId, input) {
    return (await api.patch(`/resources/${workspaceId}/${resourceId}`, input)).data;
  },
  async archive(workspaceId, resourceId) {
    return (await api.delete(`/resources/${workspaceId}/${resourceId}`)).data;
  },
  async conflicts(workspaceId, startAt, endAt) {
    return (await api.get(`/resources/${workspaceId}/conflicts`, { params: { startAt, endAt } })).data.report;
  },
};

const allocationBase = (workspaceId, projectId) =>
  `/resource-allocations/${workspaceId}/${projectId}`;

export const allocationService = {
  async list(workspaceId, projectId, params = {}) {
    return (await api.get(allocationBase(workspaceId, projectId), { params })).data.allocations;
  },
  async get(workspaceId, projectId, allocationId) {
    return (await api.get(`${allocationBase(workspaceId, projectId)}/${allocationId}`)).data;
  },
  async create(workspaceId, projectId, input) {
    return (await api.post(allocationBase(workspaceId, projectId), input)).data;
  },
  async update(workspaceId, projectId, allocationId, input) {
    return (await api.patch(`${allocationBase(workspaceId, projectId)}/${allocationId}`, input)).data;
  },
  async archive(workspaceId, projectId, allocationId) {
    return (await api.delete(`${allocationBase(workspaceId, projectId)}/${allocationId}`)).data;
  },
};
