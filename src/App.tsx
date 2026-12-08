import { Check } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { AssessmentView } from './components/AssessmentView';
import { Header, type AppStep } from './components/Header';
import { LandingTriage } from './components/LandingTriage';
import { QuestionFlow } from './components/QuestionFlow';
import { SafetyDisclaimer } from './components/SafetyDisclaimer';
import { DEFAULT_CASE_FACT_INPUT } from './engine/caseBuilder';
import { DEFAULT_VERIFICATION_STATE } from './engine/exposure';
import { orchestrateWorkspace } from './engine/orchestrator';
import { inspectSensitiveData } from './engine/privacy';
import { buildInitialAnswers } from './engine/scenarios';
import type {
  CaseFactInput,
  IncidentAnswers,
  ScenarioId,
  VerificationState,
} from './engine/types';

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
  const [hasGeneratedResults, setHasGeneratedResults] = useState(false);
  const [verification, setVerification] = useState<VerificationState>(DEFAULT_VERIFICATION_STATE);
  const [completedActionIds, setCompletedActionIds] = useState<Set<string>>(() => new Set());
  const [completedEvidenceIds, setCompletedEvidenceIds] = useState<Set<string>>(() => new Set());
  const [caseFacts, setCaseFacts] = useState<CaseFactInput>(DEFAULT_CASE_FACT_INPUT);
  const [sessionAnnouncement, setSessionAnnouncement] = useState('');
  const mainRef = useRef<HTMLElement | null>(null);

  const handleSelectScenario = (scenarioId: ScenarioId) => {
    setSelectedScenario(scenarioId);
    setAnswers(buildInitialAnswers(scenarioId));
    setHasGeneratedResults(false);
    setVerification(DEFAULT_VERIFICATION_STATE);
    setCompletedActionIds(new Set());
    setCompletedEvidenceIds(new Set());
    setCaseFacts(DEFAULT_CASE_FACT_INPUT);
    setSessionAnnouncement('');
    setStep('questions');
    scrollTopAndFocus(mainRef.current);
  };

  const handleNavigate = (target: AppStep) => {
    if (target === 'questions' && (!selectedScenario || !answers)) {
      return;
    }
    if (target === 'results') {
      if (!selectedScenario || !answers) return;
      setHasGeneratedResults(true);
    }
    setStep(target);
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

  const handleUpdateVerification = <K extends keyof VerificationState>(
    field: K,
    value: VerificationState[K]
  ) => {
    setVerification((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleToggleAction = (id: string) => {
    setCompletedActionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleEvidence = (id: string) => {
    setCompletedEvidenceIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleChangeFact = <K extends keyof CaseFactInput>(
    field: K,
    value: CaseFactInput[K]
  ) => {
    setCaseFacts((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleRedactAllFacts = () => {
    setCaseFacts((prev) => {
      const next: CaseFactInput = { ...prev };
      for (const key of Object.keys(prev) as Array<keyof CaseFactInput>) {
        const res = inspectSensitiveData(prev[key]);
        if (res.hasSensitiveData) {
          next[key] = res.redactedText;
        }
      }
      return next;
    });
  };

  const handleSubmitQuestions = () => {
    setHasGeneratedResults(true);
    setStep('results');
    scrollTopAndFocus(mainRef.current);
  };

  const handleReset = () => {
    setStep('landing');
    setSelectedScenario(null);
    setAnswers(null);
    setHasGeneratedResults(false);
    setVerification(DEFAULT_VERIFICATION_STATE);
    setCompletedActionIds(new Set());
    setCompletedEvidenceIds(new Set());
    setCaseFacts(DEFAULT_CASE_FACT_INPUT);
    setSessionAnnouncement('All incident session data cleared from browser memory.');
    scrollTopAndFocus(mainRef.current);
  };

  const workspace = useMemo(() => {
    if (step !== 'results' || !selectedScenario || !answers) return null;
    return orchestrateWorkspace(
      { scenarioId: selectedScenario, answers },
      verification,
      completedActionIds
    );
  }, [step, selectedScenario, answers, verification, completedActionIds]);

  const hasActiveSession = Boolean(selectedScenario && answers);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Header
        currentStep={step}
        hasActiveSession={hasActiveSession}
        hasGeneratedResults={hasGeneratedResults}
        onNavigate={handleNavigate}
        onReset={handleReset}
      />

      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className="container main-content"
      >
        <div className="sr-only" aria-live="polite">
          {sessionAnnouncement}
        </div>

        {step !== 'landing' && (
          <nav className="stepper-nav no-print" aria-label="Assessment progress">
            <ol className="stepper-list">
              <li className="stepper-item done">
                <button
                  type="button"
                  className="stepper-btn"
                  onClick={() => handleNavigate('landing')}
                  title="Browse incident categories without losing current session"
                >
                  <span className="stepper-dot" aria-hidden="true">
                    <Check size={13} />
                  </span>
                  <span>1. Incident Selected</span>
                </button>
              </li>
              <li className="stepper-sep" aria-hidden="true">
                /
              </li>
              <li
                className={`stepper-item ${step === 'questions' ? 'active' : 'done'}`}
                aria-current={step === 'questions' ? 'step' : undefined}
              >
                <button
                  type="button"
                  className="stepper-btn"
                  onClick={() => handleNavigate('questions')}
                >
                  <span className="stepper-dot" aria-hidden="true">
                    {step === 'results' ? <Check size={13} /> : '2'}
                  </span>
                  <span>2. Context Questions</span>
                </button>
              </li>
              <li className="stepper-sep" aria-hidden="true">
                /
              </li>
              <li
                className={`stepper-item ${step === 'results' ? 'active' : hasGeneratedResults ? 'done' : ''}`}
                aria-current={step === 'results' ? 'step' : undefined}
              >
                <button
                  type="button"
                  className="stepper-btn"
                  onClick={() => handleNavigate('results')}
                >
                  <span className="stepper-dot" aria-hidden="true">
                    3
                  </span>
                  <span>3. Exposure, Actions &amp; Report</span>
                </button>
              </li>
            </ol>
          </nav>
        )}

        {step === 'landing' && (
          <LandingTriage
            activeScenarioId={selectedScenario}
            hasGeneratedResults={hasGeneratedResults}
            onSelectScenario={handleSelectScenario}
            onResumeSession={(target) => handleNavigate(target)}
            onClearSession={handleReset}
          />
        )}

        {step === 'questions' && selectedScenario && answers && (
          <QuestionFlow
            scenarioId={selectedScenario}
            answers={answers}
            hasGeneratedResults={hasGeneratedResults}
            onChangeAnswer={handleChangeAnswer}
            onBack={() => handleNavigate('landing')}
            onSubmit={handleSubmitQuestions}
          />
        )}

        {step === 'results' && workspace && (
          <AssessmentView
            workspace={workspace}
            verification={verification}
            completedActionIds={completedActionIds}
            completedEvidenceIds={completedEvidenceIds}
            caseFacts={caseFacts}
            onUpdateVerification={handleUpdateVerification}
            onToggleAction={handleToggleAction}
            onToggleEvidence={handleToggleEvidence}
            onChangeFact={handleChangeFact}
            onRedactAllFacts={handleRedactAllFacts}
            onEditAnswers={() => handleNavigate('questions')}
            onBrowseScenarios={() => handleNavigate('landing')}
          />
        )}
      </main>

      <SafetyDisclaimer />
    </div>
  );
}

export default App;
