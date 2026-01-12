/**
 * Project service for API operations
 */
import api from './api';

const projectService = {
  /**
   * Get all projects
   */
  async getProjects(activeOnly = false) {
    const params = {};
    if (activeOnly) params.active_only = true;
    const response = await api.get('/projects', { params });
    return response.data;
  },

  /**
   * Get a specific project by ID
   */
  async getProject(projectId) {
    const response = await api.get(`/projects/${projectId}`);
    return response.data;
  },

  /**
   * Create a new project
   */
  async createProject(project) {
    const response = await api.post('/projects', project);
    return response.data;
  },

  /**
   * Update a project
   */
  async updateProject(projectId, updates) {
    const response = await api.put(`/projects/${projectId}`, updates);
    return response.data;
  },

  /**
   * Delete a project
   */
  async deleteProject(projectId) {
    const response = await api.delete(`/projects/${projectId}`);
    return response.data;
  },

  /**
   * Get project statistics
   */
  async getProjectStats(projectId) {
    const response = await api.get(`/projects/${projectId}/stats`);
    return response.data;
  },
};

export default projectService;
