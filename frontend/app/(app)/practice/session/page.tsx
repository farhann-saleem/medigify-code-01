'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, ChevronRight, RotateCcw, Home, Bookmark, LayoutDashboard, Loader2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { MCQ, Answer } from '@/lib/types';
import {
  calculateAccuracy,
  formatTime,
  getSubjectBreakdown,
  getScoreColor,
  getOptionLabel,
} from '@/lib/utils';
import { usePracticeSession } from '@/hooks/usePracticeSession';
import { useUserPlan } from '@/hooks/useUserPlan';
import { createClient, getSessionUser } from '@/lib/supabase/client';
import PaywallBanner from '@/components/ui/PaywallBanner';
import { BottomBar, Explanation, OptionList, PrimaryButton, QuestionStem, SessionHeader } from '@/components/quiz/QuizParts';
import { pickPracticeQuestions } from '@/lib/questions';
import { loadPracticeSession, clearPracticeSession, type SavedPracticeSession } from '@/lib/practiceStorage';

function PracticeSessionStage({
  questions,
  isPro,
  paramsKey,
  restored,
}: {
  questions: MCQ[];
  isPro: boolean;
  paramsKey: string;
  restored: SavedPracticeSession | null;
}) {
  const router = useRouter();
  const [savedFlashcardIds, setSavedFlashcardIds] = useState<Set<string>>(
    () => new Set()
  );
  const [savingFlashcardId, setSavingFlashcardId] = useState<string | null>(null);
  const [flashcardError, setFlashcardError] = useState<string | null>(null);

  const {
    session,
    currentQuestion,
    currentAnswer,
    hasAnswered,
    isLastQuestion,
    selectAnswer,
    nextQuestion,
    totalCorrect,
    totalIncorrect,
    avgTimeMs,
  } = usePracticeSession(questions, { paramsKey, restored });

  const clearSavedSession = () => clearPracticeSession();

  useEffect(() => {
    setFlashcardError(null);
  }, [currentQuestion?.id]);

  // Post-block summary
  if (session.isComplete) {
    const accuracy = calculateAccuracy(totalCorrect, session.questions.length);
    const subjectBreakdown = getSubjectBreakdown(
      session.questions,
      session.answers
    );
    const totalTime = Array.from(session.answers.values()).reduce(
      (sum, a) => sum + a.timeSpentMs,
      0
    );

    const incorrectQuestions = session.questions.filter((q) => {
      const answer = session.answers.get(q.id);
      return answer && !answer.isCorrect;
    });

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 md:py-12">
        {/* Score Header */}
        <div className="text-center mb-8">
          <h1 className="font-heading text-3xl md:text-4xl font-bold text-text-primary mb-2">
            Practice Complete!
          </h1>
          <div className="mt-4">
            <span className={`text-5xl md:text-6xl font-heading font-bold ${getScoreColor(accuracy)}`}>
              {accuracy}%
            </span>
            <p className="text-text-secondary mt-2">
              {totalCorrect} of {session.questions.length} correct
            </p>
          </div>
        </div>

        {!isPro && (
          <div className="mb-8">
            <PaywallBanner questionsRemaining={0} />
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="bg-bg-surface border border-border rounded-lg p-4 text-center">
            <p className="text-2xl font-heading font-bold text-success">{totalCorrect}</p>
            <p className="text-xs text-text-secondary mt-1">Correct</p>
          </div>
          <div className="bg-bg-surface border border-border rounded-lg p-4 text-center">
            <p className="text-2xl font-heading font-bold text-error">{totalIncorrect}</p>
            <p className="text-xs text-text-secondary mt-1">Incorrect</p>
          </div>
          <div className="bg-bg-surface border border-border rounded-lg p-4 text-center">
            <p className="text-2xl font-heading font-bold text-text-primary">{formatTime(totalTime)}</p>
            <p className="text-xs text-text-secondary mt-1">Total Time</p>
          </div>
          <div className="bg-bg-surface border border-border rounded-lg p-4 text-center">
            <p className="text-2xl font-heading font-bold text-text-primary">{formatTime(avgTimeMs)}</p>
            <p className="text-xs text-text-secondary mt-1">Avg / Question</p>
          </div>
        </div>

        {/* Subject Breakdown */}
        {subjectBreakdown.length > 0 && (
          <div className="mb-8">
            <h2 className="font-heading text-lg font-semibold text-text-primary mb-3">
              Subject Breakdown
            </h2>
            <div className="space-y-3">
              {subjectBreakdown.map((item) => (
                <div
                  key={item.subject}
                  className="bg-bg-surface border border-border rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-text-primary text-sm">
                      {item.subject}
                    </span>
                    <span className={`font-heading font-bold ${getScoreColor(item.accuracy)}`}>
                      {item.accuracy}%
                    </span>
                  </div>
                  <div className="w-full bg-border rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all duration-300 ${
                        item.accuracy >= 80
                          ? 'bg-success'
                          : item.accuracy >= 50
                          ? 'bg-warning'
                          : 'bg-error'
                      }`}
                      style={{ width: `${item.accuracy}%` }}
                    />
                  </div>
                  <p className="text-xs text-text-secondary mt-1">
                    {item.correct} of {item.total} correct
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Review Mistakes */}
        {incorrectQuestions.length > 0 && (
          <div className="mb-8">
            <h2 className="font-heading text-lg font-semibold text-text-primary mb-3">
              Review Mistakes ({incorrectQuestions.length})
            </h2>
            <div className="space-y-3">
              {incorrectQuestions.map((q) => {
                const answer = session.answers.get(q.id) as Answer;
                return (
                  <div
                    key={q.id}
                    className="bg-bg-surface border border-error/20 rounded-lg p-4"
                  >
                    <p className="text-sm text-text-primary mb-3 leading-relaxed">
                      {q.statement}
                    </p>
                    <div className="space-y-1 text-sm">
                      <p className="text-error">
                        Your answer: {getOptionLabel(answer.selectedOption)}.{' '}
                        {q.options[answer.selectedOption as keyof typeof q.options]}
                      </p>
                      <p className="text-success">
                        Correct answer: {getOptionLabel(q.correct_option)}.{' '}
                        {q.options[q.correct_option as keyof typeof q.options]}
                      </p>
                    </div>
                    <div className="mt-3 border-l-2 border-accent bg-bg-primary rounded-r-lg p-3 space-y-1.5">
                      {q.explanation[q.correct_option as keyof typeof q.explanation] && (
                        <p className="text-xs leading-relaxed text-text-secondary">
                          <span className="font-medium text-success">{getOptionLabel(q.correct_option)}:</span>{' '}
                          {q.explanation[q.correct_option as keyof typeof q.explanation]}
                        </p>
                      )}
                      {answer.selectedOption !== q.correct_option && q.explanation[answer.selectedOption as keyof typeof q.explanation] && (
                        <p className="text-xs leading-relaxed text-text-secondary">
                          <span className="font-medium text-error">{getOptionLabel(answer.selectedOption)}:</span>{' '}
                          {q.explanation[answer.selectedOption as keyof typeof q.explanation]}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="grid gap-3 sm:grid-cols-3">
          <Link href="/dashboard">
            <Button variant="ghost" size="md" className="w-full justify-center">
              <LayoutDashboard className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
          <Link href="/practice">
            <Button variant="filled" size="md" className="w-full justify-center">
              <RotateCcw className="w-4 h-4 mr-2" />
              Practice Again
            </Button>
          </Link>
          <Link href="/">
            <Button variant="ghost" size="md" className="w-full justify-center">
              <Home className="w-4 h-4 mr-2" />
              Home
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // No questions found
  if (!currentQuestion) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h1 className="font-heading text-2xl font-bold text-text-primary mb-4">
          No Questions Found
        </h1>
        <p className="text-text-secondary mb-8">
          No questions match your selected subjects. Try selecting different
          subjects.
        </p>
        <Link href="/practice">
          <Button variant="filled">Go Back</Button>
        </Link>
      </div>
    );
  }

  const currentQuestionSaved = savedFlashcardIds.has(currentQuestion.id);

  const handleSaveFlashcard = async () => {
    setFlashcardError(null);

    const isMockMode =
      process.env.NEXT_PUBLIC_SUPABASE_URL === 'https://mock-project.supabase.co';

    if (isMockMode) {
      const mockId = localStorage.getItem('mock_user_id');
      if (!mockId) {
        router.push('/login');
        return;
      }

      setSavedFlashcardIds((prev) => new Set(prev).add(currentQuestion.id));
      return;
    }

    setSavingFlashcardId(currentQuestion.id);

    try {
      const supabase = createClient();
      const user = await getSessionUser(supabase);

      if (!user) {
        router.push('/login');
        return;
      }

      const { error } = await supabase.from('flashcards').insert({
        user_id: user.id,
        question_id: currentQuestion.id,
        subject: currentQuestion.subject,
        topic: currentQuestion.topic,
      });

      if (error && error.code !== '23505') {
        throw error;
      }

      setSavedFlashcardIds((prev) => new Set(prev).add(currentQuestion.id));
    } catch (error) {
      console.error('Failed to save flashcard:', error);
      setFlashcardError('Could not add this question to your Cards.');
    } finally {
      setSavingFlashcardId(null);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-4 pb-28 md:py-10">
      <SessionHeader
        index={session.currentIndex}
        total={session.questions.length}
        exitHref="/practice"
        onExit={clearSavedSession}
      />

      <QuestionStem question={currentQuestion} />
      <OptionList
        question={currentQuestion}
        selected={currentAnswer?.selectedOption}
        reveal={hasAnswered}
        onSelect={hasAnswered ? undefined : selectAnswer}
      />

      {hasAnswered && (
        <div className="mt-5 animate-slideDown space-y-3">
          <p className={`display text-3xl ${currentAnswer?.isCorrect ? 'text-success' : 'text-error'}`}>
            {currentAnswer?.isCorrect ? 'Correct.' : 'Not quite.'}
          </p>
          <Explanation question={currentQuestion} selected={currentAnswer?.selectedOption} />
          <div className="flex items-center justify-between gap-3">
            <button
              onClick={handleSaveFlashcard}
              disabled={currentQuestionSaved || savingFlashcardId === currentQuestion.id}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium ${
                currentQuestionSaved ? 'border-success text-success' : 'border-border text-text-primary hover:border-text-secondary'
              }`}
            >
              {savingFlashcardId === currentQuestion.id ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : currentQuestionSaved ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Bookmark className="w-4 h-4" />
              )}
              {currentQuestionSaved ? 'In your Cards' : 'Add to Cards'}
            </button>
            {flashcardError && <p className="text-xs text-error">{flashcardError}</p>}
          </div>
        </div>
      )}

      {hasAnswered && (
        <BottomBar>
          <PrimaryButton onClick={nextQuestion}>
            {isLastQuestion ? 'Finish' : 'Next question'}
            <ChevronRight className="h-5 w-5" />
          </PrimaryButton>
        </BottomBar>
      )}
    </div>
  );
}

function PracticeSessionContent() {
  const searchParams = useSearchParams();
  const { isPro, isLoading: planLoading } = useUserPlan();
  const paramsKey = searchParams.toString();

  // Built ONCE per visit, so a plan refresh mid-session doesn't reshuffle.
  const [setup, setSetup] = useState<{ questions: MCQ[]; restored: SavedPracticeSession | null } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (planLoading || setup) return;
    let alive = true;

    void (async () => {
      const restored = loadPracticeSession(paramsKey);
      if (restored) {
        if (alive) setSetup({ questions: restored.questions, restored });
        return;
      }
      const list = (param: string | null) => (!param || param === 'all' ? undefined : param.split(','));
      try {
        // Server picks questions: owned modules unlimited, others 5 per subject.
        const questions = await pickPracticeQuestions({
          subjects: list(searchParams.get('subjects')),
          topics: list(searchParams.get('topics'))?.map(decodeURIComponent),
          difficulties: list(searchParams.get('difficulty')),
          modules: list(searchParams.get('module')),
          count: parseInt(searchParams.get('count') || '10', 10),
        });
        if (alive) setSetup({ questions, restored: null });
      } catch {
        if (alive) setLoadError('Could not load questions. Check your connection and try again.');
      }
    })();

    return () => {
      alive = false;
    };
  }, [planLoading, setup, paramsKey, searchParams]);

  if (loadError) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-text-primary font-medium mb-6">{loadError}</p>
        <Link href="/practice">
          <Button variant="filled">Back to Practice</Button>
        </Link>
      </div>
    );
  }

  if (!setup) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="mt-4 text-text-secondary">Loading your session...</p>
      </div>
    );
  }

  return (
    <PracticeSessionStage
      questions={setup.questions}
      isPro={isPro}
      paramsKey={paramsKey}
      restored={setup.restored}
    />
  );
}

export default function PracticeSessionPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-2xl mx-auto px-4 py-16 text-center">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-text-secondary">Loading questions...</p>
        </div>
      }
    >
      <PracticeSessionContent />
    </Suspense>
  );
}
