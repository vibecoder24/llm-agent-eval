/**
 * Test Cases Page - Manage and run test cases
 */
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Badge from '../components/common/Badge';
import Table from '../components/common/Table';
import Modal from '../components/common/Modal';
import { testCaseService } from '../services/testCaseService';
import testRunService from '../services/testRunService';
import { useProject } from '../contexts/ProjectContext';
import { format } from 'date-fns';

export default function TestCases() {
  const { selectedProjectId, selectedProject } = useProject();
  const [testCases, setTestCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Test runner state
  const [runningTests, setRunningTests] = useState(new Set());
  const [testResults, setTestResults] = useState({});
  const [showResultsModal, setShowResultsModal] = useState(false);
  const [selectedResult, setSelectedResult] = useState(null);
  const [runningAll, setRunningAll] = useState(false);
  const [batchResults, setBatchResults] = useState([]);

  // CRUD state
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingTestCase, setEditingTestCase] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    test_type: 'single_turn',
    input_message: '',
    messages: [''],
    // Persona fields
    persona_id: 'easy',
    user_goal: '',
    available_info: '{\n  "permit_type": "",\n  "address": ""\n}',
    max_turns: 10,
    custom_prompt: '',
    // Common
    expected_output: '{}',
    tags: '',
  });

  // Persona options
  const PERSONAS = [
    { id: 'easy', name: 'Easy Customer', description: 'Cooperative, answers directly' },
    { id: 'difficult', name: 'Difficult Customer', description: 'Vague, requires follow-ups' },
    { id: 'detailed', name: 'Detailed Customer', description: 'Provides lots of extra context' },
    { id: 'upfront', name: 'Upfront Customer', description: 'Dumps all info in first message' },
    { id: 'confused', name: 'Confused Customer', description: 'Partial/contradictory answers' },
  ];
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingTestCase, setDeletingTestCase] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Run history state
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyTestCase, setHistoryTestCase] = useState(null);
  const [runHistory, setRunHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    loadTestCases();
  }, [selectedProjectId]);

  const loadTestCases = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await testCaseService.listTestCases({ project_id: selectedProjectId });
      setTestCases(data);
    } catch (err) {
      console.error('Failed to load test cases:', err);
      setError(err.message || 'Failed to load test cases');
    } finally {
      setLoading(false);
    }
  };

  const handleRunTest = async (testCaseId) => {
    setRunningTests((prev) => new Set([...prev, testCaseId]));

    try {
      const result = await testCaseService.runTestCase(testCaseId);
      setTestResults((prev) => ({ ...prev, [testCaseId]: result }));

      // Refresh the test cases to get updated stats
      await loadTestCases();

      // Show the result
      setSelectedResult(result);
      setShowResultsModal(true);
    } catch (err) {
      console.error('Failed to run test:', err);
      setTestResults((prev) => ({
        ...prev,
        [testCaseId]: { error: err.message || 'Failed to run test' },
      }));
    } finally {
      setRunningTests((prev) => {
        const next = new Set(prev);
        next.delete(testCaseId);
        return next;
      });
    }
  };

  const handleRunAllTests = async () => {
    setRunningAll(true);
    setBatchResults([]);

    try {
      const results = await testCaseService.runAllTests();
      setBatchResults(results);

      // Refresh the test cases to get updated stats
      await loadTestCases();

      // Store results by test case ID
      const resultsMap = {};
      results.forEach((r) => {
        resultsMap[r.test_case_id] = r;
      });
      setTestResults((prev) => ({ ...prev, ...resultsMap }));
    } catch (err) {
      console.error('Failed to run all tests:', err);
      setError(err.message || 'Failed to run all tests');
    } finally {
      setRunningAll(false);
    }
  };

  // CRUD handlers
  const handleCreateNew = () => {
    setEditingTestCase(null);
    setFormData({
      name: '',
      description: '',
      test_type: 'single_turn',
      input_message: '',
      messages: [''],
      persona_id: 'easy',
      user_goal: '',
      available_info: '{\n  "permit_type": "",\n  "address": ""\n}',
      max_turns: 10,
      custom_prompt: '',
      expected_output: '{\n  "permit_type": "",\n  "address": ""\n}',
      tags: '',
    });
    setFormError(null);
    setShowFormModal(true);
  };

  const handleEdit = (testCase) => {
    setEditingTestCase(testCase);
    setFormData({
      name: testCase.name || '',
      description: testCase.description || '',
      test_type: testCase.test_type || 'single_turn',
      input_message: testCase.input_message || '',
      messages: testCase.messages?.length > 0 ? testCase.messages : [''],
      persona_id: testCase.persona_id || 'easy',
      user_goal: testCase.scenario?.user_goal || '',
      available_info: JSON.stringify(testCase.scenario?.available_info || {}, null, 2),
      max_turns: testCase.max_turns || 10,
      custom_prompt: testCase.scenario?.custom_prompt || '',
      expected_output: JSON.stringify(testCase.expected_output || {}, null, 2),
      tags: (testCase.tags || []).join(', '),
    });
    setFormError(null);
    setShowFormModal(true);
  };

  const handleFormChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setFormError(null);
  };

  // Helper functions for multi-turn messages
  const handleMessageChange = (index, value) => {
    const newMessages = [...formData.messages];
    newMessages[index] = value;
    setFormData((prev) => ({ ...prev, messages: newMessages }));
  };

  const addMessage = () => {
    setFormData((prev) => ({ ...prev, messages: [...prev.messages, ''] }));
  };

  const removeMessage = (index) => {
    if (formData.messages.length > 1) {
      const newMessages = formData.messages.filter((_, i) => i !== index);
      setFormData((prev) => ({ ...prev, messages: newMessages }));
    }
  };

  const handleFormSubmit = async () => {
    // Validate required fields
    if (!formData.name.trim()) {
      setFormError('Name is required');
      return;
    }

    // Validate based on test type
    if (formData.test_type === 'single_turn') {
      if (!formData.input_message.trim()) {
        setFormError('Input message is required for single-turn tests');
        return;
      }
    } else if (formData.test_type === 'multi_turn') {
      const nonEmptyMessages = formData.messages.filter((m) => m.trim());
      if (nonEmptyMessages.length === 0) {
        setFormError('At least one message is required for multi-turn tests');
        return;
      }
    } else if (formData.test_type === 'persona') {
      if (!formData.user_goal.trim()) {
        setFormError('User goal is required for persona tests');
        return;
      }
    }

    // Parse expected output JSON
    let expectedOutput;
    try {
      expectedOutput = JSON.parse(formData.expected_output);
    } catch (e) {
      setFormError('Expected output must be valid JSON');
      return;
    }

    // Parse available_info for persona tests
    let availableInfo;
    if (formData.test_type === 'persona') {
      try {
        availableInfo = JSON.parse(formData.available_info);
      } catch (e) {
        setFormError('Available info must be valid JSON');
        return;
      }
    }

    // Parse tags
    const tags = formData.tags
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    setSaving(true);
    setFormError(null);

    try {
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim() || null,
        test_type: formData.test_type,
        expected_output: expectedOutput,
        tags,
      };

      // Add the appropriate input field based on test type
      if (formData.test_type === 'single_turn') {
        payload.input_message = formData.input_message.trim();
      } else if (formData.test_type === 'multi_turn') {
        payload.messages = formData.messages.filter((m) => m.trim());
      } else if (formData.test_type === 'persona') {
        payload.persona_id = formData.persona_id;
        payload.scenario = {
          user_goal: formData.user_goal.trim(),
          available_info: availableInfo,
          custom_prompt: formData.custom_prompt.trim() || null,
        };
        payload.max_turns = formData.max_turns;
      }

      if (editingTestCase) {
        await testCaseService.updateTestCase(editingTestCase.id, payload);
      } else {
        await testCaseService.createTestCase(payload);
      }

      setShowFormModal(false);
      await loadTestCases();
    } catch (err) {
      console.error('Failed to save test case:', err);
      setFormError(err.response?.data?.detail || err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (testCase) => {
    setDeletingTestCase(testCase);
    setShowDeleteModal(true);
  };

  const handleViewHistory = async (testCase) => {
    setHistoryTestCase(testCase);
    setShowHistoryModal(true);
    setLoadingHistory(true);
    setRunHistory([]);

    try {
      const history = await testRunService.getByTestCase(testCase.id, 0, 20);
      setRunHistory(history);
    } catch (err) {
      console.error('Failed to load run history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTestCase) return;

    setDeleting(true);
    try {
      await testCaseService.deleteTestCase(deletingTestCase.id);
      setShowDeleteModal(false);
      setDeletingTestCase(null);
      await loadTestCases();
    } catch (err) {
      console.error('Failed to delete test case:', err);
      setError(err.message || 'Failed to delete test case');
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      header: 'Name',
      accessor: 'name',
      render: (row) => (
        <div>
          <div className="font-medium text-content-primary">{row.name}</div>
          <div className="text-sm text-content-secondary">{row.description}</div>
        </div>
      ),
    },
    {
      header: 'Type',
      accessor: 'test_type',
      render: (row) => {
        const typeConfig = {
          single_turn: { label: 'Single-Turn', variant: 'info' },
          multi_turn: { label: 'Multi-Turn', variant: 'warning' },
          persona: { label: 'Persona', variant: 'success' },
        };
        const config = typeConfig[row.test_type] || typeConfig.single_turn;
        return (
          <Badge variant={config.variant} size="sm">
            {config.label}
          </Badge>
        );
      },
    },
    {
      header: 'Tags',
      accessor: 'tags',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.tags?.slice(0, 3).map((tag, i) => (
            <Badge key={i} variant="info" size="sm">
              {tag}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      header: 'Last Run',
      accessor: 'last_run',
      render: (row) =>
        row.last_run ? format(new Date(row.last_run), 'MMM d, HH:mm') : 'Never',
    },
    {
      header: 'Pass Rate',
      accessor: 'pass_rate',
      render: (row) => {
        const rate = row.total_runs > 0 ? (row.passed_runs / row.total_runs) * 100 : 0;
        return (
          <div className="flex items-center gap-2">
            <Badge variant={rate >= 80 ? 'success' : rate >= 50 ? 'warning' : 'error'}>
              {rate.toFixed(0)}%
            </Badge>
            <span className="text-xs text-content-secondary">
              ({row.passed_runs}/{row.total_runs})
            </span>
          </div>
        );
      },
    },
    {
      header: 'Last Result',
      render: (row) => {
        const result = testResults[row.id];
        if (runningTests.has(row.id)) {
          return <LoadingSpinner size="sm" />;
        }
        if (result) {
          return result.passed ? (
            <Badge variant="success">Passed</Badge>
          ) : (
            <Badge variant="error">Failed</Badge>
          );
        }
        if (row.last_passed !== null) {
          return row.last_passed ? (
            <Badge variant="success">Passed</Badge>
          ) : (
            <Badge variant="error">Failed</Badge>
          );
        }
        return <span className="text-content-tertiary">-</span>;
      },
    },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex space-x-2">
          <Button
            size="sm"
            variant="primary"
            onClick={() => handleRunTest(row.id)}
            disabled={runningTests.has(row.id) || runningAll}
          >
            {runningTests.has(row.id) ? 'Running...' : 'Run'}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => handleViewHistory(row)}
            title="View run history"
          >
            History
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => handleEdit(row)}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => handleDeleteClick(row)}
            className="!text-red-400 hover:!text-red-300"
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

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
        <p className="text-red-600 mb-4">Error: {error}</p>
        <Button onClick={loadTestCases}>Retry</Button>
      </div>
    );
  }

  // Calculate summary stats
  const passedCount = batchResults.filter((r) => r.passed).length;
  const failedCount = batchResults.filter((r) => !r.passed).length;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-content-primary">Test Cases</h1>
          <p className="text-content-secondary mt-1">Create and manage test scenarios</p>
        </div>
        <div className="flex space-x-3">
          <Button variant="primary" onClick={handleCreateNew}>
            Create Test Case
          </Button>
          <Button
            variant="secondary"
            onClick={handleRunAllTests}
            disabled={runningAll || testCases.length === 0}
          >
            {runningAll ? 'Running All...' : 'Run All Tests'}
          </Button>
          <Button variant="secondary" onClick={loadTestCases}>
            Refresh
          </Button>
        </div>
      </div>

      {/* Batch Results Summary */}
      {batchResults.length > 0 && (
        <Card className="!p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div>
                <div className="text-sm text-content-secondary">Total</div>
                <div className="text-2xl font-bold text-content-primary">{batchResults.length}</div>
              </div>
              <div>
                <div className="text-sm text-content-secondary">Passed</div>
                <div className="text-2xl font-bold text-green-400">{passedCount}</div>
              </div>
              <div>
                <div className="text-sm text-content-secondary">Failed</div>
                <div className="text-2xl font-bold text-red-400">{failedCount}</div>
              </div>
              <div>
                <div className="text-sm text-content-secondary">Pass Rate</div>
                <div className="text-2xl font-bold text-blue-400">
                  {batchResults.length > 0
                    ? ((passedCount / batchResults.length) * 100).toFixed(0)
                    : 0}
                  %
                </div>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setBatchResults([])}>
              Clear Results
            </Button>
          </div>
        </Card>
      )}

      <Card>
        {testCases.length === 0 ? (
          <div className="text-center py-12 text-content-secondary">
            <p>No test cases found. Create your first test case to get started.</p>
            <Button variant="primary" className="mt-4" onClick={handleCreateNew}>
              Create Test Case
            </Button>
          </div>
        ) : (
          <Table columns={columns} data={testCases} />
        )}
      </Card>

      {/* Create/Edit Test Case Modal */}
      <Modal
        isOpen={showFormModal}
        onClose={() => setShowFormModal(false)}
        title={editingTestCase ? 'Edit Test Case' : 'Create Test Case'}
        size="lg"
      >
        <div className="space-y-4">
          {formError && (
            <div className="bg-red-900/30 border border-red-500/50 rounded-lg p-3">
              <p className="text-red-400 text-sm">{formError}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-content-primary mb-1">
              Name <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => handleFormChange('name', e.target.value)}
              placeholder="e.g., HVAC Basic Extraction"
              className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-content-primary mb-1">
              Description
            </label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => handleFormChange('description', e.target.value)}
              placeholder="What does this test verify?"
              className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-content-primary mb-1">
              Test Type <span className="text-red-400">*</span>
            </label>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="test_type"
                  value="single_turn"
                  checked={formData.test_type === 'single_turn'}
                  onChange={(e) => handleFormChange('test_type', e.target.value)}
                  className="text-accent-primary focus:ring-accent-primary"
                />
                <span className="text-content-primary">Single-Turn</span>
                <span className="text-xs text-content-tertiary">(Extraction accuracy)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="test_type"
                  value="multi_turn"
                  checked={formData.test_type === 'multi_turn'}
                  onChange={(e) => handleFormChange('test_type', e.target.value)}
                  className="text-accent-primary focus:ring-accent-primary"
                />
                <span className="text-content-primary">Multi-Turn</span>
                <span className="text-xs text-content-tertiary">(Context retention)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="test_type"
                  value="persona"
                  checked={formData.test_type === 'persona'}
                  onChange={(e) => handleFormChange('test_type', e.target.value)}
                  className="text-accent-primary focus:ring-accent-primary"
                />
                <span className="text-content-primary">Persona</span>
                <span className="text-xs text-content-tertiary">(LLM-simulated customer)</span>
              </label>
            </div>
          </div>

          {/* Single-Turn: Input Message */}
          {formData.test_type === 'single_turn' && (
            <div>
              <label className="block text-sm font-medium text-content-primary mb-1">
                Input Message <span className="text-red-400">*</span>
              </label>
              <textarea
                value={formData.input_message}
                onChange={(e) => handleFormChange('input_message', e.target.value)}
                placeholder="The user message to send to the agent..."
                rows={3}
                className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary font-mono text-sm"
              />
              <p className="text-xs text-content-tertiary mt-1">
                This is the message that will be sent to your agent during the test.
              </p>
            </div>
          )}

          {/* Multi-Turn: Messages Array */}
          {formData.test_type === 'multi_turn' && (
            <div>
              <label className="block text-sm font-medium text-content-primary mb-1">
                Conversation Messages <span className="text-red-400">*</span>
              </label>
              <div className="space-y-2">
                {formData.messages.map((message, index) => (
                  <div key={index} className="flex gap-2">
                    <div className="flex-shrink-0 w-8 h-10 flex items-center justify-center text-xs text-content-tertiary bg-tertiary rounded">
                      {index + 1}
                    </div>
                    <textarea
                      value={message}
                      onChange={(e) => handleMessageChange(index, e.target.value)}
                      placeholder={`Turn ${index + 1}: User message...`}
                      rows={2}
                      className="flex-1 bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary font-mono text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => removeMessage(index)}
                      disabled={formData.messages.length <= 1}
                      className="flex-shrink-0 w-8 h-10 flex items-center justify-center text-red-400 hover:text-red-300 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={addMessage}
                className="mt-2 flex items-center gap-1 text-sm text-accent-primary hover:text-accent-primary/80"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Turn
              </button>
              <p className="text-xs text-content-tertiary mt-2">
                Messages are sent in order. Each turn tests if the agent retains context from previous turns.
              </p>
            </div>
          )}

          {/* Persona: Customer Type and Scenario */}
          {formData.test_type === 'persona' && (
            <>
              <div>
                <label className="block text-sm font-medium text-content-primary mb-1">
                  Customer Persona <span className="text-red-400">*</span>
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {PERSONAS.map((persona) => (
                    <label
                      key={persona.id}
                      className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        formData.persona_id === persona.id
                          ? 'border-accent-primary bg-accent-primary/10'
                          : 'border-divide-subtle bg-tertiary hover:border-divide-primary'
                      }`}
                    >
                      <input
                        type="radio"
                        name="persona_id"
                        value={persona.id}
                        checked={formData.persona_id === persona.id}
                        onChange={(e) => handleFormChange('persona_id', e.target.value)}
                        className="text-accent-primary focus:ring-accent-primary"
                      />
                      <div>
                        <div className="font-medium text-content-primary">{persona.name}</div>
                        <div className="text-xs text-content-tertiary">{persona.description}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-content-primary mb-1">
                  User Goal <span className="text-red-400">*</span>
                </label>
                <textarea
                  value={formData.user_goal}
                  onChange={(e) => handleFormChange('user_goal', e.target.value)}
                  placeholder="What the simulated customer wants to accomplish, e.g., 'Get a permit for replacing my AC unit at 123 Main St'"
                  rows={2}
                  className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary"
                />
                <p className="text-xs text-content-tertiary mt-1">
                  This goal guides the simulated customer's behavior throughout the conversation.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-content-primary mb-1">
                  Available Info (JSON)
                </label>
                <textarea
                  value={formData.available_info}
                  onChange={(e) => handleFormChange('available_info', e.target.value)}
                  placeholder='{"permit_type": "HVAC", "address": "123 Main St"}'
                  rows={4}
                  className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary font-mono text-sm"
                />
                <p className="text-xs text-content-tertiary mt-1">
                  Information the simulated customer "knows" and can provide when asked.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-content-primary mb-1">
                  Max Turns
                </label>
                <input
                  type="number"
                  value={formData.max_turns}
                  onChange={(e) => handleFormChange('max_turns', parseInt(e.target.value) || 10)}
                  min={1}
                  max={50}
                  className="w-24 bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary"
                />
                <p className="text-xs text-content-tertiary mt-1">
                  Maximum conversation turns before the test ends (default: 10).
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-content-primary mb-1">
                  Custom Prompt (Optional)
                </label>
                <textarea
                  value={formData.custom_prompt}
                  onChange={(e) => handleFormChange('custom_prompt', e.target.value)}
                  placeholder={`You are simulating a customer interacting with a permit agent.

Your behavior:
- Describe how the customer should behave
- What information they provide
- How they respond to questions

Available information:
{available_info}

Your goal: {user_goal}

Respond naturally. Keep responses concise (1-2 sentences).`}
                  rows={10}
                  className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary font-mono text-sm"
                />
                <p className="text-xs text-content-tertiary mt-1">
                  Leave empty to use the default persona prompt. Use <code className="bg-tertiary px-1 rounded">{'{user_goal}'}</code> and <code className="bg-tertiary px-1 rounded">{'{available_info}'}</code> as placeholders.
                </p>
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-content-primary mb-1">
              Expected Output (JSON) <span className="text-red-400">*</span>
            </label>
            <textarea
              value={formData.expected_output}
              onChange={(e) => handleFormChange('expected_output', e.target.value)}
              placeholder='{"permit_type": "HVAC", "address": "123 Main St"}'
              rows={6}
              className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary font-mono text-sm"
            />
            <p className="text-xs text-content-tertiary mt-1">
              The expected fields that should be extracted. Test passes if all fields match.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-content-primary mb-1">
              Tags
            </label>
            <input
              type="text"
              value={formData.tags}
              onChange={(e) => handleFormChange('tags', e.target.value)}
              placeholder="hvac, basic, extraction (comma-separated)"
              className="w-full bg-tertiary border border-divide-subtle rounded-lg px-3 py-2 text-content-primary placeholder-content-tertiary focus:ring-2 focus:ring-accent-primary focus:border-accent-primary"
            />
            <p className="text-xs text-content-tertiary mt-1">
              Comma-separated tags for filtering and organization.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-divide-subtle">
            <Button variant="secondary" onClick={() => setShowFormModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleFormSubmit} disabled={saving}>
              {saving ? 'Saving...' : editingTestCase ? 'Update Test Case' : 'Create Test Case'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete Test Case"
      >
        <div className="space-y-4">
          <p className="text-content-secondary">
            Are you sure you want to delete the test case{' '}
            <span className="font-semibold text-content-primary">
              "{deletingTestCase?.name}"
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

      {/* Test Result Modal */}
      <Modal
        isOpen={showResultsModal}
        onClose={() => setShowResultsModal(false)}
        title="Test Result"
      >
        {selectedResult && (
          <div className="space-y-4">
            {/* Pass/Fail Status */}
            <div className="flex items-center gap-3">
              <div
                className={`w-12 h-12 rounded-full flex items-center justify-center ${
                  selectedResult.passed ? 'bg-green-900/30' : 'bg-red-900/30'
                }`}
              >
                {selectedResult.passed ? (
                  <svg className="w-6 h-6 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <svg className="w-6 h-6 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                )}
              </div>
              <div>
                <div className={`text-lg font-semibold ${selectedResult.passed ? 'text-green-400' : 'text-red-400'}`}>
                  {selectedResult.passed ? 'Test Passed' : 'Test Failed'}
                </div>
                <div className="text-sm text-content-secondary">
                  Execution time: {selectedResult.execution_time?.toFixed(2)}s
                </div>
              </div>
            </div>

            {/* Score */}
            <div className="bg-tertiary rounded-lg p-4">
              <div className="text-sm text-content-secondary mb-1">Field Match Score</div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 bg-primary rounded-full overflow-hidden">
                  <div
                    className={`h-full ${
                      selectedResult.field_match_score >= 0.8
                        ? 'bg-green-500'
                        : selectedResult.field_match_score >= 0.5
                        ? 'bg-yellow-500'
                        : 'bg-red-500'
                    }`}
                    style={{ width: `${selectedResult.field_match_score * 100}%` }}
                  />
                </div>
                <span className="text-sm font-medium text-content-primary">
                  {(selectedResult.field_match_score * 100).toFixed(0)}%
                </span>
              </div>
            </div>

            {/* Field Details */}
            <div className="space-y-3">
              {selectedResult.matched_fields?.length > 0 && (
                <div>
                  <div className="text-sm font-medium text-content-primary mb-1">Matched Fields</div>
                  <div className="flex flex-wrap gap-1">
                    {selectedResult.matched_fields.map((field) => (
                      <Badge key={field} variant="success" size="sm">
                        {field}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {selectedResult.mismatched_fields?.length > 0 && (
                <div>
                  <div className="text-sm font-medium text-content-primary mb-1">Mismatched Fields</div>
                  <div className="flex flex-wrap gap-1">
                    {selectedResult.mismatched_fields.map((field) => (
                      <Badge key={field} variant="error" size="sm">
                        {field}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {selectedResult.missing_fields?.length > 0 && (
                <div>
                  <div className="text-sm font-medium text-content-primary mb-1">Missing Fields</div>
                  <div className="flex flex-wrap gap-1">
                    {selectedResult.missing_fields.map((field) => (
                      <Badge key={field} variant="warning" size="sm">
                        {field}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {selectedResult.extra_fields?.length > 0 && (
                <div>
                  <div className="text-sm font-medium text-content-primary mb-1">Extra Fields</div>
                  <div className="flex flex-wrap gap-1">
                    {selectedResult.extra_fields.map((field) => (
                      <Badge key={field} variant="info" size="sm">
                        {field}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Error Message */}
            {selectedResult.error && (
              <div className="bg-red-900/30 border border-red-500/50 rounded-lg p-3">
                <div className="text-sm font-medium text-red-400">Error</div>
                <div className="text-sm text-red-300">{selectedResult.error}</div>
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-4 border-t border-divide-subtle">
              {selectedResult.trace_id && (
                <Link to={`/traces/${selectedResult.trace_id}`}>
                  <Button variant="primary">View Trace</Button>
                </Link>
              )}
              <Button variant="secondary" onClick={() => setShowResultsModal(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Run History Modal */}
      <Modal
        isOpen={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        title={`Run History: ${historyTestCase?.name || ''}`}
        size="lg"
      >
        <div className="space-y-4">
          {loadingHistory ? (
            <div className="flex justify-center py-8">
              <LoadingSpinner size="lg" />
            </div>
          ) : runHistory.length === 0 ? (
            <div className="text-center py-8 text-content-secondary">
              <p>No run history found for this test case.</p>
              <p className="text-sm mt-2">Run the test to generate history.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              {runHistory.map((run) => (
                <div
                  key={run.id}
                  className={`p-4 rounded-lg border ${
                    run.passed
                      ? 'bg-green-900/10 border-green-500/30'
                      : 'bg-red-900/10 border-red-500/30'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <Badge variant={run.passed ? 'success' : 'error'}>
                        {run.passed ? 'Passed' : 'Failed'}
                      </Badge>
                      <span className="text-sm text-content-secondary">
                        {format(new Date(run.created_at), 'MMM d, yyyy HH:mm:ss')}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <span className="text-content-secondary">
                        Score: <span className={run.field_match_score >= 0.8 ? 'text-green-400' : 'text-red-400'}>
                          {(run.field_match_score * 100).toFixed(0)}%
                        </span>
                      </span>
                      <span className="text-content-secondary">
                        Time: {run.execution_time?.toFixed(2)}s
                      </span>
                    </div>
                  </div>

                  {/* Field breakdown */}
                  <div className="flex flex-wrap gap-4 text-xs mt-2">
                    {run.matched_fields?.length > 0 && (
                      <div>
                        <span className="text-green-400">{run.matched_fields.length} matched</span>
                      </div>
                    )}
                    {run.mismatched_fields?.length > 0 && (
                      <div>
                        <span className="text-red-400">{run.mismatched_fields.length} mismatched</span>
                      </div>
                    )}
                    {run.missing_fields?.length > 0 && (
                      <div>
                        <span className="text-yellow-400">{run.missing_fields.length} missing</span>
                      </div>
                    )}
                    {run.extra_fields?.length > 0 && (
                      <div>
                        <span className="text-blue-400">{run.extra_fields.length} extra</span>
                      </div>
                    )}
                  </div>

                  {/* Error message */}
                  {run.error && (
                    <div className="mt-2 text-sm text-red-400 bg-red-900/20 rounded px-2 py-1">
                      {run.error}
                    </div>
                  )}

                  {/* Prompt version */}
                  {run.prompt_version && (
                    <div className="mt-2 text-xs text-content-tertiary">
                      Prompt: {run.prompt_version}
                    </div>
                  )}

                  {/* View trace link */}
                  {run.trace_id && (
                    <div className="mt-2">
                      <Link
                        to={`/traces/${run.trace_id}`}
                        className="text-xs text-accent-primary hover:underline"
                      >
                        View Trace
                      </Link>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end pt-4 border-t border-divide-subtle">
            <Button variant="secondary" onClick={() => setShowHistoryModal(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
