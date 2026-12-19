import { redirect } from 'next/navigation';

// Old login system (enterprise_users table with stored passwords) is retired.
// Logins are now created and reset in IT Governance & Login Provisioning.
export default function Redirect() {
  redirect('/hr-provisioning');
}
