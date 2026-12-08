import { Check } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { AssessmentView } from './components/AssessmentView';
import { Header } from './components/Header';
import { LandingTriage } from './components/LandingTriage';
import { QuestionFlow } from './components/QuestionFlow';
import { SafetyDisclaimer } from './components/SafetyDisclaimer';
import { assessIncident } from './engine/assess';
import { buildInitialAnswers } from './engine/scenarios';
import type { IncidentAnswers, ScenarioId } from './engine/types';

type AppStep = 'landing' | 'questions' | 'results';

function scrollTopAndFocus(mainEl: HTMLElement | null) {
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo(0, 0);
  }
  if (mainEl && typeof window !== 'undefined') {
    window.requestAnimationFrame(() => mainEl.focus());
  }
}

export function App() {
  const [step, setStep] = useState<AppStep>('landing');
  const [selectedScenario, setSelectedScenario] = useState<ScenarioId | null>(null);
  const [answers, setAnswers] = useState<IncidentAnswers | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  const handleSelectScenario = (scenarioId: ScenarioId) => {
    setSelectedScenario(scenarioId);
    setAnswers(buildInitialAnswers(scenarioId));
    setStep('questions');
    scrollTopAndFocus(mainRef.current);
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
    scrollTopAndFocus(mainRef.current);
  };

  const handleReset = () => {
    setStep('landing');
    setSelectedScenario(null);
    setAnswers(null);
    scrollTopAndFocus(mainRef.current);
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
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Header hasActiveSession={step !== 'landing'} onReset={handleReset} />

      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className="container main-content"
      >
        {step !== 'landing' && (
          <nav className="stepper-nav no-print" aria-label="Assessment progress">
            <ol className="stepper-list">
              <li className="stepper-item done">
                <span className="stepper-dot" aria-hidden="true">
                  <Check size={13} />
                </span>
                <span>1. Incident Selected</span>
              </li>
              <li className="stepper-sep" aria-hidden="true">
                /
              </li>
              <li
                className={`stepper-item ${step === 'questions' ? 'active' : 'done'}`}
                aria-current={step === 'questions' ? 'step' : undefined}
              >
                <span className="stepper-dot" aria-hidden="true">
                  {step === 'results' ? <Check size={13} /> : '2'}
                </span>
                <span>2. Context Questions</span>
              </li>
              <li className="stepper-sep" aria-hidden="true">
                /
              </li>
              <li
                className={`stepper-item ${step === 'results' ? 'active' : ''}`}
                aria-current={step === 'results' ? 'step' : undefined}
              >
                <span className="stepper-dot" aria-hidden="true">
                  3
                </span>
                <span>3. Response Plan</span>
              </li>
            </ol>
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
              scrollTopAndFocus(mainRef.current);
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
