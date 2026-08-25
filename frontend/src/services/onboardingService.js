import api from "../api/client.js";

const base = (workspaceId) => `/onboarding/${workspaceId}`;

export const onboardingService = {
  async activeTemplate(workspaceId) {
    return (await api.get(`${base(workspaceId)}/templates/active`)).data.template;
  },
  async createTemplate(workspaceId, input) {
    return (await api.post(`${base(workspaceId)}/templates`, input)).data;
  },
  async updateTemplate(workspaceId, templateId, input) {
    return (await api.patch(`${base(workspaceId)}/templates/${templateId}`, input)).data;
  },
  async archiveTemplate(workspaceId, templateId) {
    return (await api.delete(`${base(workspaceId)}/templates/${templateId}`)).data;
  },
  async processes(workspaceId, params = {}) {
    return (await api.get(`${base(workspaceId)}/processes`, { params })).data;
  },
  async myProcess(workspaceId) {
    return (await api.get(`${base(workspaceId)}/processes/me`)).data.process;
  },
  async process(workspaceId, processId) {
    return (await api.get(`${base(workspaceId)}/processes/${processId}`)).data.process;
  },
  async createProcess(workspaceId, input) {
    return (await api.post(`${base(workspaceId)}/processes`, input)).data;
  },
  async updateSupervisor(workspaceId, processId, supervisorId) {
    return (await api.patch(`${base(workspaceId)}/processes/${processId}/supervisor`, { supervisorId })).data;
  },
  async updateStep(workspaceId, processId, stepId, status) {
    return (await api.patch(`${base(workspaceId)}/processes/${processId}/steps/${stepId}/status`, { status })).data;
  },
};
