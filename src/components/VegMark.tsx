interface VegMarkProps {
  className?: string;
}

export function VegMark({ className = "" }: VegMarkProps) {
  return (
    <span
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-veg ${className}`}
      title="Vegetarian"
      aria-label="Vegetarian"
    >
      <span className="h-2 w-2 rounded-full bg-veg" />
    </span>
  );
}
