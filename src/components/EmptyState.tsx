interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
}

export function EmptyState({ icon = "📭", title, description }: EmptyStateProps) {
  return (
    <div className="text-center py-16 bg-subtle rounded-xl border border-line">
      <div className="text-5xl mb-4">{icon}</div>
      <p className="text-ink font-medium">{title}</p>
      {description && <p className="text-muted text-sm mt-1">{description}</p>}
    </div>
  );
}
