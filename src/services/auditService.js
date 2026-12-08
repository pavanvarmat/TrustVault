import api from './api';

const auditService = {
  async getAuditLogs(params = {}) {
    const response = await api.get('/api/audit', { params });
    return response.data;
  },

  async getDocumentAuditLogs(documentId) {
    const response = await api.get(`/api/documents/${documentId}/audit`);
    return response.data;
  },
};

export default auditService;
