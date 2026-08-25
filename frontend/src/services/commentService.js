import api from "../api/client.js";

const base = (workspaceId, projectId, taskId) =>
  `/comments/${workspaceId}/${projectId}/${taskId}`;

export const commentService = {
  async list(workspaceId, projectId, taskId) {
    return (await api.get(base(workspaceId, projectId, taskId))).data.comments;
  },
  async create(workspaceId, projectId, taskId, input) {
    return (await api.post(base(workspaceId, projectId, taskId), input)).data;
  },
  async update(workspaceId, projectId, taskId, commentId, content) {
    return (await api.patch(`${base(workspaceId, projectId, taskId)}/${commentId}`, { content })).data;
  },
  async remove(workspaceId, projectId, taskId, commentId) {
    return (await api.delete(`${base(workspaceId, projectId, taskId)}/${commentId}`)).data;
  },
};
