import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addDays, formatLocalDate, todayIsoDate } from "@/lib/pregnancyDates";

type Props = {
  dueDate: string;
  onSave: (date: string) => Promise<void>;
};

export function BirthDateForm({ dueDate, onSave }: Props) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const restoreFocus = useRef(false);
  const id = useId();
  const errorId = `${id}-error`;
  const today = todayIsoDate();
  const min = addDays(dueDate, -140);

  useEffect(() => {
    if (open) input.current?.focus();
    else if (restoreFocus.current) trigger.current?.focus();
    restoreFocus.current = false;
  }, [open]);

  function cancel() {
    restoreFocus.current = true;
    setOpen(false);
    setDate("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!date || date < min || date > today) {
      setError(
        date ? `Kies een datum van ${formatLocalDate(min)} tot en met vandaag.`
          : input.current?.validity.badInput ? "Vul een geldige datum in." : "Vul een datum in."
      );
      input.current?.focus();
      return;
    }
    setSaving(true);
    await onSave(date);
    setSaving(false);
  }

  if (!open) {
    return (
      <Button ref={trigger} type="button" variant="outline" className="w-full" onClick={() => setOpen(true)}>
        Geboortedatum toevoegen
      </Button>
    );
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-2">
      <label className="block text-sm font-medium" htmlFor={id}>Geboortedatum</label>
      <Input
        ref={input}
        id={id}
        type="date"
        min={min}
        max={today}
        value={date}
        onChange={(event) => {
          setDate(event.target.value);
          setError("");
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      <p id={errorId} role="alert" className="text-sm text-destructive empty:mt-0">{error}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>Bewaar geboortedatum</Button>
        <Button type="button" variant="ghost" onClick={cancel}>Annuleer</Button>
      </div>
    </form>
  );
}
