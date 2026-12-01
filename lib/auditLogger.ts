import { supabase } from '@/utils/supabase';

export interface AuditLogPayload {
  action: string;
  module: string;
  recordId?: string | number;
  branchCode?: string;
  details?: Record<string, any>;
}

export async function logAuditEvent({
  action,
  module,
  recordId,
  branchCode = 'PAT-HQ',
  details = {},
}: AuditLogPayload): Promise<void> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const actorEmail =
      user?.email ||
      (typeof window !== 'undefined' ? localStorage.getItem('erp_user_email') : null) ||
      'system@universalengicon.com';

    const actorRole =
      (typeof document !== 'undefined'
        ? document.cookie
            .split('; ')
            .find((row) => row.startsWith('erp_role='))
            ?.split('=')[1]
        : null) || 'MD';

    await supabase.from('erp_audit_logs').insert([
      {
        action,
        module,
        record_id: recordId ? String(recordId) : null,
        actor_email: actorEmail,
        actor_role: decodeURIComponent(actorRole),
        branch_code: branchCode,
        details,
      },
    ]);
  } catch (err) {
    console.warn('Non-blocking audit log warning:', err);
  }
}