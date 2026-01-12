/**
 * Evaluation API service
 */
import api from './api';

export const evaluationService = {
  /**
   * Get all evaluations
   */
  async listEvaluations(params = {}) {
    const response = await api.get('/evaluations', { params });
    return response.data;
  },

  /**
   * Get a specific evaluation by ID
   */
  async getEvaluation(evaluationId) {
    const response = await api.get(`/evaluations/${evaluationId}`);
    return response.data;
  },

  /**
   * Create a new evaluation
   */
  async createEvaluation(evaluationData) {
    const response = await api.post('/evaluations', evaluationData);
    return response.data;
  },

  /**
   * Delete an evaluation
   */
  async deleteEvaluation(evaluationId) {
    const response = await api.delete(`/evaluations/${evaluationId}`);
    return response.data;
  },
};
