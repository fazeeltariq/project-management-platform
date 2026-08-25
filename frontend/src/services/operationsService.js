import api from "../api/client.js";

export const operationsService = {
  async dashboard(workspaceId, issueLimit = 10) {
    return (await api.get(`/operations/${workspaceId}/dashboard`, { params: { issueLimit } })).data.dashboard;
  },
};
