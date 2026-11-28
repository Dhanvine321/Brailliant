import { Compass } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { EmptyState } from "../components/ui/States";
import { ButtonLink } from "../components/ui/Button";

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" docTitle="Page not found" />
      <EmptyState
        icon={<Compass className="size-10" />}
        title="There's nothing at this address"
        headingLevel={2}
        action={<ButtonLink to="/" variant="primary">Back to the overview</ButtonLink>}
      >
        Check the link, or use the menu on the left.
      </EmptyState>
    </>
  );
}
