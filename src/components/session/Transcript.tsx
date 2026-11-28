import { useEffect, useRef } from "react";
import { Check, CirclePlay, CircleStop, Megaphone, X } from "lucide-react";
import type { SessionEvent } from "../../api/types";
import { formatTime } from "../../lib/dates";
import { Card } from "../ui/Card";

function Item({ event }: { event: SessionEvent }) {
  if (event.type === "status") {
    const started = event.status === "running";
    const Icon = started ? CirclePlay : CircleStop;
    return (
      <li className="flex items-center gap-2 py-2 text-slate-600">
        <Icon className="size-4" aria-hidden />
        <span className="font-bold">{started ? "Session started" : event.status === "ended" ? "Session ended" : `Session ${event.status}`}</span>
        <time dateTime={event.at} className="ml-auto text-sm tabular-nums" aria-hidden>
          {formatTime(event.at)}
        </time>
      </li>
    );
  }

  if (event.type === "challenge") {
    return (
      <li className="animate-fade-in flex gap-3 py-3">
        <span className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-accent-100 text-accent-800" aria-hidden>
          <Megaphone className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2">
            <span className="font-bold text-accent-800">Guide</span>
            <time dateTime={event.at} className="text-sm text-slate-600 tabular-nums" aria-hidden>
              {formatTime(event.at)}
            </time>
          </p>
          <p className="text-xl leading-snug text-slate-900">{event.spokenText}</p>
        </div>
      </li>
    );
  }

  if (event.type === "result") {
    const Icon = event.correct ? Check : X;
    return (
      <li className="animate-fade-in flex gap-3 py-3">
        <span
          className={`mt-1 grid size-9 shrink-0 place-items-center rounded-full text-white ${event.correct ? "bg-green-700" : "bg-red-700"}`}
          aria-hidden
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className={`font-bold ${event.correct ? "text-green-800" : "text-red-800"}`}>
                {event.correct ? "Correct." : "Not quite."}
              </span>
              <span className="text-slate-600">
                Placed {event.placed || "nothing"} for {event.word}
              </span>
            </span>
            <time dateTime={event.at} className="text-sm text-slate-600 tabular-nums" aria-hidden>
              {formatTime(event.at)}
            </time>
          </p>
          <p className="text-xl leading-snug text-slate-900">{event.feedbackText}</p>
        </div>
      </li>
    );
  }

  return null;
}

/** Everything the guide said, newest at the bottom. Screen readers hear new lines as they arrive. */
export function Transcript({ events }: { events: SessionEvent[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const items = events.filter((e) => e.type !== "tiles_changed");

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [items.length]);

  return (
    <Card title="What the guide said" description="Spoken out loud by the tray. Newest at the bottom." bodyClassName="pt-4">
      <div ref={scroller} className="max-h-[30rem] min-h-40 overflow-y-auto pr-1">
        {items.length === 0 && (
          <p className="py-6 text-center text-slate-600">The guide's words will appear here once the session starts.</p>
        )}
        <ol role="log" aria-live="polite" aria-relevant="additions" aria-label="Guide transcript" className="divide-y divide-slate-100">
          {items.map((event, i) => (
            <Item key={`${event.at}-${i}`} event={event} />
          ))}
        </ol>
      </div>
    </Card>
  );
}
