export type ErpRole =
  | 'SITE_ENGINEER'
  | 'PURCHASE_OFFICER'
  | 'PURCHASE_MANAGER'
  | 'VP_PROCUREMENT'
  | 'FINANCE_ACCOUNTS'
  | 'HR_ADMIN'
  | 'MANAGING_DIRECTOR'
  | 'IT_SUPPORT_ENGINEER'
  | 'IT_SYSTEM_ADMIN'
  | 'IT_SECURITY_RBAC_LEAD'
  | 'IT_HEAD';

export interface PoApprovalDecision {
  allowed: boolean;
  requiredApproverRole:
    | 'PURCHASE_OFFICER'
    | 'PURCHASE_MANAGER'
    | 'VP_PROCUREMENT'
    | 'MANAGING_DIRECTOR';
  reason: string;
}

export function getRequiredPoApprover(
  amount: number
): 'PURCHASE_OFFICER' | 'PURCHASE_MANAGER' | 'VP_PROCUREMENT' {
  const amt = Number.isFinite(amount) ? Math.max(amount, 0) : 0;
  if (amt <= 20000) return 'PURCHASE_OFFICER';
  if (amt <= 500000) return 'PURCHASE_MANAGER';
  return 'VP_PROCUREMENT';
}

export function evaluatePoApproval(
  role: ErpRole | null | undefined,
  poAmount: number
): PoApprovalDecision {
  const amt = Number.isFinite(poAmount) ? Math.max(poAmount, 0) : 0;
  const required = getRequiredPoApprover(amt);

  if (!role) {
    return {
      allowed: false,
      requiredApproverRole: required,
      reason: 'Active ERP role missing. Sign in or select a role first.',
    };
  }

  if (role === 'MANAGING_DIRECTOR') {
    return {
      allowed: true,
      requiredApproverRole: 'MANAGING_DIRECTOR',
      reason: 'Approved by Managing Director authority.',
    };
  }

  if (role === 'SITE_ENGINEER') {
    return {
      allowed: false,
      requiredApproverRole: required,
      reason:
        'SITE_ENGINEER has restricted access (MR, Site Execution & Finance Payment Check only) and cannot approve POs.',
    };
  }

  if (role === 'PURCHASE_OFFICER') {
    if (amt <= 20000) {
      return {
        allowed: true,
        requiredApproverRole: 'PURCHASE_OFFICER',
        reason: 'Within PURCHASE_OFFICER limit (up to ₹20,000).',
      };
    }
    return {
      allowed: false,
      requiredApproverRole: required,
      reason: `PO amount ₹${amt.toLocaleString('en-IN')} exceeds PURCHASE_OFFICER limit of ₹20,000. Requires ${required}.`,
    };
  }

  if (role === 'PURCHASE_MANAGER') {
    if (amt <= 500000) {
      return {
        allowed: true,
        requiredApproverRole: 'PURCHASE_MANAGER',
        reason: 'Within PURCHASE_MANAGER limit (₹20,000 – ₹5,00,000).',
      };
    }
    return {
      allowed: false,
      requiredApproverRole: 'VP_PROCUREMENT',
      reason: `PO amount ₹${amt.toLocaleString('en-IN')} exceeds PURCHASE_MANAGER limit of ₹5,00,000. Requires VP_PROCUREMENT.`,
    };
  }

  if (role === 'VP_PROCUREMENT') {
    return {
      allowed: true,
      requiredApproverRole: 'VP_PROCUREMENT',
      reason: 'Approved under VP_PROCUREMENT authority (above ₹5,00,000).',
    };
  }

  return {
    allowed: false,
    requiredApproverRole: required,
    reason: `Role ${role} is not authorized to approve Purchase Orders. Required: ${required}.`,
  };
}

export function canPerformFinanceAction(
  role: ErpRole | null | undefined,
  action: 'PAYMENT_CHECK' | 'POST_LEDGER' | 'RA_BILL_APPROVE'
): boolean {
  if (!role) return false;
  if (role === 'MANAGING_DIRECTOR' || role === 'FINANCE_ACCOUNTS') return true;
  if (action === 'PAYMENT_CHECK') {
    return (
      role === 'SITE_ENGINEER' ||
      role === 'VP_PROCUREMENT' ||
      role === 'HR_ADMIN'
    );
  }
  return false;
}

export function canCreateMaterialRequest(
  role: ErpRole | null | undefined
): boolean {
  if (!role) return false;
  return [
    'SITE_ENGINEER',
    'PURCHASE_OFFICER',
    'PURCHASE_MANAGER',
    'VP_PROCUREMENT',
    'MANAGING_DIRECTOR',
  ].includes(role);
}