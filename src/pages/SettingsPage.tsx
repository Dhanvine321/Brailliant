import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { useChild } from "./ChildLayout";
import { api } from "../api/client";
import type { PracticeSettings, WordList } from "../api/types";
import { useAsync } from "../hooks/useAsync";
import { useTrayConfig } from "../context/TrayConfigContext";
import { useChildren } from "../context/ChildrenContext";
import { suggestWordsForPair } from "../lib/words";
import { PageHeader } from "../components/ui/PageHeader";
import { ErrorState, LoadingState } from "../components/ui/States";
import { SessionSettingsForm } from "../components/settings/SessionSettingsForm";
import { WordListsSection } from "../components/settings/WordListsSection";
import { PracticePairBanner } from "../components/settings/PracticePairBanner";
import { DemoDataCard } from "../components/settings/DemoDataCard";

function parsePair(value: string | null): [string, string] | null {
  const match = value?.toUpperCase().match(/^([A-Z])-([A-Z])$/);
  return match && match[1] !== match[2] ? [match[1], match[2]] : null;
}

export function SettingsPage() {
  const child = useChild();
  const { availableLetters, traySlots } = useTrayConfig();
  const { reload: reloadChildren } = useChildren();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const pair = parsePair(params.get("practice"));
  const [planMessage, setPlanMessage] = useState<string | null>(null);

  const settings = useAsync(() => api.getSettings(child.id), [child.id]);
  const lists = useAsync(() => api.listWordLists(child.id), [child.id]);

  const saveSettings = async (next: PracticeSettings) => {
    settings.setData(await api.saveSettings(next));
  };

  const saveList = async (list: WordList) => {
    const saved = await api.saveWordList(list);
    lists.setData((lists.data ?? []).map((l) => (l.id === saved.id ? saved : l)));
  };

  const createList = async (name: string) => {
    const created = await api.saveWordList({ childId: child.id, name, words: [] });
    lists.setData([...(lists.data ?? []), created]);
  };

  const deleteList = async (id: string) => {
    await api.deleteWordList(id);
    lists.setData((lists.data ?? []).filter((l) => l.id !== id));
    if (settings.data?.activeWordListId === id) settings.setData({ ...settings.data, activeWordListId: null });
  };

  const makeActive = async (id: string) => {
    if (!settings.data) return;
    settings.setData(await api.saveSettings({ ...settings.data, activeWordListId: id }));
  };

  const savePracticePlan = async (name: string, words: string[]) => {
    if (!settings.data) return;
    const list = await api.saveWordList({ childId: child.id, name, words });
    const next = await api.saveSettings({ ...settings.data, mode: "letter_drill", activeWordListId: list.id });
    lists.setData([...(lists.data ?? []), list]);
    settings.setData(next);
    setParams({}, { replace: true });
    setPlanMessage(`Saved. “${name}” is now the active list and sessions start as a letter drill.`);
  };

  const loading = settings.status === "loading" || lists.status === "loading";

  return (
    <>
      <PageHeader
        title="Practice settings"
        description={`Choose how ${child.name}'s sessions work and which words come up.`}
        docTitle={`Practice settings · ${child.name}`}
      />

      {loading && <LoadingState label="Loading settings…" />}
      {settings.status === "error" && (
        <ErrorState title="Settings didn't load" message={settings.error.message} onRetry={settings.reload} headingLevel={2} />
      )}
      {lists.status === "error" && (
        <ErrorState className="mt-4" title="Word lists didn't load" message={lists.error.message} onRetry={lists.reload} headingLevel={2} />
      )}

      {settings.status === "success" && lists.status === "success" && (
        <div className="space-y-6">
          {planMessage && (
            <p role="status" className="flex items-center gap-2 rounded-2xl bg-green-50 p-4 font-bold text-green-900 ring-1 ring-green-200">
              <CheckCircle2 className="size-5" aria-hidden />
              {planMessage}
            </p>
          )}
          {pair && (
            <PracticePairBanner
              key={pair.join("-")}
              a={pair[0]}
              b={pair[1]}
              suggestedWords={suggestWordsForPair(pair[0], pair[1], availableLetters, traySlots)}
              onSave={savePracticePlan}
              onDismiss={() => setParams({}, { replace: true })}
            />
          )}

          <SessionSettingsForm saved={settings.data} traySlots={traySlots} onSave={saveSettings} />

          <WordListsSection
            childName={child.name}
            lists={lists.data}
            activeListId={settings.data.activeWordListId}
            availableLetters={availableLetters}
            traySlots={traySlots}
            onCreate={createList}
            onSave={saveList}
            onDelete={deleteList}
            onMakeActive={makeActive}
          />

          <DemoDataCard
            onReset={async () => {
              await api.resetDemoData();
              await reloadChildren();
              navigate("/", { replace: true });
            }}
          />
        </div>
      )}
    </>
  );
}
