import { BarChart3, Table2 } from "lucide-react";
import { Button } from "./Button";

/** "View as table" / "View as chart" switch for every chart. */
export function ViewAsTableToggle({
  showTable,
  onChange,
  controls,
}: {
  showTable: boolean;
  onChange: (showTable: boolean) => void;
  controls?: string;
}) {
  return (
    <Button
      size="sm"
      variant="secondary"
      aria-controls={controls}
      onClick={() => onChange(!showTable)}
      icon={showTable ? <BarChart3 className="size-4" aria-hidden /> : <Table2 className="size-4" aria-hidden />}
    >
      {showTable ? "View as chart" : "View as table"}
    </Button>
  );
}
