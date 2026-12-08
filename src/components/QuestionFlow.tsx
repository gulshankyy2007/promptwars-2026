import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { getScenarioById, getVisibleQuestions } from '../engine/scenarios';
import type { IncidentAnswers, ScenarioId } from '../engine/types';

interface QuestionFlowProps {
  scenarioId: ScenarioId;
  answers: IncidentAnswers;
  hasGeneratedResults: boolean;
  onChangeAnswer: <K extends keyof IncidentAnswers>(field: K, value: IncidentAnswers[K]) => void;
  onBack: () => void;
  onSubmit: () => void;
}

export function QuestionFlow({
  scenarioId,
  answers,
  hasGeneratedResults,
  onChangeAnswer,
  onBack,
  onSubmit,
}: QuestionFlowProps) {
  const scenario = getScenarioById(scenarioId);
  const visibleQuestions = getVisibleQuestions(scenarioId, answers);

  return (
    <div className="workspace-split">
      <aside className="sticky-rail" aria-label="Selected incident context">
        <div className="card">
          <span className="badge badge-neutral" style={{ marginBottom: 10 }}>
            Context Assessment
          </span>
          <h1 style={{ margin: '0 0 8px', fontSize: 'var(--text-h2)', lineHeight: 1.28 }}>
            {scenario.title}
          </h1>
          <p style={{ margin: '0 0 14px', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
            {scenario.description}
          </p>

          <div
            aria-live="polite"
            style={{
              padding: '11px 13px',
              borderRadius: '8px',
              background: 'var(--surface-inset)',
              border: '1px solid var(--border-subtle)',
              fontSize: 'var(--text-sm)',
              marginBottom: 14,
            }}
          >
            <strong>{visibleQuestions.length} adaptive questions</strong> currently apply. Changing
            an answer automatically shows or hides follow-up questions and adjusts action priority.
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              fontSize: 'var(--text-xs)',
              color: 'var(--success)',
              marginBottom: 16,
              fontWeight: 500,
            }}
          >
            <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <span>Answers stay in browser memory only. Never enter passwords, OTPs, or PINs.</span>
          </div>

          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={15} aria-hidden="true" />
            Browse Scenarios
          </button>
        </div>
      </aside>

      <section aria-label="Follow-up context questions">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <div className="question-stack">
            {visibleQuestions.map((question, idx) => {
              const currentVal = String(answers[question.id]);
              const headingId = `q-prompt-${question.id}`;

              return (
                <div
                  key={question.id}
                  className="question-card"
                  role="radiogroup"
                  aria-labelledby={headingId}
                >
                  <div className="question-head">
                    <span className="question-num-badge">
                      Question {String(idx + 1).padStart(2, '0')} of{' '}
                      {String(visibleQuestions.length).padStart(2, '0')}
                    </span>
                  </div>

                  <h2 id={headingId} className="question-prompt">
                    {question.prompt}
                  </h2>

                  <p className="question-why">
                    <strong>Why this matters:</strong> {question.whyWeAsk}
                  </p>

                  <div className="options-list">
                    {question.options.map((opt) => {
                      const isSelected = currentVal === opt.value;
                      return (
                        <label
                          key={opt.value}
                          className={`option-label ${isSelected ? 'selected' : ''}`}
                        >
                          <input
                            type="radio"
                            name={question.id}
                            value={opt.value}
                            checked={isSelected}
                            onChange={() =>
                              onChangeAnswer(
                                question.id,
                                opt.value as IncidentAnswers[typeof question.id]
                              )
                            }
                          />
                          <span>
                            <span className="option-text">{opt.label}</span>
                            {opt.helper && <span className="option-helper">{opt.helper}</span>}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flow-submit-bar">
            <button type="button" className="btn btn-secondary" onClick={onBack}>
              <ArrowLeft size={16} aria-hidden="true" />
              Back to Scenarios
            </button>
            <button type="submit" className="btn btn-primary">
              {hasGeneratedResults
                ? 'Update & Generate My Prioritized Response Plan'
                : 'Generate My Prioritized Response Plan'}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
