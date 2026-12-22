"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, Clock3, CreditCard, ShieldCheck, Wallet as WalletIcon, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/DashboardShell";

type LedgerEntry = {
  id: string;
  entry_type: string;
  direction: "credit" | "debit";
  amount_kobo: number;
  currency: string;
  note: string | null;
  created_at: string;
};
type PayoutAccount = {
  id: string;
  bank_name: string | null;
  account_name: string | null;
  account_number_last4: string | null;
  status: string;
  is_default: boolean;
};

const money = (kobo: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 }).format(kobo / 100);

const dateLabel = (value: string) =>
  new Date(value).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });

export default function WalletPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [userName, setUserName] = useState("");
  const [role, setRole] = useState<"member" | "agent" | "chairman">("member");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [walletStatus, setWalletStatus] = useState("active");
  const [kycStatus, setKycStatus] = useState("not_started");
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [payoutAccounts, setPayoutAccounts] = useState<PayoutAccount[]>([]);

  const balanceKobo = useMemo(() => entries.reduce((total, entry) =>
    total + (entry.direction === "credit" ? Number(entry.amount_kobo) : -Number(entry.amount_kobo)), 0), [entries]);

  async function loadWallet(isRefresh = false) {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      router.replace("/login");
      return;
    }
    const user = authData.user;
    const { data: profile, error: profileError } = await supabase
      .from("profiles").select("full_name, role").eq("id", user.id).single();
    if (profileError || !profile) {
      setError("We couldn't load your account details.");
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (profile.role === "admin") {
      router.replace("/admin/wallet");
      return;
    }
    if (profile.role === "chairman") setRole("chairman");
    else if (profile.role === "agent" || profile.role === "landlord") setRole("agent");
    else setRole("member");
    setUserName(profile.full_name || user.user_metadata?.full_name || user.email || "SPATDEL member");

    const [walletResult, kycResult, ledgerResult, payoutResult] = await Promise.all([
      supabase.from("spatdel_wallets").select("id, status, currency").eq("user_id", user.id).maybeSingle(),
      supabase.from("spatdel_kyc_profiles").select("status").eq("user_id", user.id).maybeSingle(),
      supabase.from("spatdel_wallet_ledger").select("id, entry_type, direction, amount_kobo, currency, note, created_at").order("created_at", { ascending: false }).limit(100),
      supabase.from("spatdel_payout_accounts").select("id, bank_name, account_name, account_number_last4, status, is_default").eq("user_id", user.id).order("created_at", { ascending: false }),
    ]);
    const failed = [walletResult.error, kycResult.error, ledgerResult.error, payoutResult.error].find(Boolean);
    if (failed) {
      console.error("Wallet data could not be loaded:", failed);
      setError("Your wallet information could not be loaded. Please confirm the SPATDEL wallet migration has been applied in Supabase.");
    } else {
      setWalletStatus(walletResult.data?.status || "active");
      setKycStatus(kycResult.data?.status || "not_started");
      setEntries((ledgerResult.data || []) as LedgerEntry[]);
      setPayoutAccounts((payoutResult.data || []) as PayoutAccount[]);
    }
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { void loadWallet(); }, []);

  const statusText = (value: string) => value.replaceAll("_", " ");

  return (
    <DashboardShell role={role} userName={userName}>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#087b62]">Your finances</p>
            <h1 className="mt-1 text-2xl font-black text-[#17352c] sm:text-3xl">Wallet</h1>
            <p className="mt-1 text-sm text-[#718078]">View your SPATDEL wallet activity and account readiness.</p>
          </div>
          <button onClick={() => void loadWallet(true)} disabled={refreshing || loading} className="inline-flex items-center gap-2 rounded-xl border border-[#dce8e0] bg-white px-4 py-2.5 text-sm font-bold text-[#365247] hover:bg-[#f6faf7] disabled:opacity-50">
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""}/> Refresh
          </button>
        </div>

        {error && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{error}</div>}

        {loading ? <div className="rounded-2xl border border-[#e0e9e3] bg-white p-10 text-center text-sm text-[#718078]">Loading your wallet…</div> : <>
          <section className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <div className="rounded-3xl bg-gradient-to-br from-[#103d31] to-[#087b62] p-6 text-white shadow-sm sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white/75"><WalletIcon size={18}/> SPATDEL wallet</div>
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold capitalize">{statusText(walletStatus)}</span>
              </div>
              <p className="mt-8 text-xs font-semibold uppercase tracking-wider text-white/60">Available balance · NGN</p>
              <p className="mt-2 text-3xl font-black sm:text-4xl">{money(balanceKobo)}</p>
              <p className="mt-3 max-w-md text-xs leading-5 text-white/65">This balance is calculated from recorded wallet ledger entries. It is not a bank balance.</p>
              <div className="mt-7 flex flex-wrap gap-2">
                <span className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold">Deposits unavailable</span>
                <span className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold">Withdrawals unavailable</span>
              </div>
            </div>
            <div className="rounded-3xl border border-[#e0e9e3] bg-white p-6 sm:p-7">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#eaf4ee] text-[#087b62]"><ShieldCheck size={22}/></div>
                <div><h2 className="font-extrabold text-[#17352c]">Identity verification</h2><p className="text-xs text-[#829087]">Know your customer (KYC)</p></div>
              </div>
              <p className="mt-7 text-xs font-bold uppercase tracking-wider text-[#829087]">Current status</p>
              <p className="mt-2 text-xl font-black capitalize text-[#17352c]">{statusText(kycStatus)}</p>
              <p className="mt-3 text-sm leading-6 text-[#718078]">Verification will be enabled when SPATDEL connects an approved verification provider. You cannot mark your own account as verified.</p>
            </div>
          </section>

          <section className="rounded-2xl border border-[#e0e9e3] bg-white">
            <div className="flex items-center justify-between border-b border-[#edf1ee] px-5 py-4">
              <div><h2 className="font-extrabold text-[#17352c]">Transaction history</h2><p className="mt-1 text-xs text-[#829087]">Latest wallet ledger entries</p></div>
              <span className="rounded-full bg-[#f2f7f3] px-3 py-1 text-xs font-bold text-[#527064]">{entries.length} records</span>
            </div>
            {entries.length === 0 ? <div className="px-5 py-12 text-center"><Clock3 className="mx-auto text-[#9aaba1]" size={28}/><p className="mt-3 text-sm font-bold text-[#365247]">No transactions yet</p><p className="mt-1 text-xs text-[#829087]">Your wallet activity will appear here when transactions are supported.</p></div> :
              <div className="divide-y divide-[#edf1ee]">
                {entries.map(entry => <div key={entry.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${entry.direction === "credit" ? "bg-emerald-50 text-emerald-700" : "bg-orange-50 text-orange-700"}`}>{entry.direction === "credit" ? <ArrowDownLeft size={19}/> : <ArrowUpRight size={19}/>}</div>
                    <div className="min-w-0"><p className="truncate text-sm font-bold capitalize text-[#29483b]">{statusText(entry.entry_type)}</p><p className="mt-1 truncate text-xs text-[#829087]">{entry.note || dateLabel(entry.created_at)}</p></div>
                  </div>
                  <div className="text-right"><p className={`text-sm font-extrabold tabular-nums ${entry.direction === "credit" ? "text-emerald-700" : "text-[#365247]"}`}>{entry.direction === "credit" ? "+" : "−"}{money(Number(entry.amount_kobo))}</p><p className="mt-1 text-[11px] text-[#9aa79f]">{dateLabel(entry.created_at)}</p></div>
                </div>)}
              </div>}
          </section>

          <section className="rounded-2xl border border-[#e0e9e3] bg-white p-5 sm:p-6">
            <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f2f7f3] text-[#087b62]"><CreditCard size={20}/></div><div><h2 className="font-extrabold text-[#17352c]">Payout account</h2><p className="text-xs text-[#829087]">Bank destination saved with SPATDEL</p></div></div>
            {payoutAccounts.length === 0 ? <p className="mt-5 text-sm text-[#718078]">No payout account has been added.</p> : <div className="mt-5 space-y-3">{payoutAccounts.map(account => <div key={account.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#edf1ee] p-4"><div><p className="text-sm font-bold text-[#29483b]">{account.bank_name || "Bank account"}</p><p className="mt-1 text-xs text-[#829087]">{account.account_name || "Account holder"} · •••• {account.account_number_last4 || "----"}</p></div><span className="rounded-full bg-[#f2f7f3] px-3 py-1 text-xs font-bold capitalize text-[#527064]">{statusText(account.status)}{account.is_default ? " · default" : ""}</span></div>)}</div>}
            <p className="mt-4 text-xs leading-5 text-[#9aa79f]">Payout account changes and withdrawals are not available in this initial wallet release.</p>
          </section>
        </>}
      </div>
    </DashboardShell>
  );
}
