import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { ConfirmDialog } from "../ui/Dialog";
import { errorMessage } from "../../hooks/useAsync";

export function DemoDataCard({ onReset }: { onReset: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <Card title="Demo data" description="Put the sample children, progress and word lists back the way they started.">
      <Button variant="secondary" onClick={() => setConfirming(true)} icon={<RotateCcw className="size-5" aria-hidden />}>
        Reset demo data
      </Button>
      {error && (
        <p role="alert" className="mt-3 font-bold text-red-700">
          Reset failed: {error}
        </p>
      )}
      <ConfirmDialog
        open={confirming}
        title="Reset all demo data?"
        confirmLabel="Reset demo data"
        busy={busy}
        onCancel={() => setConfirming(false)}
        onConfirm={async () => {
          setBusy(true);
          setError(null);
          try {
            await onReset();
            setConfirming(false);
          } catch (e) {
            setError(errorMessage(e));
            setConfirming(false);
          } finally {
            setBusy(false);
          }
        }}
      >
        This removes any children, sessions and word lists you've added, and restores Aisha, Ethan and Mei Ling with their
        sample history.
      </ConfirmDialog>
    </Card>
  );
}
