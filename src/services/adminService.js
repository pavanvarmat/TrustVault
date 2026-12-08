import api from './api';

const adminService = {
  async getDashboard() {
    const response = await api.get('/api/admin/dashboard');
    return response.data;
  },

  async getAuditLogs(params = {}) {
    const response = await api.get('/api/admin/audit', { params });
    return response.data;
  },
};

export default adminService;
