/**
 * Main Layout with sidebar navigation (Arize Phoenix style)
 */
import { useState, useRef, useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useProject } from '../contexts/ProjectContext';

export default function MainLayout() {
  const location = useLocation();
  const { projects, selectedProject, selectProject, updateProject, createProject, loading: projectsLoading } = useProject();
  const [showSettings, setShowSettings] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [editingEndpoint, setEditingEndpoint] = useState(false);
  const [creatingProject, setCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [projectName, setProjectName] = useState('');
  const [agentEndpoint, setAgentEndpoint] = useState('');
  const settingsRef = useRef(null);

  // Sync local state with selected project
  useEffect(() => {
    if (selectedProject) {
      setProjectName(selectedProject.name || '');
      setAgentEndpoint(selectedProject.agent_endpoint || '');
    }
  }, [selectedProject]);

  // Close settings when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (settingsRef.current && !settingsRef.current.contains(event.target)) {
        setShowSettings(false);
        setEditingName(false);
        setEditingEndpoint(false);
        setCreatingProject(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSaveName = async () => {
    if (selectedProject && projectName.trim() && projectName !== selectedProject.name) {
      await updateProject(selectedProject._id, { name: projectName.trim() });
    }
    setEditingName(false);
  };

  const handleSaveEndpoint = async () => {
    if (selectedProject) {
      await updateProject(selectedProject._id, { agent_endpoint: agentEndpoint.trim() || null });
    }
    setEditingEndpoint(false);
  };

  const handleCreateProject = async () => {
    if (newProjectName.trim()) {
      try {
        await createProject({ name: newProjectName.trim(), description: '' });
        setNewProjectName('');
        setCreatingProject(false);
      } catch (err) {
        console.error('Failed to create project:', err);
      }
    }
  };

  const icons = {
    dashboard: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
      </svg>
    ),
    traces: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
    ),
    prompts: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
    testCases: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    ),
    evaluations: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
    experiments: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
      </svg>
    ),
    docs: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    ),
    settings: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  };

  const navigation = [
    { name: 'Dashboard', path: '/', icon: icons.dashboard },
    { name: 'Traces', path: '/traces', icon: icons.traces },
    { name: 'Prompts', path: '/prompts', icon: icons.prompts },
    { name: 'Test Cases', path: '/test-cases', icon: icons.testCases },
    { name: 'Evaluations', path: '/evaluations', icon: icons.evaluations },
    { name: 'Experiments', path: '/experiments', icon: icons.experiments },
    { name: 'Docs', path: '/docs', icon: icons.docs },
  ];

  const isActive = (path) => {
    if (path === '/') {
      return location.pathname === '/';
    }
    return location.pathname.startsWith(path);
  };

  return (
    <div className="flex flex-col md:flex-row h-screen bg-primary overflow-hidden">
      {/* Left Sidebar - Hidden on mobile, visible on md+ */}
      <aside className="hidden md:flex w-24 bg-secondary border-r border-divide-subtle flex-col items-center py-6 px-4">
        {/* Logo Icon */}
        <div className="mb-8">
          <div className="w-11 h-11 bg-gradient-to-br from-purple-500 to-purple-700 rounded-xl flex items-center justify-center text-white font-bold text-base shadow-lg shadow-purple-500/30">
            A
          </div>
        </div>

        {/* Navigation Icons */}
        <nav className="flex-1 flex flex-col items-center gap-5">
          {navigation.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`w-12 h-12 flex items-center justify-center rounded-xl transition-all relative group ${
                isActive(item.path)
                  ? 'bg-tertiary text-content-primary shadow-lg shadow-accent-primary/20 border-2 border-accent-primary'
                  : 'text-content-secondary hover:text-content-primary hover:bg-tertiary/50'
              }`}
              title={item.name}
            >
              {item.icon}
              {isActive(item.path) && (
                <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#a3e635] rounded-r-full"></div>
              )}
            </Link>
          ))}
        </nav>

        {/* Settings Widget at Bottom */}
        <div className="mt-auto pt-6 relative" ref={settingsRef}>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`w-12 h-12 flex items-center justify-center rounded-xl transition-all ${
              showSettings
                ? 'bg-tertiary text-content-primary'
                : 'text-content-secondary hover:text-content-primary hover:bg-tertiary/50'
            }`}
            title="Project Settings"
          >
            {icons.settings}
          </button>

          {/* Settings Panel */}
          {showSettings && (
            <div className="absolute left-full bottom-0 ml-2 w-72 bg-secondary border border-divide-subtle rounded-lg shadow-xl z-50">
              <div className="p-4 border-b border-divide-subtle">
                <h3 className="text-sm font-semibold text-content-primary flex items-center gap-2">
                  {icons.settings}
                  Project Settings
                </h3>
              </div>

              <div className="p-4 space-y-4">
                {/* Project Name */}
                <div>
                  <label className="block text-xs font-medium text-content-secondary mb-1">
                    Project Name
                  </label>
                  {editingName ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={projectName}
                        onChange={(e) => setProjectName(e.target.value)}
                        className="flex-1 px-2 py-1.5 bg-tertiary border border-divide-subtle rounded text-sm text-content-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                        autoFocus
                        onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                      />
                      <button
                        onClick={handleSaveName}
                        className="px-2 py-1 bg-accent-primary text-white rounded text-xs hover:bg-accent-primary/80"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setEditingName(true)}
                      className="w-full text-left px-2 py-1.5 bg-tertiary border border-divide-subtle rounded text-sm text-content-primary hover:border-accent-primary transition-colors flex items-center justify-between"
                    >
                      <span>{selectedProject?.name || 'No project'}</span>
                      <svg className="w-3 h-3 text-content-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                  )}
                </div>

                {/* Agent Endpoint URL */}
                <div>
                  <label className="block text-xs font-medium text-content-secondary mb-1">
                    Agent Endpoint URL
                  </label>
                  {editingEndpoint ? (
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={agentEndpoint}
                        onChange={(e) => setAgentEndpoint(e.target.value)}
                        placeholder="http://localhost:8080/api/test-run"
                        className="flex-1 px-2 py-1.5 bg-tertiary border border-divide-subtle rounded text-sm text-content-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                        autoFocus
                        onKeyDown={(e) => e.key === 'Enter' && handleSaveEndpoint()}
                      />
                      <button
                        onClick={handleSaveEndpoint}
                        className="px-2 py-1 bg-accent-primary text-white rounded text-xs hover:bg-accent-primary/80"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setEditingEndpoint(true)}
                      className="w-full text-left px-2 py-1.5 bg-tertiary border border-divide-subtle rounded text-sm text-content-primary hover:border-accent-primary transition-colors flex items-center justify-between"
                    >
                      <span className="truncate text-content-tertiary">
                        {selectedProject?.agent_endpoint || 'Not configured'}
                      </span>
                      <svg className="w-3 h-3 text-content-secondary flex-shrink-0 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                  )}
                </div>

                {/* Project Selector */}
                <div>
                  <label className="block text-xs font-medium text-content-secondary mb-1">
                    Current Project
                  </label>
                  <select
                    value={selectedProject?._id || ''}
                    onChange={(e) => {
                      const project = projects.find(p => p._id === e.target.value);
                      if (project) selectProject(project);
                    }}
                    className="w-full px-2 py-1.5 bg-tertiary border border-divide-subtle rounded text-sm text-content-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                  >
                    {projects.map((project) => (
                      <option key={project._id} value={project._id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Create New Project */}
                <div>
                  {creatingProject ? (
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-content-secondary">
                        New Project Name
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newProjectName}
                          onChange={(e) => setNewProjectName(e.target.value)}
                          placeholder="My New Project"
                          className="flex-1 px-2 py-1.5 bg-tertiary border border-divide-subtle rounded text-sm text-content-primary focus:outline-none focus:ring-1 focus:ring-accent-primary"
                          autoFocus
                          onKeyDown={(e) => e.key === 'Enter' && handleCreateProject()}
                        />
                        <button
                          onClick={handleCreateProject}
                          className="px-2 py-1 bg-accent-primary text-white rounded text-xs hover:bg-accent-primary/80"
                        >
                          Create
                        </button>
                        <button
                          onClick={() => { setCreatingProject(false); setNewProjectName(''); }}
                          className="px-2 py-1 bg-tertiary text-content-secondary rounded text-xs hover:bg-tertiary/80"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setCreatingProject(true)}
                      className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-tertiary border border-dashed border-divide-subtle rounded text-sm text-content-secondary hover:text-content-primary hover:border-accent-primary transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Create New Project
                    </button>
                  )}
                </div>
              </div>

              {/* Connection indicator */}
              <div className="px-4 py-3 border-t border-divide-subtle flex items-center gap-2">
                <div className="w-2 h-2 bg-[#a3e635] rounded-full shadow-lg shadow-[#a3e635]/50"></div>
                <span className="text-xs text-content-secondary">Connected</span>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 bg-secondary border-b border-divide-subtle">
        <div className="w-9 h-9 bg-gradient-to-br from-purple-500 to-purple-700 rounded-lg flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-purple-500/30">
          A
        </div>
        <div className="text-sm text-content-primary font-medium">
          {selectedProject?.name || 'Agent Eval'}
        </div>
        <div className="w-2 h-2 bg-[#a3e635] rounded-full shadow-lg shadow-[#a3e635]/50"></div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden pb-20 md:pb-0">
        <div className="p-4 md:p-8 md:pr-6">
          <Outlet />
        </div>
      </main>

      {/* Bottom Navigation - Mobile only */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-secondary border-t border-divide-subtle px-2 py-2 flex justify-around items-center z-50">
        {navigation.slice(0, 5).map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`flex flex-col items-center justify-center p-2 rounded-lg transition-all ${
              isActive(item.path)
                ? 'text-[#a3e635]'
                : 'text-content-secondary'
            }`}
          >
            {item.icon}
            <span className="text-[10px] mt-1">{item.name.split(' ')[0]}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
