import { useCallback, useEffect, useRef, useState } from "react";
import { BarChart3, Check, Play, Square, Volume2 } from "lucide-react";
import { useChild } from "./ChildLayout";
import { api, USING_MOCKS } from "../api/client";
import type { Score, SessionMode } from "../api/types";
import { useAsync } from "../hooks/useAsync";
import { useLiveSession } from "../hooks/useLiveSession";
import { useStoredState } from "../hooks/useStoredState";
import { useTrayConfig } from "../context/TrayConfigContext";
import { activeResult, currentSentence, lastGuideLine, MODE_LABELS, MODES } from "../lib/session";
import { PageHeader } from "../components/ui/PageHeader";
import { Button, ButtonLink } from "../components/ui/Button";
import { ErrorState, LoadingState } from "../components/ui/States";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { BrailleCell } from "../components/BrailleCell";
import { Tray } from "../components/session/Tray";
import { Transcript } from "../components/session/Transcript";
import { SimulatorPanel } from "../components/session/SimulatorPanel";
import { Confetti } from "../components/session/Confetti";

const CHALLENGE_LABEL: Record<SessionMode, string> = {
  spelling: "Spell this word",
  letter_drill: "Find this letter",
  sentence: "Spell this word",
};

function useElapsed(startedAt: string | undefined, running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  if (!startedAt) return "";
  const secs = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
}

export function SessionPage() {
  const child = useChild();
  const { availableLetters, traySlots } = useTrayConfig();
  const settings = useAsync(() => api.getSettings(child.id), [child.id]);
  const live = useLiveSession(child.id);

  const [mode, setMode] = useState<SessionMode>("spelling");
  useEffect(() => {
    if (settings.data) setMode(settings.data.mode);
  }, [settings.data]);

  const [simOpen, setSimOpen] = useStoredState("braille-blocks-simulator-open", true);
  const [simStatus, setSimStatus] = useState("");
  const [confettiKey, setConfettiKey] = useState<string | null>(null);
  const stageRef = useRef<HTMLElement>(null);

  const session = live.session;
  const running = session?.status === "running";
  const ended = session?.status === "ended";
  const result = session ? activeResult(session.events) : null;
  const guide = session ? lastGuideLine(session.events) : null;
  const elapsed = useElapsed(session?.startedAt, running);
  const word = session?.currentWord ?? null;
  const sentence = session ? currentSentence(session.events) : null;

  // A small celebration, only for correct answers that arrive live.
  useEffect(() => {
    const e = live.liveEvent;
    if (e?.type === "result" && e.correct) {
      setConfettiKey(e.at);
      const t = setTimeout(() => setConfettiKey(null), 1600);
      return () => clearTimeout(t);
    }
  }, [live.liveEvent]);

  async function handleStart() {
    setSimStatus("");
    if (await live.start(mode)) {
      // Move focus off the Start/Stop button so Enter checks the word instead of stopping the session.
      setTimeout(() => stageRef.current?.focus(), 0);
    }
  }

  const onLetter = useCallback(
    (letter: string) => {
      if (!availableLetters.includes(letter)) {
        setSimStatus(`There's no ${letter} tile in the tray.`);
        return;
      }
      const slot = live.placeTile(letter);
      setSimStatus(slot === -1 ? "The tray is full. Remove a tile first." : `Placed ${letter} in slot ${slot + 1}.`);
    },
    [availableLetters, live.placeTile],
  );
  const onUndo = useCallback(() => {
    const removed = live.undoTile();
    setSimStatus(removed ? `Removed ${removed.letter} from slot ${removed.index + 1}.` : "The tray is already empty.");
  }, [live.undoTile]);
  const onClear = useCallback(() => {
    setSimStatus(live.clearTiles() ? "Tray cleared." : "The tray is already empty.");
  }, [live.clearTiles]);
  const onSubmit = useCallback(() => {
    setSimStatus(live.submit() ? "Checking the word…" : "Place some tiles first.");
  }, [live.submit]);

  const slots = session?.slots ?? Array<string | null>(traySlots).fill(null);

  return (
    <>
      <PageHeader
        title="Live session"
        description={`Start a session and follow along as ${child.name} spells with the tiles.`}
        docTitle={`Live session · ${child.name}`}
      />

      {live.actionError && (
        <ErrorState className="mb-6" title="The tray didn't respond" message={live.actionError} headingLevel={2} />
      )}

      {live.loadState === "loading" && <LoadingState label="Checking for a session in progress…" />}
      {live.loadState === "error" && (
        <ErrorState title="We couldn't reach the tray" message={live.loadError ?? ""} onRetry={live.reload} headingLevel={2} />
      )}

      {live.loadState === "ready" && (
        <div className="space-y-6">
          {/* Stage: controls, challenge word, tray and the guide's latest line. */}
          <section
            ref={stageRef}
            tabIndex={-1}
            aria-labelledby="stage-heading"
            className="relative rounded-3xl border border-slate-200 bg-white p-6 xl:p-8"
          >
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <SegmentedControl
                legend="Session mode"
                value={mode}
                onChange={setMode}
                disabled={running}
                size="lg"
                options={MODES.map((m) => ({ value: m, label: MODE_LABELS[m] }))}
              />

              <div className="flex items-center gap-3">
                {running ? (
                  <span className="flex items-center gap-2 rounded-full bg-green-50 px-3 py-1.5 font-bold text-green-800 ring-1 ring-green-200">
                    <span className="relative flex size-3" aria-hidden>
                      <span className="absolute inline-flex size-full animate-ping rounded-full bg-green-500 opacity-60" />
                      <span className="relative inline-flex size-3 rounded-full bg-green-600" />
                    </span>
                    Live
                    <span className="font-normal text-green-900 tabular-nums">
                      <span className="sr-only">, running for </span>
                      {elapsed}
                    </span>
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-3 py-1.5 font-bold text-slate-700">
                    {ended ? "Session ended" : "Not started"}
                  </span>
                )}
              </div>

              <div className="ml-auto flex items-center gap-6">
                {session &&
                  (session.scores ? (
                    <>
                      <ScoreTile label="Letters" score={session.scores.letters} />
                      {session.mode !== "letter_drill" && (
                        <ScoreTile label="Words" score={session.scores.words} note="with no mistakes" />
                      )}
                    </>
                  ) : (
                    <ScoreTile label="Score" score={session.score} />
                  ))}
                {running ? (
                  <Button variant="danger" size="xl" onClick={live.stop} loading={live.busy} icon={<Square className="size-6" aria-hidden />}>
                    Stop
                  </Button>
                ) : (
                  <Button variant="primary" size="xl" onClick={handleStart} loading={live.busy} icon={<Play className="size-7" aria-hidden />}>
                    {ended ? "Start again" : "Start"}
                  </Button>
                )}
              </div>
            </div>

            {/* Challenge */}
            <div className="mt-8 flex min-h-48 flex-col items-center justify-center text-center">
              <h2 id="stage-heading" className="text-xl font-bold text-slate-600">
                {!session
                  ? `Ready when ${child.name} is`
                  : ended
                    ? "Session ended"
                    : word
                      ? sentence
                        ? `Word ${sentence.index + 1} of ${sentence.words.length}`
                        : CHALLENGE_LABEL[session.mode]
                      : "Getting ready…"}
              </h2>
              {!session && (
                <p className="mt-2 max-w-xl text-lg text-slate-700">
                  Pick a mode and press Start. The tray will speak the first challenge.
                </p>
              )}
              {ended && session && (
                <div className="mt-3 flex flex-col items-center gap-4">
                  <p className="text-3xl font-bold text-slate-900">
                    {session.scores
                      ? `${child.name} got ${session.scores.letters.correct} of ${session.scores.letters.total} letters right` +
                        (session.mode !== "letter_drill"
                          ? ` and spelled ${session.scores.words.correct} of ${session.scores.words.total} words with no mistakes.`
                          : ".")
                      : `${child.name} got ${session.score.correct} of ${session.score.total} right.`}
                  </p>
                  <ButtonLink to={`/child/${child.id}`} icon={<BarChart3 className="size-5" aria-hidden />}>
                    See progress on the overview
                  </ButtonLink>
                </div>
              )}
              {running && word && sentence && (
                <ol aria-label="Sentence" className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
                  {sentence.words.map((w, i) => {
                    const done = i < sentence.index || (i === sentence.index && result?.correct === true);
                    const current = i === sentence.index && !done;
                    return (
                      <li
                        key={`${w}-${i}`}
                        className={`flex items-center gap-1.5 rounded-xl px-3 py-1 text-3xl font-bold tracking-wide ${
                          done
                            ? "text-green-800"
                            : current
                              ? "bg-accent-100 text-accent-900 underline decoration-4 underline-offset-8"
                              : "text-slate-500"
                        }`}
                      >
                        {done && <Check className="size-6" aria-hidden />}
                        {w}
                        <span className="sr-only">{done ? ", spelled" : current ? ", spelling now" : ""}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
              {running && word && (
                <p className="mt-3 flex items-end gap-5">
                  <span className="sr-only">{`${word}, spelled ${word.split("").join(", ")}`}</span>
                  {word.split("").map((letter, i) => (
                    <span key={`${letter}-${i}`} className="flex flex-col items-center gap-3" aria-hidden>
                      <span className="text-8xl leading-none font-bold tracking-tight text-slate-900">{letter}</span>
                      <BrailleCell letter={letter} size="md" decorative />
                    </span>
                  ))}
                </p>
              )}
            </div>

            <div className="relative mt-8">
              <Tray slots={slots} word={running ? word : null} result={running ? result : null} />
              {confettiKey && <Confetti key={confettiKey} />}
            </div>

            {guide && (
              <div
                className={`mt-6 flex items-start gap-3 rounded-2xl p-5 ${
                  guide.kind === "correct" ? "bg-green-50" : guide.kind === "incorrect" ? "bg-red-50" : "bg-accent-50"
                }`}
              >
                <Volume2 className="mt-1 size-7 shrink-0 text-slate-700" aria-hidden />
                <p className="text-2xl leading-snug text-slate-900">
                  <span className="sr-only">The guide said: </span>
                  {guide.text}
                </p>
              </div>
            )}
          </section>

          <div className="grid items-start gap-6 xl:grid-cols-2">
            <SimulatorPanel
              open={simOpen}
              onToggle={() => setSimOpen(!simOpen)}
              enabled={running}
              availableLetters={availableLetters}
              status={simStatus}
              onLetter={onLetter}
              onUndo={onUndo}
              onClear={onClear}
              onSubmit={onSubmit}
              touchOnly={!USING_MOCKS}
            />
            <Transcript events={session?.events ?? []} />
          </div>
        </div>
      )}
    </>
  );
}

function ScoreTile({ label, score, note }: { label: string; score: Score; note?: string }) {
  return (
    <p className="text-right leading-tight">
      <span className="block text-sm font-bold text-slate-600">{label}</span>
      <span className="text-4xl font-bold text-slate-900 tabular-nums">
        {score.correct}
        <span className="text-2xl text-slate-600"> / {score.total}</span>
      </span>
      <span className="sr-only"> correct{note ? `, ${note}` : ""}</span>
      {note && <span className="block text-xs text-slate-600">{note}</span>}
    </p>
  );
}
