/**
 * Prompts Page - Manage prompt versions
 */
import { useState, useEffect } from 'react';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Badge from '../components/common/Badge';
import Modal from '../components/common/Modal';
import { promptService } from '../services/promptService';
import { useProject } from '../contexts/ProjectContext';

const PROMPT_TYPES = [
  { value: 'orchestrator', label: 'Orchestrator - Main agent coordinator' },
  { value: 'extractor', label: 'Extractor - Extract fields from user input' },
  { value: 'question_generator', label: 'Question Generator - Ask clarifying questions' },
  { value: 'field_prioritizer', label: 'Field Prioritizer - Determine which fields to ask' },
  { value: 'validator', label: 'Validator - Validate extracted data' },
  { value: 'system', label: 'System - Overall system prompt' },
];

const MODEL_OPTIONS = [
  // OpenAI
  { value: 'gpt-5.0', label: 'GPT-5.0 (Latest)' },
  { value: 'gpt-4o-mini', label: 'GPT-4o Mini (Fast & Cheap)' },
  { value: 'gpt-4o', label: 'GPT-4o (Balanced)' },
  { value: 'gpt-4-turbo', label: 'GPT-4 Turbo' },
  // Anthropic
  { value: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5 (Latest)' },
  { value: 'claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet' },
  { value: 'claude-3-opus-20240229', label: 'Claude 3 Opus' },
  { value: 'claude-3-haiku-20240307', label: 'Claude 3 Haiku (Fast)' },
  // Google Gemini
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Latest)' },
  { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
  { value: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro' },
  { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash (Fast)' },
];

// Helper to normalize prompt ID (backend may return _id or id)
const getPromptId = (prompt) => prompt._id || prompt.id;

export default function Prompts() {
  const { selectedProjectId, selectedProject } = useProject();
  const [prompts, setPrompts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // CRUD state
  const [showFormModal, setShowFormModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState(null);
  const [viewingPrompt, setViewingPrompt] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    prompt_type: 'extraction',
    content: '',
    version: '',
    description: '',
    temperature: '0.7',
    max_tokens: '1000',
    model: 'claude-3-sonnet-20240229',
    active: false,
  });
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingPrompt, setDeletingPrompt] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [activating, setActivating] = useState(null);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [comparePrompts, setComparePrompts] = useState({ left: null, right: null });
  const [showTestModal, setShowTestModal] = useState(false);
  const [testingPrompt, setTestingPrompt] = useState(null);
  const [testInput, setTestInput] = useState('');
  const [testResult, setTestResult] = useState(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    loadPrompts();
  }, [selectedProjectId]);

  const loadPrompts = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await promptService.listPrompts({ project_id: selectedProjectId });
      setPrompts(data);
    } catch (err) {
      console.error('Failed to load prompts:', err);
      setError(err.message || 'Failed to load prompts');
    } finally {
      setLoading(false);
    }
  };

  // CRUD handlers
  const handleCreateNew = () => {
    setEditingPrompt(null);
    setFormData({
      name: '',
      prompt_type: 'extraction',
      content: '',
      version: '',
      description: '',
      temperature: '0.7',
      max_tokens: '1000',
      model: 'claude-3-sonnet-20240229',
      active: false,
    });
    setFormError(null);
    setShowFormModal(true);
  };

  const handleEdit = (prompt) => {
    setEditingPrompt(prompt);
    setFormData({
      name: prompt.name || '',
      prompt_type: prompt.prompt_type || 'extraction',
      content: prompt.content || '',
      version: prompt.version || '',
      description: prompt.description || '',
      temperature: String(prompt.parameters?.temperature ?? '0.7'),
      max_tokens: String(prompt.parameters?.max_tokens ?? '1000'),
      model: prompt.parameters?.model || 'claude-3-sonnet-20240229',
      active: prompt.active || false,
    });
    setFormError(null);
    setShowFormModal(true);
  };

  const handleView = (prompt) => {
    setViewingPrompt(prompt);
    setShowViewModal(true);
  };

  const handleFormChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setFormError(null);
  };

  const handleFormSubmit = async () => {
    // Validate required fields
    if (!formData.name.trim()) {
      setFormError('Name is required');
      return;
    }
    if (!formData.prompt_type) {
      setFormError('Prompt type is required');
      return;
    }
    if (!formData.content.trim()) {
      setFormError('Prompt content is required');
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      const payload = {
        name: formData.name.trim(),
        prompt_type: formData.prompt_type,
        content: formData.content,
        version: formData.version.trim() || undefined,
        description: formData.description.trim() || undefined,
        parameters: {
          temperature: parseFloat(formData.temperature) || 0.7,
          max_tokens: parseInt(formData.max_tokens) || 1000,
          model: formData.model || 'claude-3-sonnet-20240229',
        },
        active: formData.active,
      };

      if (editingPrompt) {
        // Update only allows content, description, parameters, active
        await promptService.updatePrompt(getPromptId(editingPrompt), {
          content: payload.content,
          description: payload.description,
          parameters: payload.parameters,
          active: payload.active,
        });
      } else {
        await promptService.createPrompt(payload);
      }

      setShowFormModal(false);
      await loadPrompts();
    } catch (err) {
      console.error('Failed to save prompt:', err);
      setFormError(err.response?.data?.detail || err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAsNewVersion = async () => {
    // Validate required fields
    if (!formData.name.trim()) {
      setFormError('Name is required');
      return;
    }
    if (!formData.prompt_type) {
      setFormError('Prompt type is required');
      return;
    }
    if (!formData.content.trim()) {
      setFormError('Prompt content is required');
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      const payload = {
        name: formData.name.trim(),
        prompt_type: formData.prompt_type,
        content: formData.content,
        // Version will be auto-generated by backend
        description: formData.description.trim() || `New version based on ${editingPrompt?.version || 'previous'}`,
        parameters: {
          temperature: parseFloat(formData.temperature) || 0.7,
          max_tokens: parseInt(formData.max_tokens) || 1000,
          model: formData.model || 'gpt-4o-mini',
        },
        active: formData.active,
        project_id: selectedProjectId,
      };

      // Always create a new prompt (new version)
      await promptService.createPrompt(payload);

      setShowFormModal(false);
      await loadPrompts();
    } catch (err) {
      console.error('Failed to create new version:', err);
      setFormError(err.response?.data?.detail || err.message || 'Failed to create new version');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (prompt) => {
    setDeletingPrompt(prompt);
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingPrompt) return;

    setDeleting(true);
    try {
      await promptService.deletePrompt(getPromptId(deletingPrompt));
      setShowDeleteModal(false);
      setDeletingPrompt(null);
      await loadPrompts();
    } catch (err) {
      console.error('Failed to delete prompt:', err);
      setError(err.message || 'Failed to delete prompt');
    } finally {
      setDeleting(false);
    }
  };

  const handleSetActive = async (prompt) => {
    const promptId = getPromptId(prompt);
    setActivating(promptId);
    try {
      await promptService.activatePrompt(promptId);
      await loadPrompts();
    } catch (err) {
      console.error('Failed to activate prompt:', err);
      setError(err.message || 'Failed to activate prompt');
    } finally {
      setActivating(null);
    }
  };

  const handleCompare = (prompt) => {
    if (!comparePrompts.left) {
      setComparePrompts({ left: prompt, right: null });
    } else if (!comparePrompts.right && getPromptId(comparePrompts.left) !== getPromptId(prompt)) {
      setComparePrompts({ ...comparePrompts, right: prompt });
      setShowCompareModal(true);
    }
  };

  const handleTestPrompt = (prompt) => {
    setTestingPrompt(prompt);
    setTestInput('');
    setTestResult(null);
    setShowTestModal(true);
  };

  const runPromptTest = async () => {
    if (!testInput.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      // This would call an API to test the prompt with the input
      // For now, show a placeholder
      setTestResult({
        response: `[Test result would appear here]\n\nPrompt: ${testingPrompt?.name}\nInput: ${testInput}\n\nThis feature requires backend integration with the permit agent.`,
        tokens: 0,
        latency: 0,
      });
    } catch (err) {
      setTestResult({ error: err.message });
    } finally {
      setTesting(false);
    }
  };

  // Group prompts by type for better organization
  const groupedPrompts = prompts.reduce((acc, prompt) => {
    const type = prompt.prompt_type || 'other';
    if (!acc[type]) acc[type] = [];
    acc[type].push(prompt);
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-400 mb-4">Error: {error}</p>
        <Button onClick={loadPrompts}>Retry</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-content-primary">Agent Prompts</h1>
          <p className="text-content-secondary mt-1">
            Manage system prompts for your agents. Version, compare, and test how prompt changes affect responses.
          </p>
        </div>
        <div className="flex space-x-3">
          {comparePrompts.left && !comparePrompts.right && (
            <Badge variant="info" className="flex items-center gap-2">
              Comparing: {comparePrompts.left.name}
              <button onClick={() => setComparePrompts({ left: null, right: null })} className="hover:text-white">
                ×
              </button>
            </Badge>
          )}
          <Button variant="primary" onClick={handleCreateNew}>
            Create Prompt
          </Button>
          <Button variant="secondary" onClick={loadPrompts}>
            Refresh
          </Button>
        </div>
      </div>

      {/* Info Card */}
      <Card className="!p-4 bg-blue-500/10 border-blue-500/30">
        <div className="flex items-start gap-3">
          <svg className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div className="text-sm text-content-secondary">
            <strong className="text-content-primary">How to use:</strong> Create different versions of your agent prompts,
            then run test cases to compare how changes affect extraction quality and responses.
            Click "Compare" on two prompts to see them side-by-side.
          </div>
        </div>
      </Card>

      {prompts.length === 0 ? (
        <Card>
          <div className="text-center py-12 text-content-tertiary">
            <p className="mb-2">No agent prompts found.</p>
            <p className="text-sm mb-4">Create prompts for your Orchestrator, Extractor, Question Generator, and other agents.</p>
            <Button variant="primary" onClick={handleCreateNew}>
              Create First Prompt
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedPrompts).map(([type, typePrompts]) => (
            <div key={type}>
              <h2 className="text-lg font-semibold text-content-primary mb-4 capitalize flex items-center gap-2">
                {PROMPT_TYPES.find(t => t.value === type)?.label || type}
                <Badge variant="default" size="sm">{typePrompts.length}</Badge>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {typePrompts.map((prompt) => {
                  const promptId = getPromptId(prompt);
                  return (
                    <Card key={promptId} className="!p-4">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between">
                          <h3 className="font-medium text-content-primary">{prompt.name}</h3>
                          <Badge variant={prompt.active ? 'success' : 'default'} size="sm">
                            v{prompt.version} {prompt.active ? '(Active)' : ''}
                          </Badge>
                        </div>
                        <p className="text-sm text-content-secondary line-clamp-2">
                          {prompt.description || 'No description'}
                        </p>
                        <div className="text-xs text-content-tertiary bg-tertiary rounded p-2 font-mono line-clamp-2 overflow-hidden">
                          {prompt.content?.substring(0, 100)}...
                        </div>
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-divide-subtle">
                          <Button size="sm" variant="secondary" onClick={() => handleView(prompt)}>
                            View
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => handleEdit(prompt)}>
                            Edit
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => handleCompare(prompt)}>
                            {comparePrompts.left && getPromptId(comparePrompts.left) === promptId ? 'Selected' : 'Compare'}
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => handleTestPrompt(prompt)}>
                            Test
                          </Button>
                          {!prompt.active && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleSetActive(prompt)}
                              disabled={activating === promptId}
                            >
                              {activating === promptId ? '...' : 'Activate'}
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleDeleteClick(prompt)}
                            className="!text-red-400 hover:!text-red-300"
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Prompt Modal */}
      <Modal
        isOpen={showFormModal}
        onClose={() => setShowFormModal(false)}
        title={editingPrompt ? 'Edit Prompt' : 'Create Prompt'}
        size="lg"
      >
        <div className="space-y-4 max-h-[70vh] overflow-y-auto">
          {formError && (
            <div className="bg-red-900/30 border border-red-500/50 rounded-lg p-3">
              <p className="text-red-400 text-sm">{formError}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-content-primary mb-1">
                Name <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleFormChange('name', e.target.value)}
                placeholder="e.g., permit_extraction"
                disabled={!!editingPrompt}
                className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-content-primary mb-1">
                Version
              </label>
              <input
                type="text"
                value={formData.version}
                onChange={(e) => handleFormChange('version', e.target.value)}
                placeholder="e.g., v1.0 (auto-generated if empty)"
                disabled={!!editingPrompt}
                className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary disabled:opacity-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-content-primary mb-1">
              Prompt Type <span className="text-red-400">*</span>
            </label>
            <select
              value={formData.prompt_type}
              onChange={(e) => handleFormChange('prompt_type', e.target.value)}
              disabled={!!editingPrompt}
              className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary disabled:opacity-50"
            >
              {PROMPT_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-content-primary mb-1">
              Description
            </label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => handleFormChange('description', e.target.value)}
              placeholder="What does this prompt do? What changed in this version?"
              className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-content-primary mb-1">
              Prompt Content <span className="text-red-400">*</span>
            </label>
            <textarea
              value={formData.content}
              onChange={(e) => handleFormChange('content', e.target.value)}
              placeholder="Enter your prompt text here..."
              rows={10}
              className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary font-mono text-sm"
            />
          </div>

          <div className="border-t border-divide-subtle pt-4">
            <h4 className="text-sm font-medium text-content-primary mb-3">Parameters</h4>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-content-secondary mb-1">Temperature</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="2"
                  value={formData.temperature}
                  onChange={(e) => handleFormChange('temperature', e.target.value)}
                  className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary text-sm focus:ring-2 focus:ring-accent-primary focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="block text-xs text-content-secondary mb-1">Max Tokens</label>
                <input
                  type="number"
                  min="1"
                  max="100000"
                  value={formData.max_tokens}
                  onChange={(e) => handleFormChange('max_tokens', e.target.value)}
                  className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary text-sm focus:ring-2 focus:ring-accent-primary focus:border-accent-primary"
                />
              </div>
              <div>
                <label className="block text-xs text-content-secondary mb-1">Model</label>
                <select
                  value={formData.model}
                  onChange={(e) => handleFormChange('model', e.target.value)}
                  className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary text-sm focus:ring-2 focus:ring-accent-primary focus:border-accent-primary"
                >
                  {MODEL_OPTIONS.map((model) => (
                    <option key={model.value} value={model.value}>
                      {model.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="active"
              checked={formData.active}
              onChange={(e) => handleFormChange('active', e.target.checked)}
              className="w-4 h-4 text-accent-primary rounded border-divide-subtle focus:ring-accent-primary"
            />
            <label htmlFor="active" className="text-sm text-content-primary">
              Set as active version
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-divide-subtle">
            <Button variant="secondary" onClick={() => setShowFormModal(false)}>
              Cancel
            </Button>
            {editingPrompt && (
              <Button
                variant="secondary"
                onClick={handleSaveAsNewVersion}
                disabled={saving}
                className="!border-blue-500 !text-blue-400 hover:!bg-blue-500/10"
              >
                {saving ? 'Saving...' : 'Save as New Version'}
              </Button>
            )}
            <Button variant="primary" onClick={handleFormSubmit} disabled={saving}>
              {saving ? 'Saving...' : editingPrompt ? 'Update Prompt' : 'Create Prompt'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* View Prompt Modal */}
      <Modal
        isOpen={showViewModal}
        onClose={() => setShowViewModal(false)}
        title={`${viewingPrompt?.name} - v${viewingPrompt?.version}`}
        size="lg"
      >
        {viewingPrompt && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <Badge variant={viewingPrompt.active ? 'success' : 'default'}>
                {viewingPrompt.active ? 'Active' : 'Inactive'}
              </Badge>
              <span className="text-sm text-content-secondary">
                Type: {viewingPrompt.prompt_type}
              </span>
            </div>

            {viewingPrompt.description && (
              <p className="text-content-secondary">{viewingPrompt.description}</p>
            )}

            <div>
              <h4 className="text-sm font-medium text-content-primary mb-2">Prompt Content</h4>
              <div className="bg-tertiary rounded-lg p-4 font-mono text-sm text-content-primary whitespace-pre-wrap max-h-96 overflow-y-auto">
                {viewingPrompt.content}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-medium text-content-primary mb-2">Parameters</h4>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div className="bg-tertiary rounded-lg p-3">
                  <div className="text-content-tertiary">Temperature</div>
                  <div className="text-content-primary font-medium">
                    {viewingPrompt.parameters?.temperature ?? 0.7}
                  </div>
                </div>
                <div className="bg-tertiary rounded-lg p-3">
                  <div className="text-content-tertiary">Max Tokens</div>
                  <div className="text-content-primary font-medium">
                    {viewingPrompt.parameters?.max_tokens ?? 1000}
                  </div>
                </div>
                <div className="bg-tertiary rounded-lg p-3">
                  <div className="text-content-tertiary">Model</div>
                  <div className="text-content-primary font-medium text-xs">
                    {viewingPrompt.parameters?.model ?? 'claude-3-sonnet'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-divide-subtle">
              <Button variant="secondary" onClick={() => handleEdit(viewingPrompt)}>
                Edit
              </Button>
              <Button variant="secondary" onClick={() => setShowViewModal(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete Prompt"
      >
        <div className="space-y-4">
          <p className="text-content-secondary">
            Are you sure you want to delete the prompt{' '}
            <span className="font-semibold text-content-primary">
              "{deletingPrompt?.name}" (v{deletingPrompt?.version})
            </span>
            ? This action cannot be undone.
          </p>

          <div className="flex justify-end gap-3 pt-4 border-t border-divide-subtle">
            <Button variant="secondary" onClick={() => setShowDeleteModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleDeleteConfirm}
              disabled={deleting}
              className="!bg-red-600 hover:!bg-red-700"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Compare Prompts Modal */}
      <Modal
        isOpen={showCompareModal}
        onClose={() => {
          setShowCompareModal(false);
          setComparePrompts({ left: null, right: null });
        }}
        title="Compare Prompts"
        size="xl"
      >
        {comparePrompts.left && comparePrompts.right && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {/* Left Prompt */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-content-primary">{comparePrompts.left.name}</h4>
                  <Badge variant={comparePrompts.left.active ? 'success' : 'default'} size="sm">
                    v{comparePrompts.left.version}
                  </Badge>
                </div>
                <p className="text-sm text-content-secondary">{comparePrompts.left.description || 'No description'}</p>
                <div className="bg-tertiary rounded-lg p-4 font-mono text-xs text-content-primary whitespace-pre-wrap max-h-96 overflow-y-auto">
                  {comparePrompts.left.content}
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="bg-tertiary rounded p-2">
                    <div className="text-content-tertiary">Temp</div>
                    <div className="text-content-primary">{comparePrompts.left.parameters?.temperature}</div>
                  </div>
                  <div className="bg-tertiary rounded p-2">
                    <div className="text-content-tertiary">Max Tokens</div>
                    <div className="text-content-primary">{comparePrompts.left.parameters?.max_tokens}</div>
                  </div>
                  <div className="bg-tertiary rounded p-2">
                    <div className="text-content-tertiary">Model</div>
                    <div className="text-content-primary text-xs truncate">{comparePrompts.left.parameters?.model}</div>
                  </div>
                </div>
              </div>

              {/* Right Prompt */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-content-primary">{comparePrompts.right.name}</h4>
                  <Badge variant={comparePrompts.right.active ? 'success' : 'default'} size="sm">
                    v{comparePrompts.right.version}
                  </Badge>
                </div>
                <p className="text-sm text-content-secondary">{comparePrompts.right.description || 'No description'}</p>
                <div className="bg-tertiary rounded-lg p-4 font-mono text-xs text-content-primary whitespace-pre-wrap max-h-96 overflow-y-auto">
                  {comparePrompts.right.content}
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="bg-tertiary rounded p-2">
                    <div className="text-content-tertiary">Temp</div>
                    <div className="text-content-primary">{comparePrompts.right.parameters?.temperature}</div>
                  </div>
                  <div className="bg-tertiary rounded p-2">
                    <div className="text-content-tertiary">Max Tokens</div>
                    <div className="text-content-primary">{comparePrompts.right.parameters?.max_tokens}</div>
                  </div>
                  <div className="bg-tertiary rounded p-2">
                    <div className="text-content-tertiary">Model</div>
                    <div className="text-content-primary text-xs truncate">{comparePrompts.right.parameters?.model}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-divide-subtle">
              <Button
                variant="secondary"
                onClick={() => {
                  setShowCompareModal(false);
                  setComparePrompts({ left: null, right: null });
                }}
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Test Prompt Modal */}
      <Modal
        isOpen={showTestModal}
        onClose={() => setShowTestModal(false)}
        title={`Test Prompt: ${testingPrompt?.name}`}
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-content-primary mb-1">
              Test Input
            </label>
            <textarea
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              placeholder="Enter a test message to see how this prompt handles it..."
              rows={4}
              className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary"
            />
          </div>

          <Button
            variant="primary"
            onClick={runPromptTest}
            disabled={testing || !testInput.trim()}
            className="w-full"
          >
            {testing ? 'Testing...' : 'Run Test'}
          </Button>

          {testResult && (
            <div className="space-y-3">
              <h4 className="text-sm font-medium text-content-primary">Result</h4>
              {testResult.error ? (
                <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 text-red-400 text-sm">
                  {testResult.error}
                </div>
              ) : (
                <div className="bg-tertiary rounded-lg p-4">
                  <pre className="text-sm text-content-primary whitespace-pre-wrap font-mono">
                    {testResult.response}
                  </pre>
                  {testResult.tokens > 0 && (
                    <div className="mt-3 pt-3 border-t border-divide-subtle flex gap-4 text-xs text-content-tertiary">
                      <span>Tokens: {testResult.tokens}</span>
                      <span>Latency: {testResult.latency}ms</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end pt-4 border-t border-divide-subtle">
            <Button variant="secondary" onClick={() => setShowTestModal(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
