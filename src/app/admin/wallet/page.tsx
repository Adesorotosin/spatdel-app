"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle, ArrowDownToLine, Clock3, RefreshCw, Search, ShieldCheck,
  Wallet as WalletIcon, Building2, CircleDollarSign, FileCheck2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/DashboardShell";

type TransactionStatus =
  | "created" | "awaiting_payment" | "payment_confirmed" | "funds_held"
  | "release_pending" | "completed" | "disputed" | "refund_pending"
  | "refunded" | "cancelled" | "failed";

type EscrowTransaction = {
  id: string;
  property_id: string;
  buyer_id: string;
  seller_id: string;
  purpose: "rent" | "sale";
  currency: string;
  gross_amount_kobo: number;
  service_fee_kobo: number;
  seller_net_kobo: number;
  status: TransactionStatus;
  payment_provider: string | null;
  provider_payment_reference: string | null;
  provider_transfer_reference: string | null;
  paid_at: string | null;
  funds_held_at: string | null;
  released_at: string | null;
  completed_at: string | null;
  created_at: string;
};

type ProfileRow = { id: string; full_name: string | null; email?: string | null };
type PropertyRow = { id: string; title?: string | null; location?: string | null };

const money = (kobo: number) => new Intl.NumberFormat("en-NG", {
  style: "currency", currency: "NGN", maximumFractionDigits: 2,
}).format(Number(kobo || 0) / 100);

const dateLabel = (value: string | null) => value
  ? new Date(value).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })
  : "—";

const statusStyles: Record<TransactionStatus, string> = {
  created: "bg-slate-100 text-slate-700",
  awaiting_payment: "bg-amber-50 text-amber-800",
  payment_confirmed: "bg-sky-50 text-sky-800",
  funds_held: "bg-emerald-50 text-emerald-800",
  release_pending: "bg-violet-50 text-violet-800",
  completed: "bg-emerald-100 text-emerald-900",
  disputed: "bg-rose-50 text-rose-800",
  refund_pending: "bg-orange-50 text-orange-800",
  refunded: "bg-slate-100 text-slate-700",
  cancelled: "bg-slate-100 text-slate-600",
  failed: "bg-rose-50 text-rose-700",
};

const statusLabel = (status: string) => status.replaceAll("_", " ");

export default function AdminWalletPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [adminName, setAdminName] = useState("SPATDEL Admin");
  const [transactions, setTransactions] = useState<EscrowTransaction[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [properties, setProperties] = useState<PropertyRow[]>([]);
  const [kycCount, setKycCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const loadData = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError("");

    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) {
      router.replace("/login");
      return;
    }

    const { data: adminProfile, error: profileError } = await supabase
      .from("profiles").select("full_name, role").eq("id", auth.user.id).single();

    if (profileError || !adminProfile) {
      setError("We couldn't verify your administrator account.");
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (adminProfile.role !== "admin") {
      router.replace("/account");
      return;
    }
    setAdminName(adminProfile.full_name || "SPATDEL Admin");

    const [transactionResult, kycResult, userResult, propertyResult] = await Promise.all([
      supabase.from("spatdel_property_transactions")
        .select("id, property_id, buyer_id, seller_id, purpose, currency, gross_amount_kobo, service_fee_kobo, seller_net_kobo, status, payment_provider, provider_payment_reference, provider_transfer_reference, paid_at, funds_held_at, released_at, completed_at, created_at")
        .order("created_at", { ascending: false }).limit(500),
      supabase.from("spatdel_kyc_profiles").select("user_id, status"),
      supabase.rpc("spatdel_admin_get_profiles"),
      supabase.rpc("spatdel_admin_get_properties"),
    ]);

    if (transactionResult.error) {
      console.error("Escrow transactions could not be loaded:", transactionResult.error);
      setError("Escrow records could not be loaded. Confirm the wallet migration is applied and administrator transaction access is configured.");
      setTransactions([]);
    } else {
      setTransactions((transactionResult.data || []) as EscrowTransaction[]);
    }

    if (kycResult.error) {
      console.error("KYC overview could not be loaded:", kycResult.error);
      setError((current) => current || "KYC status could not be loaded.");
      setKycCount(0);
    } else {
      setKycCount((kycResult.data || []).filter((row: { status: string }) => row.status === "verified").length);
    }

    if (userResult.error) {
      console.error("Admin account lookup failed:", userResult.error);
      setProfiles([]);
    } else {
      setProfiles((userResult.data || []) as ProfileRow[]);
    }

    if (propertyResult.error) {
      console.error("Admin property lookup failed:", propertyResult.error);
      setProperties([]);
    } else {
      setProperties((propertyResult.data || []) as PropertyRow[]);
    }

    setLoading(false);
    setRefreshing(false);
  }, [router, supabase]);

  useEffect(() => { void loadData(); }, [loadData]);

  const profileById = useMemo(() => new Map(profiles.map((item) => [item.id, item])), [profiles]);
  const propertyById = useMemo(() => new Map(properties.map((item) => [item.id, item])), [properties]);

  const metrics = useMemo(() => {
    const active = transactions.filter((item) =>
      ["payment_confirmed", "funds_held", "release_pending", "disputed", "refund_pending"].includes(item.status));
    return {
      total: transactions.length,
      awaiting: transactions.filter((item) => item.status === "awaiting_payment").length,
      held: active.filter((item) => ["payment_confirmed", "funds_held", "disputed", "refund_pending"].includes(item.status))
        .reduce((sum, item) => sum + Number(item.gross_amount_kobo), 0),
      release: transactions.filter((item) => item.status === "release_pending").length,
      disputed: transactions.filter((item) => item.status === "disputed").length,
      completed: transactions.filter((item) => item.status === "completed").length,
    };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const term = search.trim().toLowerCase();
    return transactions.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!term) return true;
      const buyer = profileById.get(item.buyer_id);
      const seller = profileById.get(item.seller_id);
      const property = propertyById.get(item.property_id);
      return [
        item.id, item.provider_payment_reference, item.provider_transfer_reference,
        buyer?.full_name, buyer?.email, seller?.full_name, seller?.email,
        property?.title, property?.location,
      ].some((value) => String(value || "").toLowerCase().includes(term));
    });
  }, [transactions, statusFilter, search, profileById, propertyById]);

  return (
    <DashboardShell role="admin" userName={adminName}>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#087b62]">Escrow and platform finance</p>
            <h1 className="mt-1 text-2xl font-black text-[#17352c] sm:text-3xl">Wallet Management</h1>
            <p className="mt-1 text-sm text-[#718078]">Monitor property payments, funds in escrow, releases and disputes.</p>
          </div>
          <button onClick={() => void loadData(true)} disabled={loading || refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-[#dce8e0] bg-white px-4 py-2.5 text-sm font-bold text-[#365247] hover:bg-[#f6faf7] disabled:opacity-50">
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""}/> Refresh
          </button>
        </div>

        <div role="status" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
          <AlertTriangle size={20} className="mt-0.5 shrink-0"/>
          <div>
            <p className="font-extrabold">Escrow provider connection required</p>
            <p className="mt-1">This dashboard currently monitors SPATDEL transaction records only. No buyer funds are being collected or held by this page. Live payments, escrow custody, refunds and seller payouts must be processed by an approved payment or escrow partner and confirmed through secure server-side webhooks.</p>
          </div>
        </div>

        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-[#e0e9e3] bg-white p-5">
            <div className="flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-wide text-[#829087]">Property transactions</p><Building2 size={18} className="text-[#087b62]"/></div>
            <p className="mt-3 text-3xl font-black text-[#17352c]">{loading ? "—" : metrics.total}</p>
            <p className="mt-1 text-xs text-[#829087]">{metrics.completed} completed</p>
          </div>
          <div className="rounded-2xl border border-[#e0e9e3] bg-white p-5">
            <div className="flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-wide text-[#829087]">Recorded escrow value</p><WalletIcon size={18} className="text-[#087b62]"/></div>
            <p className="mt-3 text-2xl font-black text-[#17352c]">{loading ? "—" : money(metrics.held)}</p>
            <p className="mt-1 text-xs text-[#829087]">Transaction records, not verified custody</p>
          </div>
          <div className="rounded-2xl border border-[#e0e9e3] bg-white p-5">
            <div className="flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-wide text-[#829087]">Awaiting seller release</p><ArrowDownToLine size={18} className="text-[#087b62]"/></div>
            <p className="mt-3 text-3xl font-black text-[#17352c]">{loading ? "—" : metrics.release}</p>
            <p className="mt-1 text-xs text-[#829087]">Require release checks</p>
          </div>
          <div className="rounded-2xl border border-[#e0e9e3] bg-white p-5">
            <div className="flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-wide text-[#829087]">Disputed transactions</p><AlertTriangle size={18} className="text-rose-600"/></div>
            <p className="mt-3 text-3xl font-black text-[#17352c]">{loading ? "—" : metrics.disputed}</p>
            <p className="mt-1 text-xs text-[#829087]">Require case review</p>
          </div>
        </div>

        <section className="overflow-hidden rounded-2xl border border-[#e0e9e3] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ee] px-5 py-4">
            <div>
              <h2 className="font-extrabold text-[#17352c]">Escrow transactions</h2>
              <p className="mt-1 text-xs text-[#829087]">Buyer payments, seller proceeds and transaction status.</p>
            </div>
            <span className="rounded-full bg-[#f2f7f3] px-3 py-1 text-xs font-bold text-[#527064]">{filteredTransactions.length} records</span>
          </div>
          <div className="grid gap-3 border-b border-[#edf1ee] p-4 sm:grid-cols-[1fr_220px]">
            <div className="relative">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91a097]"/>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search buyer, seller, property or reference"
                className="w-full rounded-xl border border-[#dce8e0] bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#087b62]"/>
            </div>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-xl border border-[#dce8e0] bg-white px-3 py-2.5 text-sm text-[#365247] outline-none focus:border-[#087b62]">
              <option value="all">All statuses</option>
              {["created","awaiting_payment","payment_confirmed","funds_held","release_pending","completed","disputed","refund_pending","refunded","cancelled","failed"].map((status) =>
                <option key={status} value={status}>{statusLabel(status)}</option>)}
            </select>
          </div>

          {loading ? <p className="p-10 text-center text-sm text-[#829087]">Loading escrow transactions…</p>
            : filteredTransactions.length === 0 ? <div className="px-5 py-14 text-center">
              <Clock3 size={28} className="mx-auto text-[#9aaba1]"/>
              <p className="mt-3 text-sm font-bold text-[#365247]">No matching escrow transactions</p>
              <p className="mt-1 text-xs text-[#829087]">New property transactions will appear here when buyers initiate them.</p>
            </div>
            : <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-[#f7faf8] text-[11px] uppercase tracking-wide text-[#829087]">
                  <tr><th className="px-5 py-3">Property / transaction</th><th className="px-5 py-3">Buyer</th><th className="px-5 py-3">Seller</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Seller proceeds</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Created</th></tr>
                </thead>
                <tbody className="divide-y divide-[#edf1ee]">
                  {filteredTransactions.map((item) => {
                    const buyer = profileById.get(item.buyer_id);
                    const seller = profileById.get(item.seller_id);
                    const property = propertyById.get(item.property_id);
                    return <tr key={item.id} className="align-top">
                      <td className="px-5 py-4">
                        <p className="max-w-[230px] font-bold text-[#29483b]">{property?.title || "Property transaction"}</p>
                        <p className="mt-1 text-xs capitalize text-[#829087]">{item.purpose} · {item.id.slice(0, 8)}</p>
                        <p className="mt-1 text-xs text-[#829087]">{property?.location || "Location unavailable"}</p>
                      </td>
                      <td className="px-5 py-4"><p className="font-semibold text-[#365247]">{buyer?.full_name || "Buyer account"}</p><p className="mt-1 text-xs text-[#829087]">{buyer?.email || item.buyer_id.slice(0, 8)}</p></td>
                      <td className="px-5 py-4"><p className="font-semibold text-[#365247]">{seller?.full_name || "Seller account"}</p><p className="mt-1 text-xs text-[#829087]">{seller?.email || item.seller_id.slice(0, 8)}</p></td>
                      <td className="px-5 py-4 font-bold tabular-nums text-[#17352c]">{money(item.gross_amount_kobo)}</td>
                      <td className="px-5 py-4"><p className="font-bold tabular-nums text-[#365247]">{money(item.seller_net_kobo)}</p><p className="mt-1 text-xs text-[#829087]">Fee: {money(item.service_fee_kobo)}</p></td>
                      <td className="px-5 py-4"><span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold capitalize ${statusStyles[item.status] || "bg-slate-100 text-slate-700"}`}>{statusLabel(item.status)}</span>
                        {item.status === "disputed" && <p className="mt-2 flex items-center gap-1 text-xs text-rose-700"><AlertTriangle size={13}/> Review required</p>}
                      </td>
                      <td className="px-5 py-4 text-xs text-[#718078]">{dateLabel(item.created_at)}</td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>}
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#e0e9e3] bg-white p-5">
            <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf4ee] text-[#087b62]"><ShieldCheck size={20}/></div><div><h2 className="font-extrabold text-[#17352c]">Identity verification</h2><p className="text-xs text-[#829087]">Buyer and seller readiness</p></div></div>
            <p className="mt-5 text-3xl font-black text-[#17352c]">{loading ? "—" : kycCount}</p>
            <p className="mt-1 text-sm text-[#718078]">Accounts currently marked as KYC verified.</p>
            <p className="mt-3 text-xs leading-5 text-[#829087]">Verification decisions must come from a connected identity provider or an authorised review workflow.</p>
          </section>
          <section className="rounded-2xl border border-[#e0e9e3] bg-white p-5">
            <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf4ee] text-[#087b62]"><FileCheck2 size={20}/></div><div><h2 className="font-extrabold text-[#17352c]">Escrow operating controls</h2><p className="text-xs text-[#829087]">Required before live transactions</p></div></div>
            <ul className="mt-5 space-y-3 text-sm text-[#607168]">
              <li className="flex items-start gap-2"><span className="mt-1 h-2 w-2 rounded-full bg-amber-500"/><span>Licensed payment or escrow partner: not connected</span></li>
              <li className="flex items-start gap-2"><span className="mt-1 h-2 w-2 rounded-full bg-amber-500"/><span>Verified payment webhooks and reconciliation: not enabled</span></li>
              <li className="flex items-start gap-2"><span className="mt-1 h-2 w-2 rounded-full bg-amber-500"/><span>Seller payout and refund authorisation: not enabled</span></li>
              <li className="flex items-start gap-2"><span className="mt-1 h-2 w-2 rounded-full bg-emerald-600"/><span>Transaction status and immutable ledger foundation: available in the database design</span></li>
            </ul>
          </section>
        </div>

        <p className="rounded-xl border border-[#e0e9e3] bg-[#f8fbf9] p-4 text-xs leading-5 text-[#718078]">
          For safety, this first escrow console is read-only. Administrators cannot manually mark payments as received, release funds, issue refunds, or edit ledger balances. Those operations must be authorised server-side, reconciled against the payment partner, logged immutably and protected against duplicate webhook events.
        </p>
      </div>
    </DashboardShell>
  );
}
