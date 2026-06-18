import React from "react";
import { Link } from "wouter";
import { useGetJob, getGetJobQueryKey } from "@workspace/api-client-react";
import { useSavedJobs } from "@/hooks/use-saved-jobs";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  BookmarkCheck,
  Bookmark,
  Building2,
  MapPin,
  Clock,
  ExternalLink,
  BookmarkX,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

function SavedJobCard({ id, onUnsave }: { id: number; onUnsave: (id: number) => void }) {
  const { data: job, isLoading, isError } = useGetJob(id, {
    query: { enabled: true, queryKey: getGetJobQueryKey(id) },
  });

  const levelColors: Record<string, string> = {
    Junior: "bg-green-500/10 text-green-400 border-green-500/20",
    Mid: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    Senior: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    Lead: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  };

  const typeColors: Record<string, string> = {
    "Full-time": "bg-primary/10 text-primary border-primary/20",
    Freelance: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    Contract: "bg-pink-500/10 text-pink-400 border-pink-500/20",
    Remote: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  };

  if (isLoading) {
    return (
      <div className="rounded-xl border bg-card p-5 animate-pulse space-y-3">
        <div className="flex justify-between gap-3">
          <div className="space-y-2 flex-1">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <Skeleton className="h-8 w-8 rounded-full shrink-0" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      </div>
    );
  }

  if (isError || !job) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-5 flex items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground">Job #{id} no longer available</span>
        <button
          onClick={() => onUnsave(id)}
          className="text-xs text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1"
        >
          <BookmarkX className="h-3.5 w-3.5" />
          Remove
        </button>
      </div>
    );
  }

  return (
    <div className="group relative rounded-xl border bg-card hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all duration-200 p-5 flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <Link href={`/jobs/${job.id}`}>
            <h3 className="font-semibold text-foreground hover:text-primary transition-colors line-clamp-1 cursor-pointer">
              {job.title}
            </h3>
          </Link>
          <div className="flex items-center gap-1.5 mt-1 text-sm text-muted-foreground">
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{job.company}</span>
            <span className="text-muted-foreground/40">·</span>
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{job.location}</span>
          </div>
        </div>

        <button
          onClick={() => onUnsave(job.id)}
          className="shrink-0 p-1.5 rounded-lg text-primary bg-primary/10 hover:bg-destructive/10 hover:text-destructive transition-all duration-150"
          title="Unsave job"
        >
          <BookmarkCheck className="h-4 w-4" />
        </button>
      </div>

      {/* Badges */}
      <div className="flex flex-wrap gap-1.5">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${levelColors[job.level] ?? "bg-muted text-muted-foreground border-border"}`}>
          {job.level}
        </span>
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${typeColors[job.type] ?? "bg-muted text-muted-foreground border-border"}`}>
          {job.type}
        </span>
      </div>

      {/* Stack tags */}
      {job.stack.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {job.stack.slice(0, 5).map((tech) => (
            <span
              key={tech}
              className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono bg-muted text-muted-foreground"
            >
              {tech}
            </span>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-auto pt-1">
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" />
          <span>{formatDistanceToNow(new Date(job.postedAt), { addSuffix: true })}</span>
        </div>
        <a
          href={job.applyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary/80 transition-colors"
          onClick={(e) => e.stopPropagation()}
        >
          Apply <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}

export function SavedJobs() {
  const { savedJobIds, saveJob } = useSavedJobs();

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight font-mono">
          <span className="text-primary">{">"}</span> Saved Jobs
        </h1>
        <p className="text-muted-foreground text-sm">
          {savedJobIds.length} position{savedJobIds.length !== 1 ? "s" : ""} bookmarked
        </p>
      </div>

      {savedJobIds.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center rounded-xl border bg-card">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <Bookmark className="h-7 w-7 text-muted-foreground" />
          </div>
          <h3 className="font-semibold text-foreground mb-1">No saved jobs yet</h3>
          <p className="text-sm text-muted-foreground max-w-xs">
            Click the bookmark icon on any job card to save it here for later.
          </p>
          <Link href="/">
            <Button variant="outline" size="sm" className="mt-4">Browse jobs</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {savedJobIds.map((id) => (
            <SavedJobCard key={id} id={id} onUnsave={saveJob} />
          ))}
        </div>
      )}
    </div>
  );
}
