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

export function App() {
  const [step, setStep] = useState<AppStep>('landing');
  const [selectedScenario, setSelectedScenario] = useState<ScenarioId | null>(null);
  const [answers, setAnswers] = useState<IncidentAnswers | null>(null);

  const handleSelectScenario = (scenarioId: ScenarioId) => {
    setSelectedScenario(scenarioId);
    setAnswers(buildInitialAnswers(scenarioId));
    setStep('questions');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReset = () => {
    setStep('landing');
    setSelectedScenario(null);
    setAnswers(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
              window.scrollTo({ top: 0, behavior: 'smooth' });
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
