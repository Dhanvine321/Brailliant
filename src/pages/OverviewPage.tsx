import { useChild } from "./ChildLayout";
import { PageHeader } from "../components/ui/PageHeader";

export function OverviewPage() {
  const child = useChild();
  return <PageHeader title={`${child.name}'s overview`} docTitle={`Overview · ${child.name}`} />;
}
