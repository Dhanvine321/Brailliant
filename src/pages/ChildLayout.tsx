import { Outlet, useOutletContext, useParams } from "react-router-dom";
import { UserX } from "lucide-react";
import type { Child } from "../api/types";
import { useChildren } from "../context/ChildrenContext";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/States";
import { ButtonLink } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";

type ChildOutlet = { child: Child };

/** Resolves :childId to a child and hands it to the page below. */
export function ChildLayout() {
  const { childId } = useParams();
  const { list, status, error, reload } = useChildren();
  const child = list.find((c) => c.id === childId);

  if (!child && status === "loading") return <LoadingState label="Loading child…" />;
  if (!child && status === "error") {
    return (
      <>
        <PageHeader title="Children" docTitle="Error" />
        <ErrorState title="We couldn't load your children" message={error?.message ?? ""} onRetry={reload} headingLevel={2} />
      </>
    );
  }
  if (!child) {
    return (
      <>
        <PageHeader title="Child not found" docTitle="Child not found" />
        <EmptyState
          icon={<UserX className="size-10" />}
          title="This child isn't in your list"
          headingLevel={2}
          action={<ButtonLink to="/children" variant="primary">Go to Children</ButtonLink>}
        >
          They may have been removed, or the link is out of date.
        </EmptyState>
      </>
    );
  }
  return <Outlet context={{ child } satisfies ChildOutlet} />;
}

export function useChild(): Child {
  return useOutletContext<ChildOutlet>().child;
}
