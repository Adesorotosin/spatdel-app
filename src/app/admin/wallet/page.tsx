"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, ShieldCheck, Wallet as WalletIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/DashboardShell";

type WalletRow = { id: string; user_id: string; currency: string; status: string; created_at: string };
type LedgerRow = { wallet_id: string; direction: "credit" | "debit"; amount_kobo: number };
type ProfileRow = { id: string; full_name: string | null; email: string | null; role: string };
type KycRow = { user_id: string; status: string };

const money = (kobo: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 }).format(kobo / 100);

export default function AdminWalletPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [adminName, setAdminName] = useState("SPATDEL Admin");
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [kyc, setKyc] = useState<KycRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function loadData(refresh = false) {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError("");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { router.replace("/login"); return; }
    const { data: adminProfile, error: profileError } = await supabase.from("profiles").select("full_name, role").eq("id", auth.user.id).single();
    if (profileError || !adminProfile) {
      setError("We couldn't verify your administrator account.");
      setLoading(false); setRefreshing(false); return;
    }
    if (adminProfile.role !== "admin") { router.replace("/account"); return; }
    setAdminName(adminProfile.full_name || "SPATDEL Admin");

    const [walletResult, kycResult] = await Promise.all([
      supabase.from("spatdel_wallets").select("id, user_id, currency, status, created_at").order("created_at", { ascending: false }),
      supabase.from("spatdel_kyc_profiles").select("user_id, status"),
    ]);
    if (walletResult.error || kycResult.error) {
      console.error("Admin wallet overview failed:", walletResult.error || kycResult.error);
      setError("Wallet records could not be loaded. Confirm the SPATDEL wallet migration is applied and administrator access is configured.");
      setWallets([]); setProfiles([]); setLedger([]); setKyc([]);
      setLoading(false); setRefreshing(false); return;
    }
    const walletRows = (walletResult.data || []) as WalletRow[];
    setWallets(walletRows);
    setKyc((kycResult.data || []) as KycRow[]);
    const userIds = [...new Set(walletRows.map(row => row.user_id))];
    const walletIds = walletRows.map(row => row.id);
    if (userIds.length) {
      const { data, error: usersError } = await supabase.from("profiles").select("id, full_name, email, role").in("id", userIds);
      if (usersError) setError("Wallets loaded, but account names could not be retrieved.");
      else setProfiles((data || []) as ProfileRow[]);
    } else setProfiles([]);
    if (walletIds.length) {
      const { data, error: ledgerError } = await supabase.from("spatdel_wallet_ledger").select("wallet_id, direction, amount_kobo").in("wallet_id", walletIds);
      if (ledgerError) setError("Wallets loaded, but ledger totals could not be retrieved.");
      else setLedger((data || []) as LedgerRow[]);
    } else setLedger([]);
    setLoading(false); setRefreshing(false);
  }

  useEffect(() => { void loadData(); }, []);

  const balances = useMemo(() => {
    const totals = new Map<string, number>();
    ledger.forEach(row => totals.set(row.wallet_id, (totals.get(row.wallet_id) || 0) + (row.direction === "credit" ? Number(row.amount_kobo) : -Number(row.amount_kobo))));
    return totals;
  }, [ledger]);
  const profileById = useMemo(() => new Map(profiles.map(profile => [profile.id, profile])), [profiles]);
  const kycById = useMemo(() => new Map(kyc.map(row => [row.user_id, row.status])), [kyc]);
  const totalBalance = [...balances.values()].reduce((sum, value) => sum + value, 0);

  return (
    <DashboardShell role="admin" userName={adminName}>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#087b62]">Platform finance</p><h1 className="mt-1 text-2xl font-black text-[#17352c] sm:text-3xl">Wallet Management</h1><p className="mt-1 text-sm text-[#718078]">Review wallet status, KYC progress and ledger balances across SPATDEL.</p></div>
          <button onClick={() => void loadData(true)} disabled={loading || refreshing} className="inline-flex items-center gap-2 rounded-xl border border-[#dce8e0] bg-white px-4 py-2.5 text-sm font-bold text-[#365247] hover:bg-[#f6faf7] disabled:opacity-50"><RefreshCw size={16} className={refreshing ? "animate-spin" : ""}/> Refresh</button>
        </div>
        {error && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{error}</div>}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#e0e9e3] bg-white p-5"><p className="text-xs font-bold uppercase tracking-wide text-[#829087]">Wallet accounts</p><p className="mt-2 text-3xl font-black text-[#17352c]">{loading ? "—" : wallets.length}</p></div>
          <div className="rounded-2xl border border-[#e0e9e3] bg-white p-5"><p className="text-xs font-bold uppercase tracking-wide text-[#829087]">Ledger balance total</p><p className="mt-2 text-2xl font-black text-[#17352c]">{loading ? "—" : money(totalBalance)}</p></div>
          <div className="rounded-2xl border border-[#e0e9e3] bg-white p-5"><p className="text-xs font-bold uppercase tracking-wide text-[#829087]">KYC verified</p><p className="mt-2 text-3xl font-black text-[#17352c]">{loading ? "—" : kyc.filter(row => row.status === "verified").length}</p></div>
        </div>
        <section className="overflow-hidden rounded-2xl border border-[#e0e9e3] bg-white">
          <div className="flex items-center gap-3 border-b border-[#edf1ee] px-5 py-4"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf4ee] text-[#087b62]"><WalletIcon size={20}/></div><div><h2 className="font-extrabold text-[#17352c]">Wallet accounts</h2><p className="text-xs text-[#829087]">Balances are derived from immutable ledger entries.</p></div></div>
          {loading ? <p className="p-8 text-center text-sm text-[#829087]">Loading wallet records…</p> : wallets.length === 0 ? <p className="p-10 text-center text-sm text-[#829087]">No wallet accounts found.</p> :
            <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-[#f7faf8] text-[11px] uppercase tracking-wide text-[#829087]"><tr><th className="px-5 py-3">Account</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Balance</th><th className="px-5 py-3">KYC</th><th className="px-5 py-3">Wallet status</th></tr></thead><tbody className="divide-y divide-[#edf1ee]">{wallets.map(wallet => { const profile = profileById.get(wallet.user_id); return <tr key={wallet.id}><td className="px-5 py-4"><p className="font-bold text-[#29483b]">{profile?.full_name || "SPATDEL account"}</p><p className="mt-1 text-xs text-[#829087]">{profile?.email || wallet.user_id}</p></td><td className="px-5 py-4 capitalize text-[#607168]">{profile?.role || "—"}</td><td className="px-5 py-4 font-bold tabular-nums text-[#17352c]">{money(balances.get(wallet.id) || 0)}</td><td className="px-5 py-4"><span className="inline-flex items-center gap-1.5 capitalize text-[#607168]"><ShieldCheck size={15}/>{(kycById.get(wallet.user_id) || "not_started").replaceAll("_", " ")}</span></td><td className="px-5 py-4"><span className="rounded-full bg-[#f2f7f3] px-3 py-1 text-xs font-bold capitalize text-[#527064]">{wallet.status}</span></td></tr>; })}</tbody></table></div>}
        </section>
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">This page is for oversight only. It does not allow administrators to edit ledger entries, change balances, approve KYC, or initiate deposits and withdrawals. Financial changes must be handled by trusted server-side payment and verification integrations.</p>
      </div>
    </DashboardShell>
  );
}
