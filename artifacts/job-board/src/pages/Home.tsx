import React, { useState } from "react";
import { Link } from "wouter";
import { useListJobs, useGetRecentJobs } from "@workspace/api-client-react";
import { useSavedJobs } from "@/hooks/use-saved-jobs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Bookmark,
  BookmarkCheck,
  Search,
  X,
  MapPin,
  Building2,
  Clock,
  ExternalLink,
  Zap,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const COUNTRIES = ["Morocco", "France", "Belgium", "Canada", "USA", "Germany", "Europe", "Remote"];
const LEVELS = ["Junior", "Mid", "Senior", "Lead"];
const TYPES = ["Full-time", "Freelance", "Contract", "Remote"];
const STACKS = ["React", "Node.js", "Python", "TypeScript", "Java", "Go", "Rust", "Vue.js", "Angular", "Docker", "Kubernetes", "AWS", "PostgreSQL"];

function JobCardSkeleton() {
  return (
    <div className="rounded-xl border bg-card p-5 space-y-3 animate-pulse">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2 flex-1">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <Skeleton className="h-8 w-8 rounded-full shrink-0" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>
      <div className="flex gap-2 flex-wrap">
        <Skeleton className="h-5 w-12 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>
    </div>
  );
}

interface JobCardProps {
  job: {
    id: number;
    title: string;
    company: string;
    location: string;
    level: string;
    type: string;
    stack: string[];
    postedAt: string;
    applyUrl: string;
  };
  isSaved: boolean;
  onSave: (id: number) => void;
}

function JobCard({ job, isSaved, onSave }: JobCardProps) {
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

        {/* Save button */}
        <button
          onClick={(e) => {
            e.preventDefault();
            onSave(job.id);
          }}
          className={`shrink-0 p-1.5 rounded-lg transition-all duration-150 ${
            isSaved
              ? "text-primary bg-primary/10"
              : "text-muted-foreground hover:text-primary hover:bg-primary/10"
          }`}
          title={isSaved ? "Unsave job" : "Save job"}
        >
          {isSaved ? (
            <BookmarkCheck className="h-4 w-4" />
          ) : (
            <Bookmark className="h-4 w-4" />
          )}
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
          {job.stack.length > 5 && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono bg-muted text-muted-foreground/60">
              +{job.stack.length - 5}
            </span>
          )}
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

export function Home() {
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("");
  const [stack, setStack] = useState("");
  const [level, setLevel] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const { saveJob, isSaved } = useSavedJobs();

  const hasFilters = search || country || stack || level || type;

  const { data: jobsData, isLoading: isLoadingJobs } = useListJobs({
    search: search || undefined,
    country: country || undefined,
    stack: stack || undefined,
    level: level || undefined,
    type: type || undefined,
    page,
    limit: 18,
  });

  const { data: recentJobs, isLoading: isLoadingRecent } = useGetRecentJobs();

  function clearFilters() {
    setSearch("");
    setCountry("");
    setStack("");
    setLevel("");
    setType("");
    setPage(1);
  }

  function handleFilterChange(setter: (v: string) => void) {
    return (v: string) => {
      setter(v === "all" ? "" : v);
      setPage(1);
    };
  }

  return (
    <div className="space-y-8">
      {/* Hero / Search area */}
      <div className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight font-mono">
            <span className="text-primary">{">"}</span> Find your next role
          </h1>
          <p className="text-muted-foreground">
            Aggregating top software engineering positions worldwide.
          </p>
        </div>

        {/* Search bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search jobs, companies, technologies..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9 h-11 font-mono bg-card"
          />
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap gap-2 items-center">
          <Select value={country || "all"} onValueChange={handleFilterChange(setCountry)}>
            <SelectTrigger className="w-[140px] h-9 bg-card text-sm">
              <SelectValue placeholder="Country" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Countries</SelectItem>
              {COUNTRIES.map((c) => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={stack || "all"} onValueChange={handleFilterChange(setStack)}>
            <SelectTrigger className="w-[140px] h-9 bg-card text-sm">
              <SelectValue placeholder="Stack" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stacks</SelectItem>
              {STACKS.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={level || "all"} onValueChange={handleFilterChange(setLevel)}>
            <SelectTrigger className="w-[120px] h-9 bg-card text-sm">
              <SelectValue placeholder="Level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Levels</SelectItem>
              {LEVELS.map((l) => (
                <SelectItem key={l} value={l}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={type || "all"} onValueChange={handleFilterChange(setType)}>
            <SelectTrigger className="w-[130px] h-9 bg-card text-sm">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {TYPES.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-9 gap-1.5 text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {/* Recent Jobs section — hidden when filters are active */}
      {!hasFilters && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-yellow-400" />
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider font-mono">Latest</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {isLoadingRecent
              ? Array.from({ length: 3 }).map((_, i) => <JobCardSkeleton key={i} />)
              : (recentJobs ?? []).slice(0, 3).map((job) => (
                  <JobCard key={job.id} job={job} isSaved={isSaved(job.id)} onSave={saveJob} />
                ))}
          </div>
        </div>
      )}

      {/* Main job listing */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider font-mono">
            {isLoadingJobs ? "Loading..." : `${jobsData?.total ?? 0} Jobs`}
          </h2>
          {jobsData && jobsData.totalPages > 1 && (
            <span className="text-xs text-muted-foreground font-mono">
              Page {jobsData.page} of {jobsData.totalPages}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {isLoadingJobs
            ? Array.from({ length: 9 }).map((_, i) => <JobCardSkeleton key={i} />)
            : (jobsData?.jobs ?? []).map((job) => (
                <JobCard key={job.id} job={job} isSaved={isSaved(job.id)} onSave={saveJob} />
              ))}
        </div>

        {/* Empty state */}
        {!isLoadingJobs && (jobsData?.jobs ?? []).length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Search className="h-7 w-7 text-muted-foreground" />
            </div>
            <h3 className="font-semibold text-foreground mb-1">No jobs found</h3>
            <p className="text-sm text-muted-foreground max-w-xs">
              Try adjusting your filters or clearing them to see all available positions.
            </p>
            <Button variant="outline" size="sm" onClick={clearFilters} className="mt-4">
              Clear filters
            </Button>
          </div>
        )}

        {/* Pagination */}
        {jobsData && jobsData.totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="h-8 px-3 font-mono text-xs"
            >
              Prev
            </Button>

            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(jobsData.totalPages, 7) }, (_, i) => {
                const p = i + 1;
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`h-8 w-8 rounded-lg text-xs font-mono font-medium transition-all ${
                      p === page
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(jobsData.totalPages, p + 1))}
              disabled={page >= jobsData.totalPages}
              className="h-8 px-3 font-mono text-xs"
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
