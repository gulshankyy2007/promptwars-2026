import { ArrowLeft, ArrowRight } from 'lucide-react';
import { getScenarioById, getVisibleQuestions } from '../engine/scenarios';
import type { IncidentAnswers, ScenarioId } from '../engine/types';

interface QuestionFlowProps {
  scenarioId: ScenarioId;
  answers: IncidentAnswers;
  onChangeAnswer: <K extends keyof IncidentAnswers>(field: K, value: IncidentAnswers[K]) => void;
  onBack: () => void;
  onSubmit: () => void;
}

export function QuestionFlow({
  scenarioId,
  answers,
  onChangeAnswer,
  onBack,
  onSubmit,
}: QuestionFlowProps) {
  const scenario = getScenarioById(scenarioId);
  const visibleQuestions = getVisibleQuestions(scenarioId, answers);

  return (
    <div>
      <div className="flow-header">
        <div>
          <span className="badge badge-neutral" style={{ marginBottom: 6 }}>
            Step 2 of 2 • Contextual Assessment
          </span>
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>{scenario.title}</h1>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          Change Scenario
        </button>
      </div>

      <p className="section-subtitle">
        Answer {visibleQuestions.length} quick context questions below. Changing an answer
        automatically updates follow-up questions and changes the priority of your response plan.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <div className="question-stack">
          {visibleQuestions.map((question, idx) => {
            const currentVal = String(answers[question.id]);
            return (
              <fieldset key={question.id} className="question-card" style={{ margin: 0 }}>
                <div className="question-num">
                  Question {idx + 1} of {visibleQuestions.length}
                </div>
                <legend className="question-prompt">{question.prompt}</legend>
                <p className="question-why">Why this matters: {question.whyWeAsk}</p>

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
              </fieldset>
            );
          })}
        </div>

        <div className="flow-submit-bar">
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back
          </button>
          <button type="submit" className="btn btn-primary">
            Generate My Prioritized Response Plan
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}
