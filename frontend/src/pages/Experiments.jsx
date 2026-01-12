/**
 * Experiments Page - Compare prompt versions
 */
import { useState, useEffect } from 'react';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Badge from '../components/common/Badge';
import { experimentService } from '../services/experimentService';
import { promptService } from '../services/promptService';
import { testCaseService } from '../services/testCaseService';

export default function Experiments() {
  const [prompts, setPrompts] = useState([]);
  const [testCases, setTestCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState(null);

  // Selection state
  const [promptA, setPromptA] = useState('');
  const [promptB, setPromptB] = useState('');
  const [selectedTestCases, setSelectedTestCases] = useState([]);
  const [selectAll, setSelectAll] = useState(true);

  // Results state
  const [comparison, setComparison] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [promptsData, testCasesData] = await Promise.all([
        promptService.listPrompts(),
        testCaseService.listTestCases(),
      ]);
      setPrompts(promptsData);
      setTestCases(testCasesData);

      // Set default prompt selections
      if (promptsData.length >= 2) {
        setPromptA(promptsData[0].version);
        setPromptB(promptsData[1].version);
      } else if (promptsData.length === 1) {
        setPromptA(promptsData[0].version);
      }

      // Select all test cases by default
      setSelectedTestCases(testCasesData.map((tc) => tc.id));
    } catch (err) {
      console.error('Failed to load data:', err);
      setError(err.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleCompare = async () => {
    if (!promptA || !promptB) {
      setError('Please select two prompt versions to compare');
      return;
    }
    if (promptA === promptB) {
      setError('Please select different prompt versions');
      return;
    }
    if (selectedTestCases.length === 0) {
      setError('Please select at least one test case');
      return;
    }

    setComparing(true);
    setError(null);
    setComparison(null);

    try {
      const result = await experimentService.compareExperiments(
        selectedTestCases,
        promptA,
        promptB
      );
      setComparison(result);
    } catch (err) {
      console.error('Failed to compare:', err);
      setError(err.message || 'Comparison failed');
    } finally {
      setComparing(false);
    }
  };

  const handleSelectAllToggle = () => {
    if (selectAll) {
      setSelectedTestCases([]);
    } else {
      setSelectedTestCases(testCases.map((tc) => tc.id));
    }
    setSelectAll(!selectAll);
  };

  const handleTestCaseToggle = (id) => {
    setSelectedTestCases((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Experiments</h1>
        <p className="text-gray-600 mt-1">Compare prompt versions side-by-side</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {/* Configuration Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Prompt Selection */}
        <Card title="Select Prompts">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Version A (Baseline)
              </label>
              <select
                value={promptA}
                onChange={(e) => setPromptA(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Select prompt version...</option>
                {prompts.map((p) => (
                  <option key={p.id} value={p.version}>
                    {p.version} - {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Version B (Challenger)
              </label>
              <select
                value={promptB}
                onChange={(e) => setPromptB(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Select prompt version...</option>
                {prompts.map((p) => (
                  <option key={p.id} value={p.version}>
                    {p.version} - {p.name}
                  </option>
                ))}
              </select>
            </div>

            {prompts.length === 0 && (
              <p className="text-sm text-gray-500">
                No prompts found. Create prompts first.
              </p>
            )}
          </div>
        </Card>

        {/* Test Case Selection */}
        <Card title="Select Test Cases" className="lg:col-span-2">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">
                {selectedTestCases.length} of {testCases.length} selected
              </span>
              <Button size="sm" variant="secondary" onClick={handleSelectAllToggle}>
                {selectAll ? 'Deselect All' : 'Select All'}
              </Button>
            </div>

            <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg">
              {testCases.length === 0 ? (
                <p className="p-4 text-sm text-gray-500">No test cases found.</p>
              ) : (
                testCases.map((tc) => (
                  <label
                    key={tc.id}
                    className="flex items-center p-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                  >
                    <input
                      type="checkbox"
                      checked={selectedTestCases.includes(tc.id)}
                      onChange={() => handleTestCaseToggle(tc.id)}
                      className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                    />
                    <span className="ml-3 text-sm text-gray-700">{tc.name}</span>
                    {tc.tags?.length > 0 && (
                      <div className="ml-auto flex gap-1">
                        {tc.tags.slice(0, 2).map((tag) => (
                          <Badge key={tag} variant="info" size="sm">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </label>
                ))
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Run Comparison Button */}
      <div className="flex justify-center">
        <Button
          variant="primary"
          size="lg"
          onClick={handleCompare}
          disabled={comparing || !promptA || !promptB || selectedTestCases.length === 0}
        >
          {comparing ? (
            <span className="flex items-center gap-2">
              <LoadingSpinner size="sm" />
              Running Comparison...
            </span>
          ) : (
            'Run Comparison'
          )}
        </Button>
      </div>

      {/* Results */}
      {comparison && (
        <div className="space-y-6">
          {/* Winner Banner */}
          <Card
            className={`!p-6 ${
              comparison.comparison.winner === promptB
                ? 'bg-green-50 border-green-200'
                : comparison.comparison.winner === promptA
                ? 'bg-blue-50 border-blue-200'
                : 'bg-gray-50'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  {comparison.comparison.winner === 'tie'
                    ? 'Result: Tie'
                    : `Winner: ${comparison.comparison.winner}`}
                </h3>
                <p className="text-sm text-gray-600 mt-1">
                  {comparison.comparison.recommendation}
                </p>
              </div>
              <div
                className={`text-4xl font-bold ${
                  comparison.comparison.winner === promptB
                    ? 'text-green-600'
                    : comparison.comparison.winner === promptA
                    ? 'text-blue-600'
                    : 'text-gray-400'
                }`}
              >
                {comparison.comparison.winner === 'tie' ? '=' : comparison.comparison.winner === promptB ? 'B' : 'A'}
              </div>
            </div>
          </Card>

          {/* Summary Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Version A Summary */}
            <Card title={`Version A: ${comparison.experiment_a.prompt_version}`}>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-2xl font-bold text-blue-600">
                    {(comparison.experiment_a.summary.pass_rate * 100).toFixed(0)}%
                  </div>
                  <div className="text-sm text-gray-500">Pass Rate</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-gray-900">
                    {comparison.experiment_a.summary.passed}/{comparison.experiment_a.summary.total_tests}
                  </div>
                  <div className="text-sm text-gray-500">Tests Passed</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-purple-600">
                    {(comparison.experiment_a.summary.avg_score * 100).toFixed(0)}%
                  </div>
                  <div className="text-sm text-gray-500">Avg Score</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-orange-600">
                    {comparison.experiment_a.summary.avg_execution_time.toFixed(2)}s
                  </div>
                  <div className="text-sm text-gray-500">Avg Time</div>
                </div>
              </div>
            </Card>

            {/* Version B Summary */}
            <Card title={`Version B: ${comparison.experiment_b.prompt_version}`}>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-2xl font-bold text-green-600">
                    {(comparison.experiment_b.summary.pass_rate * 100).toFixed(0)}%
                  </div>
                  <div className="text-sm text-gray-500">Pass Rate</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-gray-900">
                    {comparison.experiment_b.summary.passed}/{comparison.experiment_b.summary.total_tests}
                  </div>
                  <div className="text-sm text-gray-500">Tests Passed</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-purple-600">
                    {(comparison.experiment_b.summary.avg_score * 100).toFixed(0)}%
                  </div>
                  <div className="text-sm text-gray-500">Avg Score</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-orange-600">
                    {comparison.experiment_b.summary.avg_execution_time.toFixed(2)}s
                  </div>
                  <div className="text-sm text-gray-500">Avg Time</div>
                </div>
              </div>
            </Card>
          </div>

          {/* Difference Stats */}
          <Card title="Comparison Details">
            <div className="grid grid-cols-3 gap-6">
              <div className="text-center">
                <div
                  className={`text-2xl font-bold ${
                    comparison.comparison.summary_diff.pass_rate_diff_pct > 0
                      ? 'text-green-600'
                      : comparison.comparison.summary_diff.pass_rate_diff_pct < 0
                      ? 'text-red-600'
                      : 'text-gray-500'
                  }`}
                >
                  {comparison.comparison.summary_diff.pass_rate_diff_pct > 0 ? '+' : ''}
                  {comparison.comparison.summary_diff.pass_rate_diff_pct.toFixed(1)}%
                </div>
                <div className="text-sm text-gray-500">Pass Rate Change</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {comparison.comparison.test_level.improvements}
                </div>
                <div className="text-sm text-gray-500">Improvements</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {comparison.comparison.test_level.regressions}
                </div>
                <div className="text-sm text-gray-500">Regressions</div>
              </div>
            </div>
          </Card>

          {/* Test-Level Details */}
          <Card title="Test-by-Test Comparison">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-2 px-3">Test Case</th>
                    <th className="text-center py-2 px-3">Version A</th>
                    <th className="text-center py-2 px-3">Version B</th>
                    <th className="text-center py-2 px-3">Change</th>
                    <th className="text-center py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.comparison.test_level.details.map((detail) => {
                    const testCase = testCases.find((tc) => tc.id === detail.test_case_id);
                    return (
                      <tr key={detail.test_case_id} className="border-b border-gray-100">
                        <td className="py-2 px-3">
                          {testCase?.name || detail.test_case_id}
                        </td>
                        <td className="text-center py-2 px-3">
                          <Badge
                            variant={detail.version_a.passed ? 'success' : 'error'}
                            size="sm"
                          >
                            {(detail.version_a.score * 100).toFixed(0)}%
                          </Badge>
                        </td>
                        <td className="text-center py-2 px-3">
                          <Badge
                            variant={detail.version_b.passed ? 'success' : 'error'}
                            size="sm"
                          >
                            {(detail.version_b.score * 100).toFixed(0)}%
                          </Badge>
                        </td>
                        <td className="text-center py-2 px-3">
                          <span
                            className={`font-medium ${
                              detail.score_diff > 0
                                ? 'text-green-600'
                                : detail.score_diff < 0
                                ? 'text-red-600'
                                : 'text-gray-400'
                            }`}
                          >
                            {detail.score_diff > 0 ? '+' : ''}
                            {(detail.score_diff * 100).toFixed(0)}%
                          </span>
                        </td>
                        <td className="text-center py-2 px-3">
                          {detail.improved && (
                            <Badge variant="success" size="sm">
                              Improved
                            </Badge>
                          )}
                          {detail.regressed && (
                            <Badge variant="error" size="sm">
                              Regressed
                            </Badge>
                          )}
                          {!detail.improved && !detail.regressed && (
                            <Badge variant="default" size="sm">
                              No Change
                            </Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
