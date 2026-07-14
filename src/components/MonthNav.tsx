import { Button } from "@/components/ui/Button";
import { ChevronLeft, ChevronRight } from "@/components/ui/icons";
import { currentMonth, monthLabel, shiftMonth } from "@/lib/dates";

export function MonthNav({
  month,
  onChange,
}: {
  month: string;
  onChange: (m: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Button
        variant="outline"
        size="icon"
        aria-label="Mois précédent"
        onClick={() => onChange(shiftMonth(month, -1))}
      >
        <ChevronLeft />
      </Button>

      <div className="text-center">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold capitalize tracking-[-0.04em]">
          {monthLabel(month)}
        </h2>
        {month !== currentMonth() && (
          <button
            onClick={() => onChange(currentMonth())}
            className="text-sm text-pine underline underline-offset-4 hover:text-pine-deep transition-colors cursor-pointer"
          >
            Revenir au mois en cours
          </button>
        )}
      </div>

      <Button
        variant="outline"
        size="icon"
        aria-label="Mois suivant"
        onClick={() => onChange(shiftMonth(month, 1))}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}
