import { ChevronLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Button asChild variant="ghost" className="-ml-2 px-2">
      <Link to={to}>
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        {label}
      </Link>
    </Button>
  );
}
