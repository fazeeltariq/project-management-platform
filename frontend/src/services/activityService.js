import api from "../api/client.js";

export const activityService = {
  async workspace(workspaceId) {
    return (await api.get(`/activity/workspace/${workspaceId}`)).data.activities;
  },
  async project(workspaceId, projectId) {
    return (await api.get(`/activity/workspace/${workspaceId}/project/${projectId}`)).data.activities;
  },
  async task(workspaceId, projectId, taskId) {
    return (await api.get(`/activity/workspace/${workspaceId}/project/${projectId}/task/${taskId}`)).data.activities;
  },
};
