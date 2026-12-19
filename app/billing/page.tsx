import { redirect } from 'next/navigation';

// Old duplicate page — the maintained version lives at /contractor-billing
export default function Redirect() {
  redirect('/contractor-billing');
}
