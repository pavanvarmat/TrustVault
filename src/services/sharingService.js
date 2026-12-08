import api from './api';

const sharingService = {
  async searchUsers(query) {
    const response = await api.get('/api/users/search', {
      params: { q: query },
    });
    return response.data;
  },

  async getDocumentShares(documentId) {
    const response = await api.get(`/api/documents/${documentId}/shares`);
    return response.data;
  },

  async grantAccess(documentId, { recipientId, recipientEmail, permission }) {
    const response = await api.post(`/api/documents/${documentId}/share`, {
      recipientId,
      recipientEmail,
      permission,
    });
    return response.data;
  },

  async revokeAccess(documentId, shareId) {
    const response = await api.delete(
      `/api/documents/${documentId}/shares/${shareId}`
    );
    return response.data;
  },
};

export default sharingService;
