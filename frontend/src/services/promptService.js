/**
 * Prompt API service
 */
import api from './api';

export const promptService = {
  /**
   * Get all prompts
   * @param {Object} params - Query params (project_id, etc.)
   */
  async listPrompts(params = {}) {
    // Filter out null/undefined project_id
    const cleanParams = { ...params };
    if (!cleanParams.project_id) delete cleanParams.project_id;
    const response = await api.get('/prompts', { params: cleanParams });
    return response.data;
  },

  /**
   * Get all versions of a prompt
   */
  async getPromptVersions(name) {
    const response = await api.get(`/prompts/${name}/versions`);
    return response.data;
  },

  /**
   * Get active version of a prompt
   */
  async getActivePrompt(name) {
    const response = await api.get(`/prompts/${name}/active`);
    return response.data;
  },

  /**
   * Get prompt by ID
   */
  async getPromptById(promptId) {
    const response = await api.get(`/prompts/by-id/${promptId}`);
    return response.data;
  },

  /**
   * Create a new prompt version
   */
  async createPrompt(promptData) {
    const response = await api.post('/prompts', promptData);
    return response.data;
  },

  /**
   * Update a prompt
   */
  async updatePrompt(promptId, updateData) {
    const response = await api.put(`/prompts/${promptId}`, updateData);
    return response.data;
  },

  /**
   * Activate a prompt version
   */
  async activatePrompt(promptId) {
    const response = await api.post(`/prompts/${promptId}/activate`);
    return response.data;
  },

  /**
   * Delete a prompt
   */
  async deletePrompt(promptId) {
    const response = await api.delete(`/prompts/${promptId}`);
    return response.data;
  },
};
