"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Clock3, RefreshCw, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import DashboardShell from "@/components/DashboardShell";

type Transaction = {
  id: string;
  property_id: string;
  buyer_id: string;
  seller_id: string;
  purpose: "rent" | "sale";
  currency: string;
  gross_amount_kobo: number;
  service_fee_kobo: number;
  seller_net_kobo: number;
  status: string;
  created_at: string;
};

type Property = { id: string; title: string | null; location: string | null };

const money = (amount: number) => new Intl.NumberFormat("en-NG", {
  style: "currency", currency: "NGN", maximumFractionDigits: 2,
}).format(Number(amount || 0) / 100);

const label = (status: string) => status.replaceAll("_", " ");

export default function TransactionsPage() {
  const router = useRouter();
  const [createdNotice, setCreatedNotice] = useState(false);
  const [supabase] = useState(() => createClient());
  const [role, setRole] = useState<"member" | "agent">("member");
  const [name, setName] = useState("SPATDEL account");
  const [userId, setUserId] = useState("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      router.replace("/login");
      return;
    }
    setUserId(auth.user.id);

    const { data: profile } = await supabase
      .from("profiles").select("full_name, role").eq("id", auth.user.id).maybeSingle();
    if (profile?.role === "admin") {
      router.replace("/admin");
      return;
    }
    const dashboardRole = profile?.role === "agent" || profile?.role === "landlord" ? "agent" : "member";
    setRole(dashboardRole);
    setName(profile?.full_name || auth.user.email?.split("@")[0] || "SPATDEL account");

    const { data, error: transactionError } = await supabase
      .from("spatdel_property_transactions")
      .select("id, property_id, buyer_id, seller_id, purpose, currency, gross_amount_kobo, service_fee_kobo, seller_net_kobo, status, created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (transactionError) {
      console.error("Could not load transaction requests:", transactionError);
      setError("Your transaction requests could not be loaded. Please refresh and try again.");
      setTransactions([]);
      setProperties([]);
    } else {
      const rows = (data || []) as Transaction[];
      setTransactions(rows);
      const ids = [...new Set(rows.map((row) => row.property_id))];
      if (ids.length) {
        const { data: propertyRows } = await supabase
          .from("properties").select("id, title, location").in("id", ids);
        setProperties((propertyRows || []) as Property[]);
      } else {
        setProperties([]);
      }
    }
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => {
    setCreatedNotice(new URLSearchParams(window.location.search).get("created") === "1");
  }, []);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  const propertyById = useMemo(() => new Map(properties.map((item) => [item.id, item])), [properties]);
  const buyerCount = transactions.filter((item) => item.buyer_id === userId).length;
  const sellerCount = transactions.filter((item) => item.seller_id === userId).length;

  return (
    <DashboardShell role={role} userName={name}>
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#087b62]">Property transactions</p>
            <h1 className="mt-1 text-2xl font-black text-[#17352c] sm:text-3xl">Transaction requests</h1>
            <p className="mt-1 text-sm text-[#718078]">Follow requests you've started or received for your property listings.</p>
          </div>
          <button onClick={() => void loadTransactions()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-[#dce8e0] bg-white px-4 py-2.5 text-sm font-bold text-[#365247] hover:bg-[#f6faf7] disabled:opacity-50">
            <RefreshCw size={16} className={loading ? "animate-spin" : ""}/> Refresh
          </button>
        </div>

        {createdNotice && (
          <div role="status" className="rounded-xl border border-[#cfe6d6] bg-[#edf7f0] p-4 text-sm text-[#245b3e]">
            Your transaction request has been created. The property owner can now review it. No payment has been made or collected.
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#e0e9e3] bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-[#829087]">Requests you started</p>
            <p className="mt-2 text-3xl font-black text-[#17352c]">{loading ? "—" : buyerCount}</p>
          </div>
          <div className="rounded-2xl border border-[#e0e9e3] bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-[#829087]">Requests received</p>
            <p className="mt-2 text-3xl font-black text-[#17352c]">{loading ? "—" : sellerCount}</p>
          </div>
        </div>

        <section className="overflow-hidden rounded-2xl border border-[#e0e9e3] bg-white">
          <div className="border-b border-[#edf1ee] px-5 py-4">
            <h2 className="font-extrabold text-[#17352c]">Your transaction activity</h2>
            <p className="mt-1 text-xs text-[#829087]">Only the buyer, seller and authorised administrators can view a request.</p>
          </div>
          {error && <p role="alert" className="m-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
          {loading ? <p className="p-12 text-center text-sm text-[#829087]">Loading transaction requests…</p>
            : transactions.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <Clock3 size={28} className="mx-auto text-[#9aaba1]"/>
                <p className="mt-3 text-sm font-bold text-[#365247]">No transaction requests yet</p>
                <p className="mt-1 text-xs leading-5 text-[#829087]">Open an approved property listing and choose Start transaction to create a request.</p>
                <button onClick={() => router.push("/")} className="mt-5 rounded-full bg-[#087b62] px-5 py-3 text-sm font-bold text-white hover:bg-[#066851]">Browse properties</button>
              </div>
            ) : (
              <div className="divide-y divide-[#edf1ee]">
                {transactions.map((item) => {
                  const property = propertyById.get(item.property_id);
                  const isBuyer = item.buyer_id === userId;
                  return (
                    <article key={item.id} className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-[#29483b]">{property?.title || "Property transaction"}</h3>
                          <span className="rounded-full bg-[#f1f5f2] px-3 py-1 text-[11px] font-bold capitalize text-[#52675d]">{label(item.status)}</span>
                        </div>
                        <p className="mt-1 text-xs text-[#829087]">{property?.location || "Location unavailable"} · {item.purpose === "sale" ? "Purchase" : "Rental"} · {isBuyer ? "You started this request" : "Request received"}</p>
                        <p className="mt-2 text-[11px] text-[#9aa79f]">Reference {item.id.slice(0, 8).toUpperCase()} · {new Date(item.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}</p>
                      </div>
                      <div className="shrink-0 sm:text-right">
                        <p className="text-lg font-black tabular-nums text-[#17352c]">{money(item.gross_amount_kobo)}</p>
                        <p className="mt-1 text-[11px] text-[#829087]">Indicative listed amount</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
        </section>

        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-950">
          <ShieldCheck size={18} className="mt-0.5 shrink-0"/>
          <p>These are request records only. SPATDEL has not collected payment, verified a bank transfer or placed funds in escrow. Do not send money based on a transaction status shown here. Payment processing will be added only after an approved partner and secure server-side confirmation are in place.</p>
        </div>
      </div>
    </DashboardShell>
  );
}
