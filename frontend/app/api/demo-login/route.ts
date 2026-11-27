import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { DEMO_PERSONAS, isDemoLoginEnabled } from '@/lib/demo';
import { derivePlan } from '@/lib/plans';
import { MODULE_VALIDITY_DAYS } from '@/lib/pricing';

/** GET → which demo personas exist (empty when disabled, e.g. on production). */
export async function GET() {
  if (!isDemoLoginEnabled()) return NextResponse.json({ enabled: false, personas: [] });
  return NextResponse.json({
    enabled: true,
    personas: DEMO_PERSONAS.map(({ id, label, description }) => ({ id, label, description })),
  });
}

/**
 * POST { persona, reset? } → signs the browser in as that demo user.
 * Creates the user on first use and re-applies its modules every time.
 * reset=true also wipes its attempts + flashcards for a fresh run.
 */
export async function POST(request: Request) {
  if (!isDemoLoginEnabled()) {
    return NextResponse.json({ error: 'Not available' }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as { persona?: string; reset?: boolean };
  const persona = DEMO_PERSONAS.find((p) => p.id === body.persona);
  if (!persona) return NextResponse.json({ error: 'Unknown persona' }, { status: 400 });

  const admin = createAdminClient();

  // 1. Make sure the demo user exists (already confirmed, no password).
  //    "Already registered" is the normal case after the first run.
  await admin.auth.admin.createUser({
    email: persona.email,
    email_confirm: true,
    user_metadata: {
      first_name: persona.firstName,
      last_name: 'Tester',
      username: `demo_${persona.id}`,
      academic_year: '1',
      phone: '03000000000',
    },
  });

  // Then get a one-time login token for an existing user.
  const { data: link } = await admin.auth.admin.generateLink({ type: 'magiclink', email: persona.email });
  const userId = link?.user?.id;
  const tokenHash = link?.properties?.hashed_token;

  if (!userId || !tokenHash) {
    return NextResponse.json({ error: 'Could not sign in demo user' }, { status: 500 });
  }

  // Demo accounts count as set up (skip /welcome) unless "Start fresh" is ticked.
  // Must happen before the session is created so the new token carries it.
  await admin.auth.admin.updateUserById(userId, {
    user_metadata: {
      first_name: persona.firstName,
      last_name: 'Tester',
      username: `demo_${persona.id}`,
      academic_year: '1',
      phone: body.reset ? null : '03000000000',
      onboarded: !body.reset,
    },
  });

  // 2. Re-apply this persona's modules (fresh 365-day expiry).
  const expiry = new Date(Date.now() + MODULE_VALIDITY_DAYS * 86_400_000).toISOString();
  const { error: profileError } = await admin
    .from('profiles')
    .update({
      first_name: persona.firstName,
      last_name: 'Tester',
      purchased_modules: persona.modules,
      modules_expiry: Object.fromEntries(persona.modules.map((m) => [m, expiry])),
      plan: derivePlan(persona.modules),
      plan_updated_at: new Date().toISOString(),
      // "Start fresh" → no phone, so the welcome form shows; otherwise keep the test number.
      phone: body.reset ? null : '03000000000',
    })
    .eq('id', userId);
  if (profileError) console.error('[demo-login] profile update failed:', profileError.message);

  if (body.reset) {
    await admin.from('question_attempts').delete().eq('user_id', userId);
    await admin.from('flashcards').delete().eq('user_id', userId);
  }

  // 3. Exchange the one-time token for a session cookie on this browser.
  const supabase = await createClient();
  const { error: otpError } = await supabase.auth.verifyOtp({ type: 'magiclink', token_hash: tokenHash });
  if (otpError) {
    console.error('[demo-login] verifyOtp failed:', otpError.message);
    return NextResponse.json({ error: 'Could not start demo session' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
