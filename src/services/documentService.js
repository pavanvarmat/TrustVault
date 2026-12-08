import api, { getApiBaseUrl } from './api';

const documentService = {
  async getDashboardOverview() {
    const response = await api.get('/api/documents/dashboard');
    return response.data;
  },

  async getOwnedDocuments(params = {}) {
    const response = await api.get('/api/documents', { params });
    return response.data;
  },

  async getSharedWithMe(params = {}) {
    const response = await api.get('/api/documents/shared', { params });
    return response.data;
  },

  async uploadDocument(file, onProgress) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await api.post('/api/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          onProgress(percent);
        }
      },
    });
    return response.data;
  },

  async getDocumentById(id) {
    const response = await api.get(`/api/documents/${id}`);
    return response.data;
  },

  async fetchViewBlob(id) {
    const response = await api.get(`/api/documents/${id}/view`, {
      responseType: 'blob',
    });
    return {
      blob: response.data,
      contentType: response.headers['content-type'] || 'application/octet-stream',
    };
  },

  async downloadDocument(id, filename) {
    const response = await api.get(`/api/documents/${id}/download`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename || 'document');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async deleteDocument(id) {
    const response = await api.delete(`/api/documents/${id}`);
    return response.data;
  },

  getApiEndpointUrl(path) {
    return `${getApiBaseUrl()}${path}`;
  },
};

export default documentService;
