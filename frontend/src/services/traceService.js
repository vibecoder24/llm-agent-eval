/**
 * Trace API service (Langfuse-inspired)
 */
import api from './api';

export const traceService = {
  /**
   * Get all traces with optional filters
   * @param {Object} params - Query params (offset, limit, session_id, project_id, tags, etc.)
   */
  async listTraces(params = {}) {
    const cleanParams = { ...params };
    if (!cleanParams.project_id) delete cleanParams.project_id;
    // Convert tags array to comma-separated string
    if (Array.isArray(cleanParams.tags)) {
      cleanParams.tags = cleanParams.tags.join(',');
    }
    const response = await api.get('/traces', { params: cleanParams });
    return response.data;
  },

  /**
   * Get a specific trace by ID
   * @param {string} traceId
   * @param {boolean} includeObservations - Include aggregated usage from observations
   */
  async getTrace(traceId, includeObservations = false) {
    const response = await api.get(`/traces/${traceId}`, {
      params: { include_observations: includeObservations }
    });
    return response.data;
  },

  /**
   * Create a new trace
   */
  async createTrace(traceData) {
    const response = await api.post('/traces', traceData);
    return response.data;
  },

  /**
   * Update a trace
   */
  async updateTrace(traceId, updateData) {
    const response = await api.patch(`/traces/${traceId}`, updateData);
    return response.data;
  },

  /**
   * Delete a trace
   */
  async deleteTrace(traceId) {
    const response = await api.delete(`/traces/${traceId}`);
    return response.data;
  },

  /**
   * Get trace statistics
   */
  async getStats(projectId = null) {
    const params = projectId ? { project_id: projectId } : {};
    const response = await api.get('/traces/stats', { params });
    return response.data;
  },

  /**
   * Get unique tags
   */
  async getTags(projectId = null) {
    const params = projectId ? { project_id: projectId } : {};
    const response = await api.get('/traces/tags', { params });
    return response.data;
  },

  // ============================================
  // Scores & Annotations
  // ============================================

  /**
   * Add a score to a trace
   */
  async addScore(traceId, score) {
    const response = await api.post(`/traces/${traceId}/scores`, score);
    return response.data;
  },

  /**
   * Add an annotation to a trace
   */
  async addAnnotation(traceId, annotation) {
    const response = await api.post(`/traces/${traceId}/annotations`, annotation);
    return response.data;
  },

  /**
   * Update tags on a trace
   */
  async updateTags(traceId, tags) {
    const response = await api.put(`/traces/${traceId}/tags`, { tags });
    return response.data;
  },

  /**
   * Update metadata on a trace
   */
  async updateMetadata(traceId, metadata) {
    const response = await api.patch(`/traces/${traceId}/metadata`, metadata);
    return response.data;
  },

  // ============================================
  // Observations
  // ============================================

  /**
   * Get observations for a trace
   */
  async getObservations(traceId) {
    const response = await api.get(`/traces/${traceId}/observations`);
    return response.data;
  },

  /**
   * Create an observation
   */
  async createObservation(observation) {
    const response = await api.post('/observations', observation);
    return response.data;
  },

  /**
   * Get a specific observation
   */
  async getObservation(observationId) {
    const response = await api.get(`/observations/${observationId}`);
    return response.data;
  },

  /**
   * Update an observation
   */
  async updateObservation(observationId, update) {
    const response = await api.patch(`/observations/${observationId}`, update);
    return response.data;
  },
};
