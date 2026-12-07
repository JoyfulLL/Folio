interface PlaceholderPageProps {
    title: string;
}

export function PlaceholderPage({ title }: PlaceholderPageProps) {
    return (
        <div className="flex min-h-[60vh] items-center justify-center p-6 text-sm text-muted-foreground">
            {title} — not migrated yet
        </div>
    );
}
