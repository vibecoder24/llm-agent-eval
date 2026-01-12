/**
 * Project Context for managing selected project across the app
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import projectService from '../services/projectService';

const ProjectContext = createContext(null);

const STORAGE_KEY = 'selectedProjectId';

export function ProjectProvider({ children }) {
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load projects on mount
  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await projectService.getProjects();
      setProjects(data);

      // Restore selected project from localStorage
      const savedProjectId = localStorage.getItem(STORAGE_KEY);
      if (savedProjectId && data.length > 0) {
        const found = data.find(p => p._id === savedProjectId);
        if (found) {
          setSelectedProject(found);
        } else {
          // If saved project not found, select first one
          setSelectedProject(data[0]);
          localStorage.setItem(STORAGE_KEY, data[0]._id);
        }
      } else if (data.length > 0) {
        // If no saved project, select first one
        setSelectedProject(data[0]);
        localStorage.setItem(STORAGE_KEY, data[0]._id);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const selectProject = useCallback((project) => {
    setSelectedProject(project);
    if (project) {
      localStorage.setItem(STORAGE_KEY, project._id);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const createProject = async (projectData) => {
    try {
      const result = await projectService.createProject(projectData);
      await loadProjects();
      return result;
    } catch (err) {
      console.error('Failed to create project:', err);
      throw err;
    }
  };

  const updateProject = async (projectId, updates) => {
    try {
      const result = await projectService.updateProject(projectId, updates);
      await loadProjects();
      return result;
    } catch (err) {
      console.error('Failed to update project:', err);
      throw err;
    }
  };

  const deleteProject = async (projectId) => {
    try {
      const result = await projectService.deleteProject(projectId);
      // If deleting the selected project, clear selection
      if (selectedProject && selectedProject._id === projectId) {
        setSelectedProject(null);
        localStorage.removeItem(STORAGE_KEY);
      }
      await loadProjects();
      return result;
    } catch (err) {
      console.error('Failed to delete project:', err);
      throw err;
    }
  };

  const value = {
    projects,
    selectedProject,
    selectedProjectId: selectedProject?._id || null,
    loading,
    error,
    selectProject,
    createProject,
    updateProject,
    deleteProject,
    refreshProjects: loadProjects,
  };

  return (
    <ProjectContext.Provider value={value}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error('useProject must be used within a ProjectProvider');
  }
  return context;
}

export default ProjectContext;
