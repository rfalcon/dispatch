export default function ConfidenceBadge({ confidence, ruleEngaged }: {
  confidence: "high" | "medium" | "low";
  ruleEngaged?: boolean;
}) {
  if (ruleEngaged) {
    return (
      <span style={{
        fontSize: 10, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase",
        padding: "2px 6px", borderRadius: 4,
        background: "var(--critical-bg)", color: "var(--critical-text)",
        border: "1px solid var(--critical-border)",
      }}>
        Safety rule
      </span>
    );
  }

  const colors: Record<string, { bg: string; text: string; border: string }> = {
    high:   { bg: "var(--normal-bg)",   text: "var(--normal-text)",   border: "#bbf7d0" },
    medium: { bg: "var(--urgent-bg)",   text: "var(--urgent-text)",   border: "var(--urgent-border)" },
    low:    { bg: "var(--critical-bg)", text: "var(--critical-text)", border: "var(--critical-border)" },
  };

  const c = colors[confidence] ?? colors.medium;

  return (
    <span style={{
      fontSize: 10, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase",
      padding: "2px 6px", borderRadius: 4,
      background: c.bg, color: c.text, border: `1px solid ${c.border}`,
    }}>
      {confidence} confidence
    </span>
  );
}
