interface UpdatedStampProps {
  isoDate: string;
}

export function UpdatedStamp({ isoDate }: UpdatedStampProps) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  const formatted = Number.isNaN(date.getTime())
    ? isoDate
    : new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(date);
  return (
    <time dateTime={isoDate} className="text-xs text-foreground-muted">
      Updated {formatted}
    </time>
  );
}
