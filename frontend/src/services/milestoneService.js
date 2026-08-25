import api from "../api/client.js";

const base = (workspaceId, projectId) => `/milestones/${workspaceId}/${projectId}`;

export const milestoneService = {
  async list(workspaceId, projectId) {
    return (await api.get(base(workspaceId, projectId))).data.milestones;
  },
  async get(workspaceId, projectId, milestoneId) {
    return (await api.get(`${base(workspaceId, projectId)}/${milestoneId}`)).data.milestone;
  },
  async create(workspaceId, projectId, input) {
    return (await api.post(base(workspaceId, projectId), input)).data;
  },
  async update(workspaceId, projectId, milestoneId, input) {
    return (await api.patch(`${base(workspaceId, projectId)}/${milestoneId}`, input)).data;
  },
  async updateStatus(workspaceId, projectId, milestoneId, status) {
    return (await api.patch(`${base(workspaceId, projectId)}/${milestoneId}/status`, { status })).data;
  },
  async archive(workspaceId, projectId, milestoneId) {
    return (await api.delete(`${base(workspaceId, projectId)}/${milestoneId}`)).data;
  },
};
