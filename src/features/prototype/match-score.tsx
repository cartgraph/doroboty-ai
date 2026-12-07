const percent = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });

export function MatchScore({ score }: { score: number }) {
  const band = score >= 80 ? "green" : score >= 60 ? "yellow" : score >= 40 ? "orange" : "red";
  return (
    <span className="match-score" data-score-band={band}>
      Match Score: {percent.format(score)}%
    </span>
  );
}
