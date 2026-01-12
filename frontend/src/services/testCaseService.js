/**
 * Test Case API service
 */
import api from './api';

export const testCaseService = {
  /**
   * Get all test cases with optional filters
   * @param {Object} params - Query params (skip, limit, tags, search, project_id, etc.)
   */
  async listTestCases(params = {}) {
    // Filter out null/undefined project_id
    const cleanParams = { ...params };
    if (!cleanParams.project_id) delete cleanParams.project_id;
    const response = await api.get('/test-cases', { params: cleanParams });
    return response.data;
  },

  /**
   * Get a specific test case by ID
   */
  async getTestCase(testCaseId) {
    const response = await api.get(`/test-cases/${testCaseId}`);
    return response.data;
  },

  /**
   * Create a new test case
   */
  async createTestCase(testCaseData) {
    const response = await api.post('/test-cases', testCaseData);
    return response.data;
  },

  /**
   * Update a test case
   */
  async updateTestCase(testCaseId, updateData) {
    const response = await api.put(`/test-cases/${testCaseId}`, updateData);
    return response.data;
  },

  /**
   * Delete a test case
   */
  async deleteTestCase(testCaseId) {
    const response = await api.delete(`/test-cases/${testCaseId}`);
    return response.data;
  },

  /**
   * Get all unique tags
   */
  async getAllTags() {
    const response = await api.get('/test-cases/tags/all');
    return response.data;
  },

  /**
   * Run a single test case
   */
  async runTestCase(testCaseId, options = {}) {
    const response = await api.post(`/test-cases/${testCaseId}/run`, {
      prompt_version: options.promptVersion || null,
      timeout: options.timeout || 60.0,
    });
    return response.data;
  },

  /**
   * Run multiple test cases
   */
  async runBatchTests(testCaseIds, options = {}) {
    const response = await api.post('/test-cases/run-batch', {
      test_case_ids: testCaseIds,
      prompt_version: options.promptVersion || null,
      timeout: options.timeout || 60.0,
    });
    return response.data;
  },

  /**
   * Run all test cases
   */
  async runAllTests(options = {}) {
    const response = await api.post('/test-cases/run-all', {
      prompt_version: options.promptVersion || null,
      timeout: options.timeout || 60.0,
    });
    return response.data;
  },
};
