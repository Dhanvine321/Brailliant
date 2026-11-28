import { Navigate } from "react-router-dom";
import { useChildren } from "../context/ChildrenContext";
import { ErrorState, LoadingState } from "../components/ui/States";
import { PageHeader } from "../components/ui/PageHeader";

export function HomeRedirect() {
  const { status, error, reload, selectedChild } = useChildren();
  if (status === "loading") return <LoadingState label="Loading your children…" />;
  if (status === "error") {
    return (
      <>
        <PageHeader title="Braille Blocks" docTitle="Error" />
        <ErrorState title="We couldn't load your children" message={error?.message ?? ""} onRetry={reload} headingLevel={2} />
      </>
    );
  }
  return <Navigate to={selectedChild ? `/child/${selectedChild.id}` : "/children"} replace />;
}
