"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Check, ExternalLink, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  href: string;
  read_at: string | null;
  created_at: string;
};

function safeHref(value: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/notifications";
}

export default function GlobalNotificationBell() {
  const router = useRouter();
  const pathname = usePathname();
  const [supabase] = useState(() => createClient());
  const [userId, setUserId] = useState("");
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);

  const refresh = useCallback(async (id: string, showLoading = false) => {
    if (!id) return;
    if (showLoading) setLoading(true);
    const { data, error } = await supabase
      .from("spatdel_notifications")
      .select("id,type,title,body,href,read_at,created_at")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(8);

    if (!error) {
      const rows = (data ?? []) as NotificationItem[];
      setItems(rows);
      setUnread(rows.filter((item) => !item.read_at).length);
    }
    if (showLoading) setLoading(false);
  }, [supabase]);

  useEffect(() => {
    const header = document.querySelector("main > header") ?? document.querySelector("header");
    const headerRow = header?.firstElementChild as HTMLElement | null;
    if (!headerRow) {
      setHeaderSlot(null);
      return;
    }

    const lastChild = headerRow.lastElementChild as HTMLElement | null;
    const target = lastChild?.tagName === "DIV" && lastChild.className.includes("flex")
      ? lastChild
      : headerRow;

    const slot = document.createElement("div");
    slot.className = "ml-2 flex shrink-0 items-center";
    slot.dataset.spatdelNotificationSlot = "true";
    target.appendChild(slot);
    setHeaderSlot(slot);

    return () => {
      slot.remove();
      setHeaderSlot(null);
    };
  }, [pathname]);

  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;

    async function initialise() {
      const { data } = await supabase.auth.getUser();
      if (!active) return;
      const id = data.user?.id ?? "";
      setUserId(id);
      if (!id) {
        setItems([]);
        setUnread(0);
        return;
      }

      await refresh(id);
      if (!active) return;

      channel = supabase
        .channel(`spatdel-notifications-${id}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "spatdel_notifications", filter: `user_id=eq.${id}` },
          () => { void refresh(id); }
        )
        .subscribe();

      poll = setInterval(() => { void refresh(id); }, 30000);
    }

    void initialise();
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      const id = session?.user?.id ?? "";
      setUserId(id);
      if (id) void refresh(id);
      else {
        setItems([]);
        setUnread(0);
        setOpen(false);
      }
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
      if (channel) void supabase.removeChannel(channel);
      if (poll) clearInterval(poll);
    };
  }, [refresh, supabase]);

  async function openNotification(item: NotificationItem) {
    if (!userId) return;
    if (!item.read_at) {
      setBusyId(item.id);
      const readAt = new Date().toISOString();
      const { error } = await supabase
        .from("spatdel_notifications")
        .update({ read_at: readAt })
        .eq("id", item.id)
        .eq("user_id", userId);
      if (!error) {
        setItems((current) => current.map((row) => row.id === item.id ? { ...row, read_at: readAt } : row));
        setUnread((count) => Math.max(0, count - 1));
      }
      setBusyId("");
    }
    setOpen(false);
    router.push(safeHref(item.href));
  }

  if (!userId || !headerSlot) return null;

  return createPortal(
    <div className="relative z-[90]">
      <button
        type="button"
        onClick={() => { setOpen((value) => !value); if (!open) void refresh(userId, true); }}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#dce7e0] bg-white text-[#17352c] shadow-sm transition hover:border-[#087b62] hover:text-[#087b62]"
      >
        <Bell size={19} />
        {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#d94841] px-1 text-[10px] font-black leading-none text-white">{unread > 99 ? "99+" : unread}</span>}
      </button>

      {open && (
        <>
          <button type="button" aria-label="Close notifications" className="fixed inset-0 z-[-1] cursor-default" onClick={() => setOpen(false)} />
          <section className="absolute right-0 top-full mt-3 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#dce7e0] bg-white text-[#17352c] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#edf1ee] px-4 py-3">
              <div>
                <h2 className="text-sm font-black">Notifications</h2>
                <p className="mt-0.5 text-xs text-[#718078]">{unread ? `${unread} unread` : "You're all caught up"}</p>
              </div>
              <button type="button" onClick={() => { setOpen(false); router.push("/notifications"); }} className="inline-flex items-center gap-1 text-xs font-bold text-[#087b62] hover:underline">View all <ExternalLink size={13} /></button>
            </div>
            <div className="max-h-[min(65vh,420px)] overflow-y-auto">
              {loading ? <div className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-[#718078]"><LoaderCircle size={17} className="animate-spin" /> Loading updates…</div>
                : items.length === 0 ? <div className="px-5 py-9 text-center"><Bell size={24} className="mx-auto text-[#087b62]" /><p className="mt-3 text-sm font-bold">No notifications yet</p><p className="mt-1 text-xs leading-5 text-[#718078]">Important updates and requests will appear here.</p></div>
                : items.map((item) => <button key={item.id} type="button" onClick={() => void openNotification(item)} disabled={Boolean(busyId)} className={`flex w-full items-start gap-3 border-b border-[#f0f3f1] px-4 py-3 text-left transition hover:bg-[#f7faf8] ${item.read_at ? "" : "bg-[#f0f8f4]"}`}>
                    <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${item.read_at ? "bg-transparent" : "bg-[#087b62]"}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold">{item.title}</span>
                      <span className="mt-1 block text-xs leading-5 text-[#687987]">{item.body}</span>
                      <span className="mt-1 block text-[10px] font-semibold text-[#8a969f]">{new Date(item.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</span>
                    </span>
                    {!item.read_at && <Check size={14} className="mt-1 shrink-0 text-[#087b62]" />}
                  </button>)}
            </div>
            <button type="button" onClick={() => { setOpen(false); router.push("/notifications"); }} className="flex w-full items-center justify-center gap-2 bg-[#f7faf8] px-4 py-3 text-xs font-extrabold text-[#087b62] hover:bg-[#edf6f0]">Open notification centre</button>
          </section>
        </>
      )}
    </div>,
    headerSlot
  );
}
