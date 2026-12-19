import { redirect } from 'next/navigation';

// Old duplicate page — the maintained version lives at /md-approvals
export default function Redirect() {
  redirect('/md-approvals');
}
