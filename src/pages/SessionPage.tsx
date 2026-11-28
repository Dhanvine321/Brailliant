import { useChild } from "./ChildLayout";
import { PageHeader } from "../components/ui/PageHeader";

export function SessionPage() {
  const child = useChild();
  return <PageHeader title="Live session" docTitle={`Live session · ${child.name}`} />;
}
