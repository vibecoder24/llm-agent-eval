/**
 * Evaluations Page - Track performance metrics
 */
import { useState, useEffect } from 'react';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { evaluationService } from '../services/evaluationService';

export default function Evaluations() {
  const [evaluations, setEvaluations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadEvaluations();
  }, []);

  const loadEvaluations = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await evaluationService.listEvaluations();
      setEvaluations(data);
    } catch (err) {
      console.error('Failed to load evaluations:', err);
      setError(err.message || 'Failed to load evaluations');
    } finally {
      setLoading(false);
    }
  };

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
        <p className="text-accent-red mb-4">Error: {error}</p>
        <Button onClick={loadEvaluations}>Retry</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-content-primary">Evaluations</h1>
          <p className="text-content-secondary mt-1">Track performance metrics and trends</p>
        </div>
        <div className="flex space-x-3">
          <Button variant="primary">Create Evaluation</Button>
          <Button variant="secondary" onClick={loadEvaluations}>Refresh</Button>
        </div>
      </div>

      {evaluations.length === 0 ? (
        <Card>
          <div className="text-center py-12 text-content-tertiary">
            <p>No evaluations found. Create your first evaluation to track metrics.</p>
            <Button variant="primary" className="mt-4">Create Evaluation</Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {evaluations.map((evaluation) => (
            <Card key={evaluation.id} title={evaluation.name}>
              <div className="space-y-3">
                <p className="text-sm text-content-primary">{evaluation.description}</p>
                <div className="flex space-x-2 mt-4">
                  <Button size="sm" variant="outline" className="flex-1">View</Button>
                  <Button size="sm" variant="primary" className="flex-1">Run</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
