import { redirect } from 'next/navigation';

/** Signing up and logging in are the same Google button now. */
export default function SignupPage() {
  redirect('/login');
}
