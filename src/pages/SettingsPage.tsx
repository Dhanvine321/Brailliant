import { useChild } from "./ChildLayout";
import { PageHeader } from "../components/ui/PageHeader";

export function SettingsPage() {
  const child = useChild();
  return <PageHeader title="Practice settings" docTitle={`Practice settings · ${child.name}`} />;
}
