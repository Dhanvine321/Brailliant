import { PlayCircle } from "lucide-react";
import { useChild } from "./ChildLayout";
import { api } from "../api/client";
import { useAsync } from "../hooks/useAsync";
import { PageHeader } from "../components/ui/PageHeader";
import { ButtonLink } from "../components/ui/Button";
import { ErrorState, LoadingState } from "../components/ui/States";
import { SummaryCard } from "../components/overview/SummaryCard";
import { KpiRow } from "../components/overview/KpiRow";
import { ProgressCharts } from "../components/overview/ProgressCharts";
import { LetterGrid } from "../components/overview/LetterGrid";
import { ConfusionPairs } from "../components/overview/ConfusionPairs";

const HISTORY_DAYS = 21;

export function OverviewPage() {
  const child = useChild();
  const progress = useAsync(() => api.getProgress(child.id, HISTORY_DAYS), [child.id]);
  const stats = useAsync(() => api.getLetterStats(child.id), [child.id]);
  const confusions = useAsync(() => api.getConfusionPairs(child.id), [child.id]);

  return (
    <>
      <PageHeader
        title={`${child.name}'s overview`}
        description={`How ${child.name} is getting on with braille over the last ${HISTORY_DAYS} days.`}
        docTitle={`Overview · ${child.name}`}
        actions={
          <ButtonLink to={`/child/${child.id}/session`} variant="primary" size="lg" icon={<PlayCircle className="size-5" aria-hidden />}>
            Start a session
          </ButtonLink>
        }
      />

      <div className="space-y-6">
        <SummaryCard child={child} />

        {progress.status === "loading" && <LoadingState label="Loading progress…" />}
        {progress.status === "error" && (
          <ErrorState title="Progress didn't load" message={progress.error.message} onRetry={progress.reload} headingLevel={2} />
        )}
        {progress.status === "success" && (
          <>
            <KpiRow progress={progress.data} />
            <ProgressCharts progress={progress.data} />
          </>
        )}

        <div className="grid items-start gap-6 min-[1700px]:grid-cols-[3fr_2fr]">
          <LetterGrid stats={stats} confusions={confusions.data} onRetry={stats.reload} />
          <ConfusionPairs childId={child.id} childName={child.name} confusions={confusions} onRetry={confusions.reload} />
        </div>
      </div>
    </>
  );
}
