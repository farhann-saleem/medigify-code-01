'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { MCQ, Answer, PracticeSessionState } from '@/lib/types';
import { createClient, getSessionUser } from '@/lib/supabase/client';
import { savePracticeSession, type SavedPracticeSession } from '@/lib/practiceStorage';
import { addToCards } from '@/lib/cards';
import { isOfflineError, offlineUserId, queueWrite } from '@/lib/offlineBank';

function createSessionState(questions: MCQ[], restored?: SavedPracticeSession | null): PracticeSessionState {
  const now = Date.now();
  return {
    questions,
    currentIndex: restored ? Math.min(restored.currentIndex, questions.length - 1) : 0,
    answers: new Map(restored?.answers ?? []),
    sessionStartTime: now,
    currentQuestionStartTime: now,
    isComplete: false,
  };
}

export function usePracticeSession(
  questions: MCQ[],
  options: { paramsKey: string; restored?: SavedPracticeSession | null },
) {
  const [session, setSession] = useState<PracticeSessionState>(() =>
    createSessionState(questions, options.restored)
  );

  // Persist progress on the device after every change.
  const { paramsKey } = options;
  useEffect(() => {
    savePracticeSession({
      paramsKey,
      questions: session.questions,
      currentIndex: session.currentIndex,
      answers: Array.from(session.answers.entries()),
      isComplete: session.isComplete,
    });
  }, [paramsKey, session.questions, session.currentIndex, session.answers, session.isComplete]);

  const questionStartTimeRef = useRef(session.currentQuestionStartTime);

  const currentQuestion = session.questions[session.currentIndex];
  const currentAnswer = currentQuestion
    ? session.answers.get(currentQuestion.id)
    : undefined;
  const hasAnswered = currentAnswer !== undefined;
  const isLastQuestion = session.currentIndex === session.questions.length - 1;

  const selectAnswer = useCallback(
    (optionKey: string) => {
      if (hasAnswered || !currentQuestion) return;

      const timeSpentMs = Date.now() - questionStartTimeRef.current;
      const isCorrect = optionKey === currentQuestion.correct_option;

      const answer: Answer = {
        selectedOption: optionKey,
        isCorrect,
        timeSpentMs,
      };

      setSession((prev) => {
        const newAnswers = new Map(prev.answers);
        newAnswers.set(currentQuestion.id, answer);
        return { ...prev, answers: newAnswers };
      });

      // Sync attempt to Supabase / Mock Layer
      const syncAttempt = async () => {
        const isMockMode = process.env.NEXT_PUBLIC_SUPABASE_URL === 'https://mock-project.supabase.co';
        if (isMockMode) {
          const userId = localStorage.getItem('mock_user_id');
          if (userId) {
             console.log(`[Mock DB]: Stored attempt for Q ${currentQuestion.id} (Correct: ${isCorrect})`);
          }
        } else {
          const row = {
            question_id: currentQuestion.id,
            selected_option: optionKey,
            is_correct: isCorrect,
            time_spent_seconds: Math.round(timeSpentMs / 1000),
            mode: 'practice',
          };
          // No connection: keep it on the phone and send it when back online.
          const queue = async () => {
            const userId = await offlineUserId();
            if (userId) await queueWrite('question_attempts', [{ ...row, user_id: userId }]);
          };
          try {
            if (typeof navigator !== 'undefined' && !navigator.onLine) {
              await queue();
              return;
            }
            const supabase = createClient();
            const user = await getSessionUser(supabase);
            if (user) {
              const { error } = await supabase.from('question_attempts').insert({ ...row, user_id: user.id });
              if (error && isOfflineError(error)) await queue();
              else if (error) console.error('[Medigify] Failed to save attempt:', error.message);
            } else {
              console.warn('[Medigify] No authenticated user — attempt not saved.');
            }
          } catch (err) {
            if (isOfflineError(err)) await queue().catch(() => {});
            else console.error('[Medigify] Unexpected error saving attempt:', err);
          }
        }
      };

      syncAttempt();
      // Wrong answers go straight into the Cards deck for later review (online only).
      if (!isCorrect && (typeof navigator === 'undefined' || navigator.onLine)) void addToCards([currentQuestion], 'wrong');
    },
    [currentQuestion, hasAnswered]
  );

  const nextQuestion = useCallback(() => {
    if (!hasAnswered) return;

    if (isLastQuestion) {
      setSession((prev) => ({ ...prev, isComplete: true }));
    } else {
      questionStartTimeRef.current = Date.now();
      setSession((prev) => ({
        ...prev,
        currentIndex: prev.currentIndex + 1,
        currentQuestionStartTime: Date.now(),
      }));
    }
  }, [hasAnswered, isLastQuestion]);

  const totalCorrect = Array.from(session.answers.values()).filter(
    (a) => a.isCorrect
  ).length;

  const totalIncorrect = session.answers.size - totalCorrect;

  const avgTimeMs =
    session.answers.size > 0
      ? Array.from(session.answers.values()).reduce(
          (sum, a) => sum + a.timeSpentMs,
          0
        ) / session.answers.size
      : 0;

  const longestTimeMs =
    session.answers.size > 0
      ? Math.max(
          ...Array.from(session.answers.values()).map((a) => a.timeSpentMs)
        )
      : 0;

  const longestQuestion = session.questions.find((q) => {
    const answer = session.answers.get(q.id);
    return answer && answer.timeSpentMs === longestTimeMs;
  });

  return {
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
    longestTimeMs,
    longestQuestion,
  };
}
