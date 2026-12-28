"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Landmark,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
  ShieldCheck,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface BankAccount {
  id: string;
  account_name: string;
  bank_name: string;
  branch_name: string | null;
  account_number: string;
  ifsc_code: string | null;
  account_type: string;
  division: string | null;
  opening_balance: number;
  current_balance: number;
  status: string;
  remarks: string | null;
  created_at?: string;
}

interface BankTransaction {
  id: string;
  account_id: string;
  txn_date: string;
  txn_type: "CREDIT" | "DEBIT";
  payment_mode: string;
  reference_no: string | null;
  party_name: string;
  category: string | null;
  amount: number;
  reconciled: boolean;
  reconciled_date: string | null;
  remarks: string | null;
  created_at?: string;
}

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  CURRENT: "Current Account",
  RERA_70_ESCROW: "RERA 70% Escrow",
  RERA_30_OPS: "RERA 30% Operational",
  CC_OD: "CC / Overdraft",
  FD: "Fixed Deposit (FD)",
};

export default function BankTreasuryPage() {
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"accounts" | "transactions">("accounts");
  const [selectedAccountId, setSelectedAccountId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showTxnModal, setShowTxnModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [accountForm, setAccountForm] = useState({
    account_name: "",
    bank_name: "",
    branch_name: "",
    account_number: "",
    ifsc_code: "",
    account_type: "CURRENT",
    division: "Corporate",
    opening_balance: "0",
    remarks: "",
  });

  const [txnForm, setTxnForm] = useState({
    account_id: "",
    txn_date: new Date().toISOString().split("T")[0],
    txn_type: "DEBIT" as "CREDIT" | "DEBIT",
    payment_mode: "RTGS",
    reference_no: "",
    party_name: "",
    category: "Vendor Payment",
    amount: "",
    remarks: "",
  });

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [accRes, txnRes] = await Promise.all([
        supabase
          .from("company_bank_accounts")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("bank_transactions")
          .select("*")
          .order("txn_date", { ascending: false })
          .order("created_at", { ascending: false }),
      ]);

      if (accRes.error) {
        setErrorMsg(accRes.error.message);
      } else {
        setAccounts((accRes.data as BankAccount[]) || []);
      }

      if (txnRes.error) {
        setErrorMsg(txnRes.error.message);
      } else {
        setTransactions((txnRes.data as BankTransaction[]) || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const accountMap = useMemo(() => {
    const map = new Map<string, BankAccount>();
    accounts.forEach((a) => map.set(a.id, a));
    return map;
  }, [accounts]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (selectedAccountId !== "ALL" && t.account_id !== selectedAccountId) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const acc = accountMap.get(t.account_id);
      return (
        t.party_name?.toLowerCase().includes(q) ||
        t.reference_no?.toLowerCase().includes(q) ||
        t.payment_mode?.toLowerCase().includes(q) ||
        t.category?.toLowerCase().includes(q) ||
        acc?.bank_name?.toLowerCase().includes(q) ||
        acc?.account_name?.toLowerCase().includes(q)
      );
    });
  }, [transactions, selectedAccountId, searchQuery, accountMap]);

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!accountForm.account_name.trim() || !accountForm.bank_name.trim() || !accountForm.account_number.trim()) {
      setErrorMsg("Account Name, Bank Name aur Account Number zaroori hai.");
      return;
    }

    const openBal = Number(accountForm.opening_balance) || 0;
    setSubmitting(true);

    const { error } = await supabase.from("company_bank_accounts").insert([
      {
        account_name: accountForm.account_name.trim(),
        bank_name: accountForm.bank_name.trim(),
        branch_name: accountForm.branch_name.trim() || null,
        account_number: accountForm.account_number.trim(),
        ifsc_code: accountForm.ifsc_code.trim().toUpperCase() || null,
        account_type: accountForm.account_type,
        division: accountForm.division,
        opening_balance: openBal,
        current_balance: openBal,
        status: "ACTIVE",
        remarks: accountForm.remarks.trim() || null,
      },
    ]);

    setSubmitting(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setShowAccountModal(false);
    setAccountForm({
      account_name: "",
      bank_name: "",
      branch_name: "",
      account_number: "",
      ifsc_code: "",
      account_type: "CURRENT",
      division: "Corporate",
      opening_balance: "0",
      remarks: "",
    });
    fetchData();
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const amtNum = Number(txnForm.amount);
    if (!txnForm.account_id || !txnForm.party_name.trim() || !amtNum || amtNum <= 0) {
      setErrorMsg("Bank Account, Party Name aur valid Amount (> 0) zaroori hai.");
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from("bank_transactions").insert([
      {
        account_id: txnForm.account_id,
        txn_date: txnForm.txn_date,
        txn_type: txnForm.txn_type,
        payment_mode: txnForm.payment_mode,
        reference_no: txnForm.reference_no.trim() || null,
        party_name: txnForm.party_name.trim(),
        category: txnForm.category,
        amount: amtNum,
        reconciled: false,
        remarks: txnForm.remarks.trim() || null,
      },
    ]);

    setSubmitting(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setShowTxnModal(false);
    setTxnForm({
      account_id: accounts[0]?.id || "",
      txn_date: new Date().toISOString().split("T")[0],
      txn_type: "DEBIT",
      payment_mode: "RTGS",
      reference_no: "",
      party_name: "",
      category: "Vendor Payment",
      amount: "",
      remarks: "",
    });
    fetchData();
  };

  const handleToggleReconciled = async (txn: BankTransaction) => {
    const nextVal = !txn.reconciled;
    const { error } = await supabase
      .from("bank_transactions")
      .update({
        reconciled: nextVal,
        reconciled_date: nextVal ? new Date().toISOString().split("T")[0] : null,
      })
      .eq("id", txn.id);

    if (!error) {
      fetchData();
    }
  };

  const handleDeleteTxn = async (id: string) => {
    const { error } = await supabase.from("bank_transactions").delete().eq("id", id);
    if (!error) fetchData();
  };

  const handleDeleteAccount = async (id: string) => {
    const { error } = await supabase.from("company_bank_accounts").delete().eq("id", id);
    if (!error) fetchData();
  };

  const totalLiquidity = accounts.reduce((sum, a) => sum + (Number(a.current_balance) || 0), 0);
  const reraEscrowBalance = accounts
    .filter((a) => a.account_type === "RERA_70_ESCROW")
    .reduce((sum, a) => sum + (Number(a.current_balance) || 0), 0);
  const operationalBalance = totalLiquidity - reraEscrowBalance;
  const unreconciledCount = transactions.filter((t) => !t.reconciled).length;

  return (
    <div className="space-y-6">
      {/* Print-Only Corporate Letterhead */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-xl font-bold text-slate-900">UNIVERSAL ENGICON PVT LTD</h1>
        <p className="text-xs text-slate-600">
          Corporate Finance — Bank, Treasury &amp; RERA Escrow Statement
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Printed on: {new Date().toLocaleDateString("en-IN")}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Bank &amp; Treasury Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Company Bank Accounts, RERA 70/30 Escrow Balances, Cheque/RTGS Register &amp; BRS
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchData}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print A4
          </button>

          <button
            onClick={() => {
              setErrorMsg(null);
              setShowAccountModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-sky-700 bg-white px-3.5 py-2 text-sm font-medium text-sky-700 hover:bg-sky-50"
          >
            <Plus className="h-4 w-4" />
            Add Bank Account
          </button>

          <button
            onClick={() => {
              setErrorMsg(null);
              setTxnForm((prev) => ({
                ...prev,
                account_id: prev.account_id || accounts[0]?.id || "",
              }));
              setShowTxnModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-800"
          >
            <Plus className="h-4 w-4" />
            Record Entry
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
            <span>Total Liquidity</span>
            <Landmark className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            ₹{totalLiquidity.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-teal-700">
            <span>RERA 70% Escrow</span>
            <ShieldCheck className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-teal-700">
            ₹{reraEscrowBalance.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
            <span>Operational / Free Cash</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            ₹{operationalBalance.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-700">
            <span>Pending BRS Entries</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">{unreconciledCount}</p>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            onClick={() => setActiveTab("accounts")}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
              activeTab === "accounts"
                ? "bg-sky-700 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Bank Accounts ({accounts.length})
          </button>
          <button
            onClick={() => setActiveTab("transactions")}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
              activeTab === "transactions"
                ? "bg-sky-700 text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Cheque / RTGS &amp; BRS ({transactions.length})
          </button>
        </div>

        {activeTab === "transactions" && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            >
              <option value="ALL">All Bank Accounts</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.bank_name} — {a.account_name}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search party, UTR, cheque..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-56 rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 print:hidden">
          {errorMsg}
        </div>
      )}

      {/* Tab Content */}
      {activeTab === "accounts" ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Account Name &amp; Division</th>
                <th className="px-4 py-3">Bank &amp; Branch</th>
                <th className="px-4 py-3">Account No / IFSC</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3 text-right">Opening Bal (₹)</th>
                <th className="px-4 py-3 text-right">Live Balance (₹)</th>
                <th className="px-4 py-3 text-center print:hidden">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading company bank accounts...
                  </td>
                </tr>
              ) : accounts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No bank accounts configured yet. Click &quot;Add Bank Account&quot; to begin.
                  </td>
                </tr>
              ) : (
                accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{acc.account_name}</div>
                      <div className="text-xs text-slate-500">{acc.division || "Corporate"}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{acc.bank_name}</div>
                      <div className="text-xs text-slate-500">{acc.branch_name || "—"}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      <div>{acc.account_number}</div>
                      <div className="text-slate-400">IFSC: {acc.ifsc_code || "—"}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                          acc.account_type === "RERA_70_ESCROW"
                            ? "border-teal-200 bg-teal-50 text-teal-700"
                            : acc.account_type === "CC_OD"
                            ? "border-amber-200 bg-amber-50 text-amber-700"
                            : "border-sky-200 bg-sky-50 text-sky-700"
                        }`}
                      >
                        {ACCOUNT_TYPE_LABELS[acc.account_type] || acc.account_type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600">
                      ₹{Number(acc.opening_balance || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900">
                      ₹{Number(acc.current_balance || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-center print:hidden">
                      <button
                        onClick={() => handleDeleteAccount(acc.id)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Bank Account</th>
                <th className="px-4 py-3">Party &amp; Category</th>
                <th className="px-4 py-3">Mode / UTR / Chq No</th>
                <th className="px-4 py-3 text-right">Amount (₹)</th>
                <th className="px-4 py-3 text-center">BRS Status</th>
                <th className="px-4 py-3 text-center print:hidden">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No bank transactions recorded yet.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((t) => {
                  const acc = accountMap.get(t.account_id);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">{t.txn_date}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{acc?.bank_name || "—"}</div>
                        <div className="text-xs text-slate-500">{acc?.account_name || ""}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{t.party_name}</div>
                        <div className="text-xs text-slate-500">{t.category || "—"}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div className="font-semibold">{t.payment_mode}</div>
                        <div className="font-mono text-slate-400">{t.reference_no || "—"}</div>
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-bold ${
                          t.txn_type === "CREDIT" ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {t.txn_type === "CREDIT" ? "+" : "-"}₹
                        {Number(t.amount || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <button
                          onClick={() => handleToggleReconciled(t)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${
                            t.reconciled
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-amber-200 bg-amber-50 text-amber-700"
                          }`}
                        >
                          {t.reconciled ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" /> Reconciled
                            </>
                          ) : (
                            <>
                              <Clock className="h-3 w-3" /> Pending
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-center print:hidden">
                        <button
                          onClick={() => handleDeleteTxn(t.id)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Print-Only Signature Block */}
      <div className="hidden print:grid mt-16 grid-cols-3 gap-8 text-center text-xs text-slate-800">
        <div className="border-t border-slate-800 pt-2 font-semibold">Prepared By (Accounts)</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Finance Head</div>
        <div className="border-t border-slate-800 pt-2 font-semibold">Managing Director</div>
      </div>

      {/* Modal: Add Bank Account */}
      {showAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">Add Company Bank Account</h2>
              <button
                onClick={() => setShowAccountModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddAccount} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Account Label / Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. UEPL Main Current A/c / RERA 70% Escrow"
                  value={accountForm.account_name}
                  onChange={(e) => setAccountForm({ ...accountForm, account_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. State Bank of India / HDFC"
                    value={accountForm.bank_name}
                    onChange={(e) => setAccountForm({ ...accountForm, bank_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Branch
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Boring Road, Patna"
                    value={accountForm.branch_name}
                    onChange={(e) => setAccountForm({ ...accountForm, branch_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Account Number
                  </label>
                  <input
                    type="text"
                    required
                    value={accountForm.account_number}
                    onChange={(e) => setAccountForm({ ...accountForm, account_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    IFSC Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. SBIN0001234"
                    value={accountForm.ifsc_code}
                    onChange={(e) => setAccountForm({ ...accountForm, ifsc_code: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Account Type
                  </label>
                  <select
                    value={accountForm.account_type}
                    onChange={(e) => setAccountForm({ ...accountForm, account_type: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="CURRENT">Current A/c</option>
                    <option value="RERA_70_ESCROW">RERA 70% Escrow</option>
                    <option value="RERA_30_OPS">RERA 30% Ops</option>
                    <option value="CC_OD">CC / OD Limit</option>
                    <option value="FD">Fixed Deposit</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Division
                  </label>
                  <select
                    value={accountForm.division}
                    onChange={(e) => setAccountForm({ ...accountForm, division: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="Corporate">Corporate</option>
                    <option value="EPC & Infra">EPC &amp; Infra</option>
                    <option value="Real Estate">Real Estate</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Opening Bal (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={accountForm.opening_balance}
                    onChange={(e) => setAccountForm({ ...accountForm, opening_balance: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
                >
                  {submitting ? "Saving..." : "Save Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Bank Entry */}
      {showTxnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">Record Bank / Cheque / RTGS Entry</h2>
              <button
                onClick={() => setShowTxnModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddTransaction} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Bank Account
                </label>
                <select
                  required
                  value={txnForm.account_id}
                  onChange={(e) => setTxnForm({ ...txnForm, account_id: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                >
                  <option value="">Select bank account</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.bank_name} — {a.account_name} (₹{Number(a.current_balance).toLocaleString("en-IN")})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={txnForm.txn_date}
                    onChange={(e) => setTxnForm({ ...txnForm, txn_date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Type
                  </label>
                  <select
                    value={txnForm.txn_type}
                    onChange={(e) => setTxnForm({ ...txnForm, txn_type: e.target.value as "CREDIT" | "DEBIT" })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="DEBIT">DEBIT (Payment Out)</option>
                    <option value="CREDIT">CREDIT (Receipt In)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Mode
                  </label>
                  <select
                    value={txnForm.payment_mode}
                    onChange={(e) => setTxnForm({ ...txnForm, payment_mode: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="RTGS">RTGS</option>
                    <option value="NEFT">NEFT</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="IMPS">IMPS</option>
                    <option value="UPI">UPI</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Party / Payee / Client Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Vendor, Contractor or Client name"
                    value={txnForm.party_name}
                    onChange={(e) => setTxnForm({ ...txnForm, party_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={txnForm.amount}
                    onChange={(e) => setTxnForm({ ...txnForm, amount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    UTR / Cheque No
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UTR123456 / CHQ-004512"
                    value={txnForm.reference_no}
                    onChange={(e) => setTxnForm({ ...txnForm, reference_no: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Category
                  </label>
                  <select
                    value={txnForm.category}
                    onChange={(e) => setTxnForm({ ...txnForm, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                  >
                    <option value="Vendor Payment">Vendor Payment</option>
                    <option value="Contractor RA Bill">Contractor RA Bill</option>
                    <option value="Client / EPC Receipt">Client / EPC Receipt</option>
                    <option value="RERA Customer Receipt">RERA Customer Receipt</option>
                    <option value="Salary & Payroll">Salary &amp; Payroll</option>
                    <option value="Statutory Tax (GST/TDS)">Statutory Tax (GST/TDS)</option>
                    <option value="Site Imprest / Transfer">Site Imprest / Transfer</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Remarks
                </label>
                <input
                  type="text"
                  placeholder="Bill No / Project Ref / Narration"
                  value={txnForm.remarks}
                  onChange={(e) => setTxnForm({ ...txnForm, remarks: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowTxnModal(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
                >
                  {submitting ? "Posting..." : "Post Entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}