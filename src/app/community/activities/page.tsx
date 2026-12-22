"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarDays, LoaderCircle, MapPin, Plus, Vote, Users, Clock3, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type EventRow = { id: string; creator_id: string; title: string; description: string; location: string; starts_at: string };
type PollRow = { id: string; creator_id: string; question: string; options: string[]; closes_at: string | null };
type VoteRow = { poll_id: string; voter_id: string; option_index: number };

export default function CommunityActivitiesPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [userId, setUserId] = useState("");
  const [events, setEvents] = useState<EventRow[]>([]);
  const [polls, setPolls] = useState<PollRow[]>([]);
  const [votes, setVotes] = useState<VoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [showEventForm, setShowEventForm] = useState(false);
  const [showPollForm, setShowPollForm] = useState(false);

  const load = useCallback(async () => {
    const [er, pr] = await Promise.all([
      supabase.from("spatdel_community_events").select("id,creator_id,title,description,location,starts_at").gte("starts_at", new Date().toISOString()).order("starts_at").limit(100),
      supabase.from("spatdel_community_polls").select("id,creator_id,question,options,closes_at").order("created_at", { ascending: false }).limit(100),
    ]);
    if (er.error || pr.error) {
      setError(`Could not load community activities: ${er.error?.message || pr.error?.message || "Unknown database error"}`);
      setLoading(false); return;
    }
    const es = (er.data || []) as EventRow[], ps = (pr.data || []) as PollRow[];
    setEvents(es); setPolls(ps); setVotes([]);
    if (ps.length) {
      const vr = await supabase.from("spatdel_community_poll_votes").select("poll_id,voter_id,option_index").in("poll_id", ps.map(p => p.id));
      if (vr.error) {
        setError(`Could not load poll results: ${vr.error.message}`);
      } else {
        setVotes((vr.data || []) as VoteRow[]);
      }
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!active) return;
      if (!data.user) { router.replace("/login?next=/community/activities"); return; }
      setUserId(data.user.id);
    })();
    return () => { active = false; };
  }, [router, supabase]);
  useEffect(() => { if (userId) void load(); }, [userId, load]);

  async function createEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setNotice("");
    if (eventTitle.trim().length < 3) { setError("Event title must contain at least 3 characters."); return; }
    if (!Number.isFinite(new Date(eventDate).getTime()) || new Date(eventDate).getTime() <= Date.now()) { setError("Choose a valid future date and time."); return; }
    setBusy(true);
    const { error: err } = await supabase.from("spatdel_community_events").insert({ creator_id: userId, title: eventTitle.trim(), description: eventDescription.trim(), location: eventLocation.trim(), starts_at: new Date(eventDate).toISOString() });
    setBusy(false);
    if (err) { setError(`Event could not be saved: ${err.message}`); return; }
    setEventTitle(""); setEventDescription(""); setEventLocation(""); setEventDate(""); setShowEventForm(false); setNotice("Event published."); await load();
  }
  async function createPoll(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setNotice("");
    const options = pollOptions.map(v => v.trim()).filter(Boolean);
    if (pollQuestion.trim().length < 5) { setError("Your poll question must contain at least 5 characters."); return; }
    if (options.length < 2 || options.length > 6 || new Set(options.map(v => v.toLowerCase())).size !== options.length) { setError("Add between 2 and 6 different options."); return; }
    setBusy(true);
    const { error: err } = await supabase.from("spatdel_community_polls").insert({ creator_id: userId, question: pollQuestion.trim(), options });
    setBusy(false);
    if (err) { setError(`Poll could not be saved: ${err.message}`); return; }
    setPollQuestion(""); setPollOptions(["", ""]); setShowPollForm(false); setNotice("Poll published."); await load();
  }
  async function vote(poll: PollRow, option_index: number) {
    if (votes.some(v => v.poll_id === poll.id && v.voter_id === userId)) return;
    setBusy(true); setError("");
    const { error: err } = await supabase.from("spatdel_community_poll_votes").insert({ poll_id: poll.id, voter_id: userId, option_index });
    setBusy(false);
    if (err) { setError(err.code === "23505" ? "You have already voted." : "Vote could not be saved."); return; }
    setVotes(v => [...v, { poll_id: poll.id, voter_id: userId, option_index }]); setNotice("Your vote has been counted.");
  }
  const dateLabel = (s: string) => new Date(s).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  const upcomingEvents = events.filter(e => new Date(e.starts_at).getTime() >= Date.now());

  const fieldClass = "mt-2 w-full rounded-xl border border-[#dce5e1] bg-white px-4 py-3 text-sm font-normal text-[#102f46] outline-none transition placeholder:text-slate-400 focus:border-[#159b75] focus:ring-4 focus:ring-[#159b75]/10";

  return (
    <main className="min-h-screen bg-[#f5f7f4] text-[#102f46]">
      <header className="sticky top-0 z-30 border-b border-[#e5ebe7] bg-white/90 backdrop-blur-xl">
        <div className="spatdel-page-container spatdel-page-container--narrow flex items-center justify-between py-3.5">
          <button onClick={() => router.push("/community")} className="group flex items-center gap-2.5 rounded-full px-3 py-2 text-sm font-semibold text-[#315064] transition hover:bg-[#f0f5f2] hover:text-[#087b62]">
            <ArrowLeft size={17} className="transition group-hover:-translate-x-0.5" /> Community Pulse
          </button>
          <img src="/spatdel.png" alt="SPATDEL" className="h-9 w-auto" />
        </div>
      </header>

      <div className="spatdel-page-container spatdel-page-container--narrow py-7 sm:py-10">
        <section className="relative isolate overflow-hidden rounded-[28px] bg-[#102f46] px-6 py-8 text-white shadow-[0_18px_50px_rgba(16,47,70,0.12)] sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute -right-16 -top-24 -z-10 h-72 w-72 rounded-full bg-[#19e58f]/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-32 right-1/3 -z-10 h-64 w-64 rounded-full bg-[#19e58f]/10 blur-3xl" />
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#7bf0bd]">
              <Sparkles size={13} /> Your community hub
            </div>
            <h1 className="mt-5 max-w-xl text-3xl font-extrabold leading-tight tracking-tight sm:text-[42px]">Good things happen when neighbours come together.</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/70 sm:text-base">Discover what is happening around your community, organise a gathering, or let your neighbours have a say.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button onClick={() => { setShowEventForm(v => !v); setShowPollForm(false); }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#19e58f] px-5 py-3 text-sm font-bold text-[#09251d] shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-[#43f3a8]">
                <Plus size={17} /> Create an event
              </button>
              <button onClick={() => { setShowPollForm(v => !v); setShowEventForm(false); }} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-white/15">
                <Vote size={17} /> Start a poll
              </button>
            </div>
          </div>
          <div className="mt-8 grid max-w-lg grid-cols-2 gap-3 border-t border-white/15 pt-5 sm:mt-9">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#7bf0bd]"><CalendarDays size={19} /></span>
              <span><strong className="block text-xl font-extrabold">{upcomingEvents.length}</strong><span className="text-xs text-white/60">Upcoming events</span></span>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#7bf0bd]"><Vote size={19} /></span>
              <span><strong className="block text-xl font-extrabold">{polls.length}</strong><span className="text-xs text-white/60">Community polls</span></span>
            </div>
          </div>
        </section>

        {notice && <p role="status" className="mt-5 rounded-2xl border border-[#b9e8d4] bg-[#e9f8f0] px-4 py-3 text-sm font-semibold text-[#087b62]">{notice}</p>}
        {error && <p role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}

        {showEventForm && (
          <form onSubmit={createEvent} className="mt-6 rounded-2xl border border-[#e3ebe6] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-widest text-[#159b75]">Bring people together</p><h2 className="mt-1 text-xl font-extrabold">Create a community event</h2><p className="mt-1 text-sm text-slate-500">Share the details so neighbours know when and where to meet.</p></div>
              <span className="hidden h-11 w-11 items-center justify-center rounded-xl bg-[#e9f8f0] text-[#087b62] sm:flex"><CalendarDays size={21} /></span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold">Event title<input required minLength={3} maxLength={120} value={eventTitle} onChange={e=>setEventTitle(e.target.value)} placeholder="e.g. Community clean-up" className={fieldClass}/></label>
              <label className="text-sm font-semibold">Date and time<input required type="datetime-local" value={eventDate} onChange={e=>setEventDate(e.target.value)} className={fieldClass}/></label>
              <label className="text-sm font-semibold sm:col-span-2">Location or online link<input maxLength={250} value={eventLocation} onChange={e=>setEventLocation(e.target.value)} placeholder="Add a venue, address or meeting link" className={fieldClass}/></label>
              <label className="text-sm font-semibold sm:col-span-2">Event details<textarea maxLength={2000} rows={4} value={eventDescription} onChange={e=>setEventDescription(e.target.value)} placeholder="What should neighbours know before attending?" className={fieldClass}/></label>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setShowEventForm(false)} className="rounded-xl px-5 py-3 text-sm font-semibold text-slate-500 transition hover:bg-slate-50">Cancel</button>
              <button disabled={busy} className="rounded-xl bg-[#087b62] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#066b56] disabled:opacity-50">{busy ? "Publishing..." : "Publish event"}</button>
            </div>
          </form>
        )}

        {showPollForm && (
          <form onSubmit={createPoll} className="mt-6 rounded-2xl border border-[#e3ebe6] bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-5"><p className="text-xs font-bold uppercase tracking-widest text-[#159b75]">Have your say</p><h2 className="mt-1 text-xl font-extrabold">Start a community poll</h2><p className="mt-1 text-sm text-slate-500">Ask a clear question and give neighbours options to choose from.</p></div>
            <label className="block text-sm font-semibold">Your question<input required minLength={5} maxLength={300} value={pollQuestion} onChange={e=>setPollQuestion(e.target.value)} placeholder="e.g. Which day works best for our next meeting?" className={fieldClass}/></label>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">{pollOptions.map((v,i)=><label key={i} className="text-sm font-semibold">Option {i+1}<input maxLength={120} value={v} onChange={e=>setPollOptions(a=>a.map((x,j)=>i===j?e.target.value:x))} placeholder={`Enter option ${i+1}`} className={fieldClass}/></label>)}</div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" disabled={pollOptions.length>=6} onClick={()=>setPollOptions(a=>[...a,""])} className="rounded-xl border border-[#dce5e1] px-4 py-2.5 text-sm font-semibold text-[#315064] transition hover:border-[#159b75] hover:bg-[#f4faf7] disabled:opacity-40">+ Add option</button>
              <button type="button" disabled={pollOptions.length<=2} onClick={()=>setPollOptions(a=>a.slice(0,-1))} className="rounded-xl border border-[#dce5e1] px-4 py-2.5 text-sm font-semibold text-slate-500 transition hover:bg-slate-50 disabled:opacity-40">Remove last</button>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setShowPollForm(false)} className="rounded-xl px-5 py-3 text-sm font-semibold text-slate-500 transition hover:bg-slate-50">Cancel</button>
              <button disabled={busy} className="rounded-xl bg-[#087b62] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#066b56] disabled:opacity-50">{busy ? "Publishing..." : "Publish poll"}</button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="mt-8 flex min-h-56 items-center justify-center gap-3 rounded-2xl border border-[#e3ebe6] bg-white text-sm font-medium text-slate-500"><LoaderCircle className="animate-spin text-[#159b75]" size={20}/> Loading your community activities...</div>
        ) : (
          <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_1fr]">
            <section>
              <div className="mb-4 flex items-end justify-between gap-3">
                <div><p className="text-xs font-bold uppercase tracking-[0.15em] text-[#159b75]">On the calendar</p><h2 className="mt-1 flex items-center gap-2 text-2xl font-extrabold tracking-tight"><CalendarDays size={22} className="text-[#087b62]"/> Upcoming events</h2></div>
                <span className="rounded-full bg-[#e8f5ee] px-3 py-1 text-xs font-bold text-[#087b62]">{upcomingEvents.length} upcoming</span>
              </div>
              {upcomingEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#cfded5] bg-white px-6 py-10 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e9f8f0] text-[#087b62]"><CalendarDays size={22}/></span>
                  <h3 className="mt-4 font-bold">Nothing on the calendar yet</h3><p className="mx-auto mt-1 max-w-xs text-sm leading-6 text-slate-500">Be the neighbour who gets things started. Create an event and invite the community.</p>
                  <button onClick={() => {setShowEventForm(true);setShowPollForm(false);window.scrollTo({top:0,behavior:"smooth"});}} className="mt-4 text-sm font-bold text-[#087b62] hover:underline">Create the first event</button>
                </div>
              ) : upcomingEvents.map(e => {
                const d = new Date(e.starts_at);
                return <article key={e.id} className="mb-3 overflow-hidden rounded-2xl border border-[#e3ebe6] bg-white shadow-[0_3px_16px_rgba(16,47,70,0.035)] transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="flex gap-4 p-5">
                    <div className="flex h-[68px] w-[62px] shrink-0 flex-col items-center justify-center rounded-xl bg-[#e9f8f0] text-[#087b62]"><span className="text-[10px] font-extrabold uppercase tracking-wider">{d.toLocaleDateString(undefined,{month:"short"})}</span><span className="text-2xl font-black leading-none">{d.getDate()}</span><span className="mt-1 text-[10px] font-semibold">{d.toLocaleDateString(undefined,{weekday:"short"})}</span></div>
                    <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-[#159b75]">{dateLabel(e.starts_at)}</p><h3 className="mt-1 break-words text-lg font-extrabold leading-snug">{e.title}</h3>{e.location&&<p className="mt-2 flex items-start gap-1.5 text-sm text-slate-500"><MapPin size={15} className="mt-0.5 shrink-0"/><span className="break-words">{e.location}</span></p>}</div>
                  </div>
                  {e.description&&<p className="border-t border-slate-100 px-5 py-3.5 text-sm leading-6 text-slate-600">{e.description}</p>}
                  <div className="flex items-center gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-400"><Users size={14}/>{e.creator_id===userId?"Organised by you":"Community event"}</div>
                </article>;
              })}
            </section>

            <section>
              <div className="mb-4 flex items-end justify-between gap-3">
                <div><p className="text-xs font-bold uppercase tracking-[0.15em] text-[#159b75]">Make your voice count</p><h2 className="mt-1 flex items-center gap-2 text-2xl font-extrabold tracking-tight"><Vote size={22} className="text-[#087b62]"/> Community polls</h2></div>
                <span className="rounded-full bg-[#e8f5ee] px-3 py-1 text-xs font-bold text-[#087b62]">{polls.length} total</span>
              </div>
              {polls.length===0 ? (
                <div className="rounded-2xl border border-dashed border-[#cfded5] bg-white px-6 py-10 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e9f8f0] text-[#087b62]"><Vote size={22}/></span>
                  <h3 className="mt-4 font-bold">No polls just yet</h3><p className="mx-auto mt-1 max-w-xs text-sm leading-6 text-slate-500">Have an idea or a question? Start a poll and hear what your neighbours think.</p>
                  <button onClick={() => {setShowPollForm(true);setShowEventForm(false);window.scrollTo({top:0,behavior:"smooth"});}} className="mt-4 text-sm font-bold text-[#087b62] hover:underline">Start the first poll</button>
                </div>
              ) : polls.map(p=>{
                const vs=votes.filter(v=>v.poll_id===p.id); const mine=vs.find(v=>v.voter_id===userId); const closed=!!p.closes_at&&new Date(p.closes_at).getTime()<=Date.now();
                return <article key={p.id} className="mb-3 rounded-2xl border border-[#e3ebe6] bg-white p-5 shadow-[0_3px_16px_rgba(16,47,70,0.035)]">
                  <div className="flex items-start justify-between gap-3"><h3 className="text-base font-extrabold leading-snug">{p.question}</h3><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${closed?"bg-slate-100 text-slate-500":"bg-[#e8f5ee] text-[#087b62]"}`}>{closed?"Closed":"Open"}</span></div>
                  <div className="mt-2 flex items-center gap-3 text-xs text-slate-400"><span className="inline-flex items-center gap-1"><Users size={13}/>{vs.length} {vs.length===1?"vote":"votes"}</span>{mine&&<span className="font-semibold text-[#087b62]">You voted</span>}{p.closes_at&&<span className="inline-flex items-center gap-1"><Clock3 size={13}/>Closes {dateLabel(p.closes_at)}</span>}</div>
                  <div className="mt-4 space-y-2.5">{p.options.map((o,i)=>{
                    const n=vs.filter(v=>v.option_index===i).length; const pct=vs.length?Math.round(n/vs.length*100):0; const showResults=!!mine||closed;
                    return <button key={i} disabled={busy||!!mine||closed} onClick={()=>void vote(p,i)} className={`relative block w-full overflow-hidden rounded-xl border px-3.5 py-3 text-left text-sm transition ${showResults?"border-[#dcebe2] bg-[#f8fbf9]":"border-[#e3ebe6] bg-white hover:border-[#159b75] hover:bg-[#f8fcfa]"} disabled:cursor-default`}>
                      {showResults&&<span className="absolute inset-y-0 left-0 bg-[#dff4e9] transition-all" style={{width:pct+"%"}}/>}
                      <span className="relative flex items-center justify-between gap-3"><span className="font-medium text-[#315064]">{o}{mine?.option_index===i?" · Your choice":""}</span><strong className="shrink-0 text-xs text-[#087b62]">{showResults?pct+"%":"Vote"}</strong></span>
                    </button>;
                  })}</div>
                  {!mine&&!closed&&<p className="mt-3 text-[11px] text-slate-400">Select an option to cast your vote. You can vote once.</p>}
                </article>;
              })}
            </section>
          </div>
        )}

        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-[#e3ebe6] bg-white px-4 py-4 text-xs leading-5 text-slate-500"><span className="mt-0.5 text-[#159b75]"><Sparkles size={16}/></span><p>Keep this space welcoming. Be respectful, avoid sharing private information, and report abusive content in Community Pulse.</p></div>
      </div>
    </main>
  );
}
