import { Answer, MCQ, SubjectBreakdown } from './types';

/**
 * Format milliseconds to human-readable time
 */
export function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (minutes === 0) {
    return `${seconds}s`;
  }
  return `${minutes}m ${seconds}s`;
}

/**
 * Calculate accuracy percentage
 */
export function calculateAccuracy(correct: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((correct / total) * 100);
}

/**
 * Get subject breakdown from answers
 */
export function getSubjectBreakdown(
  questions: MCQ[],
  answers: Map<string, Answer>
): SubjectBreakdown[] {
  const breakdown = new Map<string, { correct: number; total: number }>();

  questions.forEach((question) => {
    const answer = answers.get(question.id);
    if (!answer) return;

    const current = breakdown.get(question.subject) || { correct: 0, total: 0 };
    current.total += 1;
    if (answer.isCorrect) current.correct += 1;
    breakdown.set(question.subject, current);
  });

  return Array.from(breakdown.entries())
    .map(([subject, stats]) => ({
      subject,
      correct: stats.correct,
      total: stats.total,
      accuracy: calculateAccuracy(stats.correct, stats.total),
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
}

/**
 * Get the score color class based on percentage
 */
export function getScoreColor(percentage: number): string {
  if (percentage >= 80) return 'text-success';
  if (percentage >= 50) return 'text-warning';
  return 'text-error';
}

/**
 * Get option label (A, B, C, D, E) from key
 */
export function getOptionLabel(key: string): string {
  return key.toUpperCase();
}

/**
 * Get capitalized difficulty label
 */
export function getDifficultyLabel(difficulty: string): string {
  return difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
}
