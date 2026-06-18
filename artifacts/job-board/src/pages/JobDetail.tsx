import React from "react";
import { Link, useParams } from "wouter";
import { useGetJob, getGetJobQueryKey } from "@workspace/api-client-react";
import { useSavedJobs } from "@/hooks/use-saved-jobs";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Building2,
  MapPin,
  Clock,
  ExternalLink,
  Bookmark,
  BookmarkCheck,
  Globe,
  Tag,
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";

export function JobDetail() {
  const params = useParams<{ id: string }>();
  const jobId = parseInt(params.id ?? "0", 10);
  const { saveJob, isSaved } = useSavedJobs();

  const { data: job, isLoading, isError } = useGetJob(jobId, {
    query: { enabled: !!jobId && !isNaN(jobId), queryKey: getGetJobQueryKey(jobId) },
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
      <div className="max-w-3xl mx-auto space-y-6">
        <Skeleton className="h-8 w-24" />
        <div className="rounded-xl border bg-card p-6 space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-5 w-1/2" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <div className="flex gap-2 flex-wrap">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-6 w-14 rounded" />
            ))}
          </div>
          <div className="space-y-2 pt-4">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !job) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <Link href="/">
          <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground -ml-2">
            <ArrowLeft className="h-4 w-4" />
            Back to jobs
          </Button>
        </Link>
        <div className="flex flex-col items-center justify-center py-16 text-center rounded-xl border bg-card">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <Tag className="h-7 w-7 text-muted-foreground" />
          </div>
          <h3 className="font-semibold text-foreground mb-1">Job not found</h3>
          <p className="text-sm text-muted-foreground">
            This position may have been removed or the link is invalid.
          </p>
          <Link href="/">
            <Button variant="outline" size="sm" className="mt-4">Browse all jobs</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Back button */}
      <Link href="/">
        <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground -ml-2">
          <ArrowLeft className="h-4 w-4" />
          Back to jobs
        </Button>
      </Link>

      {/* Main card */}
      <div className="rounded-xl border bg-card p-6 md:p-8 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0 space-y-2">
            <h1 className="text-2xl font-bold tracking-tight">{job.title}</h1>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                {job.company}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                {job.location}
              </span>
              <span className="flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 shrink-0" />
                {job.country}
              </span>
            </div>
          </div>

          {/* Save button */}
          <button
            onClick={() => saveJob(job.id)}
            className={`shrink-0 p-2 rounded-lg transition-all duration-150 ${
              isSaved(job.id)
                ? "text-primary bg-primary/10"
                : "text-muted-foreground hover:text-primary hover:bg-primary/10"
            }`}
            title={isSaved(job.id) ? "Unsave job" : "Save job"}
          >
            {isSaved(job.id) ? (
              <BookmarkCheck className="h-5 w-5" />
            ) : (
              <Bookmark className="h-5 w-5" />
            )}
          </button>
        </div>

        {/* Metadata */}
        <div className="flex flex-wrap gap-2">
          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${levelColors[job.level] ?? "bg-muted text-muted-foreground border-border"}`}>
            {job.level}
          </span>
          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${typeColors[job.type] ?? "bg-muted text-muted-foreground border-border"}`}>
            {job.type}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border font-mono">
            via {job.source}
          </span>
        </div>

        {/* Stack */}
        {job.stack.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider font-mono">Tech Stack</p>
            <div className="flex flex-wrap gap-1.5">
              {job.stack.map((tech) => (
                <span
                  key={tech}
                  className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono bg-primary/5 text-primary border border-primary/15"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Time info */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground border-t pt-4">
          <Clock className="h-3.5 w-3.5" />
          <span>
            Posted {formatDistanceToNow(new Date(job.postedAt), { addSuffix: true })}
            {" · "}
            {format(new Date(job.postedAt), "MMMM d, yyyy")}
          </span>
        </div>

        {/* Description */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider font-mono">About the role</p>
          <div
            className="prose prose-sm prose-invert max-w-none text-foreground/90 leading-relaxed [&>p]:mb-3 [&>ul]:mb-3 [&>ul]:list-disc [&>ul]:pl-5 [&>li]:mb-1 [&>h2]:text-base [&>h2]:font-semibold [&>h2]:mb-2 [&>h3]:text-sm [&>h3]:font-semibold [&>h3]:mb-1"
            dangerouslySetInnerHTML={{ __html: job.description }}
          />
        </div>

        {/* Apply CTA */}
        <div className="border-t pt-6">
          <a
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors px-6 py-2.5 rounded-lg font-medium text-sm"
          >
            Apply for this role
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
