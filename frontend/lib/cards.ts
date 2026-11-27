'use client';

import { createClient, getSessionUser } from '@/lib/supabase/client';
import type { MCQ } from '@/lib/types';

/**
 * The "Cards" deck = flashcards table.
 *  source 'wrong' → added automatically after a wrong answer (practice / test)
 *  source 'saved' → user tapped "Add to Cards"
 */
export type CardSource = 'saved' | 'wrong';

export interface CardRow {
  id: string;
  question_id: string;
  subject: string;
  topic: string | null;
  source: CardSource;
  easiness_factor: number | null;
  interval_days: number | null;
  repetitions: number | null;
  next_review_date: string | null;
  created_at: string;
}

/**
 * Add questions to the deck. Already-saved cards are left alone, except a
 * 'wrong' answer on a card makes it due again today.
 */
export async function addToCards(questions: MCQ[], source: CardSource): Promise<boolean> {
  if (!questions.length) return true;
  const supabase = createClient();
  const user = await getSessionUser(supabase);
  if (!user) return false;

  const rows = questions.map((q) => ({
    user_id: user.id,
    question_id: q.id,
    subject: q.subject,
    topic: q.topic,
    source,
  }));

  const { error } = await supabase
    .from('flashcards')
    .upsert(rows, { onConflict: 'user_id,question_id', ignoreDuplicates: source === 'saved' });

  if (!error && source === 'wrong') {
    // A fresh mistake → bring the card back today.
    await supabase
      .from('flashcards')
      .update({ next_review_date: todayIso(), repetitions: 0, interval_days: 0 })
      .eq('user_id', user.id)
      .in('question_id', questions.map((q) => q.id));
  }
  if (error) console.error('[Medigify] addToCards failed:', error.message);
  return !error;
}

export async function removeCard(cardId: string) {
  const { error } = await createClient().from('flashcards').delete().eq('id', cardId);
  return !error;
}

/** Local calendar date as YYYY-MM-DD (not UTC — avoids "yesterday" dates in Pakistan evenings). */
export function todayIso() {
  return toIso(new Date());
}

function toIso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Remove a question from the deck by question id (used by the bookmark toggle). */
export async function removeCardByQuestion(questionId: string) {
  const supabase = createClient();
  const user = await getSessionUser(supabase);
  if (!user) return false;
  const { error } = await supabase.from('flashcards').delete().eq('user_id', user.id).eq('question_id', questionId);
  return !error;
}

/** Which of these questions are already in the user's deck. */
export async function savedQuestionIds(questionIds: string[]): Promise<Set<string>> {
  if (!questionIds.length) return new Set();
  const supabase = createClient();
  const user = await getSessionUser(supabase);
  if (!user) return new Set();
  const { data } = await supabase.from('flashcards').select('question_id').eq('user_id', user.id).in('question_id', questionIds);
  return new Set((data ?? []).map((r) => r.question_id as string));
}
