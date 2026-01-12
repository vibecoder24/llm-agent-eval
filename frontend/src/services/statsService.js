/**
 * Statistics API service
 */
import api from './api';

export const statsService = {
  /**
   * Get overall statistics
   */
  async getOverallStats() {
    const response = await api.get('/stats');
    return response.data;
  },
};
