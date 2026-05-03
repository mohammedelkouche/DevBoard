import React, { useState } from "react";
import { useGetJobStats, useRunIngestion } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { RefreshCw, BarChart3, Globe, Layers, Briefcase, Code2, CheckCircle } from "lucide-react";

interface StatBarProps {
  label: string;
  count: number;
  max: number;
  color: string;
}

function StatBar({ label, count, max, color }: StatBarProps) {
  const pct = max > 0 ? Math.round((count / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <div className="w-24 shrink-0 text-right">
        <span className="text-sm font-medium text-foreground truncate">{label}</span>
      </div>
      <div className="flex-1 h-6 bg-muted rounded-md overflow-hidden relative">
        <div
          className={`h-full rounded-md transition-all duration-700 ease-out ${color}`}
          style={{ width: `${pct}%` }}
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold text-foreground/70">
          {count}
        </span>
      </div>
    </div>
  );
}

function StatSection({
  title,
  icon,
  items,
  color,
  isLoading,
}: {
  title: string;
  icon: React.ReactNode;
  items: { label: string; count: number }[];
  color: string;
  isLoading: boolean;
}) {
  const max = items[0]?.count ?? 1;

  return (
    <div className="rounded-xl border bg-card p-5 space-y-4">
      <div className="flex items-center gap-2">
        <span className="text-primary">{icon}</span>
        <h3 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground font-mono">{title}</h3>
      </div>
      <div className="space-y-2.5">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-6 flex-1 rounded-md" />
              </div>
            ))
          : items.map((item) => (
              <StatBar
                key={item.label}
                label={item.label}
                count={item.count}
                max={max}
                color={color}
              />
            ))}
      </div>
    </div>
  );
}

export function Stats() {
  const { data: stats, isLoading, refetch } = useGetJobStats();
  const [ingestionResult, setIngestionResult] = useState<null | { newJobs: number; sources: string[] }>(null);

  const ingestionMutation = useRunIngestion({
    mutation: {
      onSuccess: (data) => {
        setIngestionResult(data);
        refetch();
      },
    },
  });

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight font-mono">
            <span className="text-primary">{">"}</span> Platform Stats
          </h1>
          <p className="text-muted-foreground text-sm">
            {isLoading ? "Loading..." : `${stats?.total ?? 0} jobs indexed across all sources`}
          </p>
        </div>

        <Button
          onClick={() => ingestionMutation.mutate({ data: undefined as never })}
          disabled={ingestionMutation.isPending}
          variant="outline"
          size="sm"
          className="gap-2 font-mono text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${ingestionMutation.isPending ? "animate-spin" : ""}`} />
          {ingestionMutation.isPending ? "Fetching..." : "Run ingestion"}
        </Button>
      </div>

      {/* Ingestion result banner */}
      {ingestionResult && (
        <div className="flex items-center gap-3 rounded-lg border border-green-500/20 bg-green-500/10 px-4 py-3 text-sm">
          <CheckCircle className="h-4 w-4 text-green-400 shrink-0" />
          <span className="text-green-300">
            <strong>{ingestionResult.newJobs}</strong> new jobs added from{" "}
            <strong>{ingestionResult.sources.join(", ")}</strong>
          </span>
          <button
            onClick={() => setIngestionResult(null)}
            className="ml-auto text-green-400/60 hover:text-green-400 text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total Jobs", value: stats?.total ?? 0, icon: <Briefcase className="h-5 w-5" />, color: "text-primary" },
          { label: "Countries", value: stats?.byCountry.length ?? 0, icon: <Globe className="h-5 w-5" />, color: "text-cyan-400" },
          { label: "Tech Stacks", value: stats?.byStack.length ?? 0, icon: <Code2 className="h-5 w-5" />, color: "text-purple-400" },
          { label: "Job Types", value: stats?.byType.length ?? 0, icon: <Layers className="h-5 w-5" />, color: "text-yellow-400" },
        ].map(({ label, value, icon, color }) => (
          <div key={label} className="rounded-xl border bg-card p-4 space-y-2">
            <div className={`${color}`}>{icon}</div>
            {isLoading ? (
              <Skeleton className="h-8 w-12" />
            ) : (
              <p className="text-2xl font-bold font-mono tracking-tight">{value}</p>
            )}
            <p className="text-xs text-muted-foreground font-mono uppercase tracking-wider">{label}</p>
          </div>
        ))}
      </div>

      {/* Breakdown charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <StatSection
          title="By Country"
          icon={<Globe className="h-4 w-4" />}
          items={stats?.byCountry ?? []}
          color="bg-cyan-500/70"
          isLoading={isLoading}
        />
        <StatSection
          title="By Level"
          icon={<BarChart3 className="h-4 w-4" />}
          items={stats?.byLevel ?? []}
          color="bg-purple-500/70"
          isLoading={isLoading}
        />
        <StatSection
          title="By Type"
          icon={<Layers className="h-4 w-4" />}
          items={stats?.byType ?? []}
          color="bg-yellow-500/70"
          isLoading={isLoading}
        />
        <StatSection
          title="Top Technologies"
          icon={<Code2 className="h-4 w-4" />}
          items={(stats?.byStack ?? []).slice(0, 10)}
          color="bg-primary/70"
          isLoading={isLoading}
        />
      </div>
    </div>
  );
}
