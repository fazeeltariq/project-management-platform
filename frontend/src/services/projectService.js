import api from "../api/client.js";

export const projectService = {
  async list(workspaceId) {
    return (await api.get(`/projects/${workspaceId}`)).data.projects;
  },
  async get(workspaceId, projectId) {
    return (await api.get(`/projects/${workspaceId}/${projectId}`)).data.project;
  },
  async create(workspaceId, input) {
    return (await api.post(`/projects/${workspaceId}`, input)).data;
  },
  async update(workspaceId, projectId, input) {
    return (await api.patch(`/projects/${workspaceId}/${projectId}`, input)).data;
  },
  async archive(workspaceId, projectId) {
    return (await api.delete(`/projects/${workspaceId}/${projectId}`)).data;
  },
  async addMember(workspaceId, projectId, workspaceMemberId) {
    return (await api.post(`/projects/${workspaceId}/${projectId}/members/${workspaceMemberId}`)).data;
  },
  async removeMember(workspaceId, projectId, workspaceMemberId) {
    return (await api.delete(`/projects/${workspaceId}/${projectId}/members/${workspaceMemberId}`)).data;
  },
  async workload(workspaceId, projectId) {
    return (await api.get(`/projects/${workspaceId}/${projectId}/workload`)).data.workload;
  },
  async health(workspaceId, projectId) {
    return (await api.get(`/projects/${workspaceId}/${projectId}/health`)).data.health;
  },
};
