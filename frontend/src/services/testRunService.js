/**
 * Test run service for managing test execution history
 */
import api from './api';

const testRunService = {
  /**
   * Get all test runs with optional filters
   */
  getAll: async (params = {}) => {
    const response = await api.get('/test-runs', { params });
    return response.data;
  },

  /**
   * Get test runs for a specific test case
   */
  getByTestCase: async (testCaseId, skip = 0, limit = 20) => {
    const response = await api.get(`/test-runs/by-test-case/${testCaseId}`, {
      params: { skip, limit }
    });
    return response.data;
  },

  /**
   * Get summary statistics for test runs
   */
  getSummary: async (testCaseId = null) => {
    const params = testCaseId ? { test_case_id: testCaseId } : {};
    const response = await api.get('/test-runs/summary', { params });
    return response.data;
  },

  /**
   * Get recent test runs
   */
  getRecent: async (limit = 10) => {
    const response = await api.get('/test-runs/recent', { params: { limit } });
    return response.data;
  },

  /**
   * Get test runs by prompt version
   */
  getByPromptVersion: async (promptVersion, limit = 50) => {
    const response = await api.get(`/test-runs/by-prompt/${promptVersion}`, {
      params: { limit }
    });
    return response.data;
  },

  /**
   * Get a single test run by ID
   */
  getById: async (runId) => {
    const response = await api.get(`/test-runs/${runId}`);
    return response.data;
  },

  /**
   * Delete a test run
   */
  delete: async (runId) => {
    await api.delete(`/test-runs/${runId}`);
  },

  /**
   * Delete all test runs for a test case
   */
  deleteByTestCase: async (testCaseId) => {
    const response = await api.delete(`/test-runs/by-test-case/${testCaseId}`);
    return response.data;
  }
};

export default testRunService;
