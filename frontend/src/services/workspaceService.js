import api from "../api/client.js";

export const workspaceService = {
  async list() {
    return (await api.get("/workspace")).data.workspaces;
  },
  async get(workspaceId) {
    return (await api.get(`/workspace/${workspaceId}`)).data.workspace;
  },
  async create(input) {
    return (await api.post("/workspace", input)).data;
  },
  async members(workspaceId) {
    return (await api.get(`/workspace/${workspaceId}/members`)).data.workspaceMembers;
  },
  async invite(workspaceId, input) {
    return (await api.post(`/workspace/${workspaceId}/invite`, input)).data;
  },
  async updateRole(workspaceId, memberId, newRole) {
    return (await api.patch(`/workspace/${workspaceId}/members/${memberId}/role`, { newRole })).data;
  },
  async updateCapacity(workspaceId, memberId, weeklyCapacityHours) {
    return (await api.patch(`/workspace/${workspaceId}/members/${memberId}/capacity`, { weeklyCapacityHours })).data;
  },
  async removeMember(workspaceId, memberId) {
    return (await api.delete(`/workspace/${workspaceId}/members/${memberId}`)).data;
  },
  async workload(workspaceId) {
    return (await api.get(`/workspace/${workspaceId}/workload`)).data.workload;
  },
  async invitations() {
    return (await api.get("/workspace/invitations")).data.invitations;
  },
  async acceptInvitation(invitationId) {
    return (await api.post(`/workspace/invitations/${invitationId}/accept`)).data;
  },
  async rejectInvitation(invitationId) {
    return (await api.post(`/workspace/invitations/${invitationId}/reject`)).data;
  },
};
