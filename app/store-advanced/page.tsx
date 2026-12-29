export interface LedgerEntry {
  voucher_no: string;
  entry_date: string;
  project_name: string;
  account_head: string;
  debit_amount: number;
  credit_amount: number;
  division?: string;
}

export interface PnLSummary {
  totalRevenue: number;
  directWipCost: number;
  grossProfit: number;
  hoOverheads: number;
  netProfit: number;
}

export interface AgingRow {
  party: string;
  type: 'DEBTOR' | 'CREDITOR';
  netBalance: number;
  lastEntryDate: string;
  ageDays: number;
  bucket: '0-30 Days' | '31-60 Days' | '61-90 Days' | '90+ Days';
}

function computePnL(rows: LedgerEntry[]): PnLSummary {
  let totalRevenue = 0;
  let directWipCost = 0;
  let hoOverheads = 0;

  for (const r of rows) {
    const h = (r.account_head || '').toLowerCase();
    const dr = Number(r.debit_amount || 0);
    const cr = Number(r.credit_amount || 0);

    if (h.includes('revenue') || h.includes('income')) {
      totalRevenue += cr - dr;
    } else if (h.includes('wip') || h.includes('sub-contractor direct') || h.includes('site daily')) {
      directWipCost += dr - cr;
    } else if (h.includes('ho overhead') || h.includes('head office') || h.includes('onerous contract loss')) {
      hoOverheads += dr - cr;
    }
  }

  const grossProfit = Number((totalRevenue - directWipCost).toFixed(2));
  const netProfit = Number((grossProfit - hoOverheads).toFixed(2));
  return {
    totalRevenue: Number(totalRevenue.toFixed(2)),
    directWipCost: Number(directWipCost.toFixed(2)),
    grossProfit,
    hoOverheads: Number(hoOverheads.toFixed(2)),
    netProfit,
  };
}

function computeAging(rows: LedgerEntry[]): AgingRow[] {
  const map = new Map<string, { type: 'DEBTOR' | 'CREDITOR'; net: number; lastDate: string }>();
  const today = Date.now();

  for (const r of rows) {
    const head = r.account_head || '';
    const lower = head.toLowerCase();
    let type: 'DEBTOR' | 'CREDITOR' | null = null;
    if (lower.startsWith('sundry debtors')) type = 'DEBTOR';
    else if (lower.startsWith('sundry creditors') || lower.includes('retention money payable')) type = 'CREDITOR';
    if (!type) continue;

    const existing = map.get(head) || { type, net: 0, lastDate: r.entry_date };
    existing.net += type === 'DEBTOR'
      ? Number(r.debit_amount || 0) - Number(r.credit_amount || 0)
      : Number(r.credit_amount || 0) - Number(r.debit_amount || 0);
    if (r.entry_date > existing.lastDate) existing.lastDate = r.entry_date;
    map.set(head, existing);
  }

  return Array.from(map.entries())
    .filter(([, v]) => Math.abs(v.net) > 0.01)
    .map(([party, v]) => {
      const days = Math.max(0, Math.floor((today - new Date(v.lastDate).getTime()) / (1000 * 60 * 60 * 24)));
      const bucket: AgingRow['bucket'] =
        days <= 30 ? '0-30 Days' : days <= 60 ? '31-60 Days' : days <= 90 ? '61-90 Days' : '90+ Days';
      return {
        party,
        type: v.type,
        netBalance: Number(v.net.toFixed(2)),
        lastEntryDate: v.lastDate,
        ageDays: days,
        bucket,
      };
    });
}export default function StoreAdvancedPage() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">Store Advanced</h1>
      <p className="text-sm text-gray-500 mt-2">
        P&amp;L and Aging analytics module.
      </p>
    </div>
  );
}