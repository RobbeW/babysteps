import { useEffect, useState } from "react";

// The live region is there from the start; the text follows only when loading takes noticeably long.
// Ready content replaces it at once, so data is never held back for a minimum display time.
export function LoadingStatus({ title }: { title?: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Matches --motion-feedback-delay.
    const timer = window.setTimeout(() => setVisible(true), 300);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      {visible && title && <h1 className="text-2xl font-semibold">{title}</h1>}
      <p role="status">{visible ? "Je planning wordt geladen…" : ""}</p>
    </>
  );
}
