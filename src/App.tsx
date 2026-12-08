import { useMemo, useState } from 'react';
import { AssessmentView } from './components/AssessmentView';
import { Header } from './components/Header';
import { LandingTriage } from './components/LandingTriage';
import { QuestionFlow } from './components/QuestionFlow';
import { SafetyDisclaimer } from './components/SafetyDisclaimer';
import { assessIncident } from './engine/assess';
import { buildInitialAnswers } from './engine/scenarios';
import type { IncidentAnswers, ScenarioId } from './engine/types';

type AppStep = 'landing' | 'questions' | 'results';

function scrollTopImmediate() {
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo(0, 0);
  }
}

export function App() {
  const [step, setStep] = useState<AppStep>('landing');
  const [selectedScenario, setSelectedScenario] = useState<ScenarioId | null>(null);
  const [answers, setAnswers] = useState<IncidentAnswers | null>(null);

  const handleSelectScenario = (scenarioId: ScenarioId) => {
    setSelectedScenario(scenarioId);
    setAnswers(buildInitialAnswers(scenarioId));
    setStep('questions');
    scrollTopImmediate();
  };

  const handleChangeAnswer = <K extends keyof IncidentAnswers>(
    field: K,
    value: IncidentAnswers[K]
  ) => {
    setAnswers((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [field]: value,
      };
    });
  };

  const handleSubmitQuestions = () => {
    setStep('results');
    scrollTopImmediate();
  };

  const handleReset = () => {
    setStep('landing');
    setSelectedScenario(null);
    setAnswers(null);
    scrollTopImmediate();
  };

  const assessmentResult = useMemo(() => {
    if (step !== 'results' || !selectedScenario || !answers) return null;
    return assessIncident({
      scenarioId: selectedScenario,
      answers,
    });
  }, [step, selectedScenario, answers]);

  return (
    <div>
      <Header hasActiveSession={step !== 'landing'} onReset={handleReset} />

      <main className="container main-content">
        {step !== 'landing' && (
          <nav className="stepper-bar no-print" aria-label="Assessment progress">
            <span className="stepper-item done">
              <span className="stepper-dot">1</span>
              <span>Incident Selected</span>
            </span>
            <span className="stepper-sep" aria-hidden="true">
              /
            </span>
            <span
              className={`stepper-item ${step === 'questions' ? 'active' : 'done'}`}
            >
              <span className="stepper-dot">2</span>
              <span>Context Questions</span>
            </span>
            <span className="stepper-sep" aria-hidden="true">
              /
            </span>
            <span className={`stepper-item ${step === 'results' ? 'active' : ''}`}>
              <span className="stepper-dot">3</span>
              <span>Response Plan</span>
            </span>
          </nav>
        )}

        {step === 'landing' && <LandingTriage onSelectScenario={handleSelectScenario} />}

        {step === 'questions' && selectedScenario && answers && (
          <QuestionFlow
            scenarioId={selectedScenario}
            answers={answers}
            onChangeAnswer={handleChangeAnswer}
            onBack={handleReset}
            onSubmit={handleSubmitQuestions}
          />
        )}

        {step === 'results' && assessmentResult && (
          <AssessmentView
            result={assessmentResult}
            onEditAnswers={() => {
              setStep('questions');
              scrollTopImmediate();
            }}
            onStartOver={handleReset}
          />
        )}

        <SafetyDisclaimer />
      </main>
    </div>
  );
}

export default App;
