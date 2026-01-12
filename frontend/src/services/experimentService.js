/**
 * Experiment API service for prompt comparison
 */
import api from './api';

export const experimentService = {
  /**
   * Run an experiment with a specific prompt version
   */
  async runExperiment(testCaseIds, promptVersion, options = {}) {
    const response = await api.post('/experiments/run', {
      test_case_ids: testCaseIds,
      prompt_version: promptVersion,
      experiment_id: options.experimentId || null,
      timeout: options.timeout || 60.0,
    });
    return response.data;
  },

  /**
   * Compare two prompt versions head-to-head
   */
  async compareExperiments(testCaseIds, promptVersionA, promptVersionB, options = {}) {
    const response = await api.post('/experiments/compare', {
      test_case_ids: testCaseIds,
      prompt_version_a: promptVersionA,
      prompt_version_b: promptVersionB,
      timeout: options.timeout || 60.0,
    });
    return response.data;
  },

  /**
   * Quick comparison using all test cases or filtered by tags
   */
  async quickCompare(promptVersionA, promptVersionB, options = {}) {
    const response = await api.post('/experiments/quick-compare', {
      prompt_version_a: promptVersionA,
      prompt_version_b: promptVersionB,
      tags: options.tags || null,
      timeout: options.timeout || 60.0,
    });
    return response.data;
  },
};
