import { redirect } from 'next/navigation';

// Old duplicate page — the maintained version lives at /client-billing
export default function Redirect() {
  redirect('/client-billing');
}
