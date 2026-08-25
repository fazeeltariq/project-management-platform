import api from "../api/client.js";

export const taskService = {
  async list(workspaceId, projectId) {
    return (await api.get(`/tasks/${workspaceId}/${projectId}`)).data.tasks;
  },
  async get(workspaceId, projectId, taskId) {
    return (await api.get(`/tasks/${workspaceId}/${projectId}/${taskId}`)).data.task;
  },
  async create(workspaceId, projectId, input) {
    return (await api.post(`/tasks/${workspaceId}/${projectId}`, input)).data;
  },
  async update(workspaceId, projectId, taskId, input) {
    return (await api.patch(`/tasks/${workspaceId}/${projectId}/${taskId}`, input)).data;
  },
  async archive(workspaceId, projectId, taskId) {
    return (await api.delete(`/tasks/${workspaceId}/${projectId}/${taskId}`)).data;
  },
  async replaceDependencies(workspaceId, projectId, taskId, dependsOn) {
    return (await api.patch(`/tasks/${workspaceId}/${projectId}/${taskId}/dependencies`, { dependsOn })).data;
  },
  async assign(workspaceId, projectId, taskId, projectMemberId) {
    return (await api.patch(`/tasks/${workspaceId}/${projectId}/${taskId}/assign`, { projectMemberId })).data;
  },
  async updateStatus(workspaceId, projectId, taskId, status) {
    return (await api.patch(`/tasks/${workspaceId}/${projectId}/${taskId}/status`, { status })).data;
  },
};
