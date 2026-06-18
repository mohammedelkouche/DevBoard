import React, { useState, useRef, useEffect } from "react";
import { Link } from "wouter";
import { useListJobs, useGetRecentJobs } from "@workspace/api-client-react";
import { useSavedJobs } from "@/hooks/use-saved-jobs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

// ── Constants ────────────────────────────────────────────────────────────────

const POSTED_WITHIN_OPTIONS = [
  { label: "24h", value: 1 },
  { label: "7 days", value: 7 },
  { label: "30 days", value: 30 },
  { label: "2 months", value: 60 },
  { label: "All time", value: 0 },
] as const;

const LEVELS = ["Junior", "Mid", "Senior", "Lead"];
const TYPES = ["Full-time", "Freelance", "Contract", "Internship", "Remote"];
const COUNTRIES = ["Morocco", "France", "Belgium", "Canada", "USA", "Germany", "Remote"];

const STACK_SUGGESTIONS = [
  "JavaScript", "TypeScript", "Python", "Java", "PHP", "C#", "C++", "Go", "Ruby", "Rust",
  "React", "Vue", "Angular", "Next.js", "Node.js", "Laravel", "Symfony", "Django",
  "Spring", "Flutter", "React Native", "Express.js", "NestJS",
  "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Linux",
  "MongoDB", "PostgreSQL", "MySQL", "Redis", "SQL",
  "Machine Learning", "TensorFlow", "PyTorch",
  "Git", "CI/CD", "DevOps",
];

// ── Helpers ──────────────────────────────────────────────────────────────────

function toggle(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
}

// ── Skeleton ─────────────────────────────────────────────────────────────────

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
      </div>
      <div className="flex gap-2 flex-wrap">
        <Skeleton className="h-5 w-12 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>
    </div>
  );
}

// ── JobCard ──────────────────────────────────────────────────────────────────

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
    Internship: "bg-teal-500/10 text-teal-400 border-teal-500/20",
  };

  return (
    <div className="group relative rounded-xl border bg-card hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all duration-200 p-5 flex flex-col gap-3">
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
          onClick={(e) => { e.preventDefault(); onSave(job.id); }}
          className={`shrink-0 p-1.5 rounded-lg transition-all duration-150 ${
            isSaved
              ? "text-primary bg-primary/10"
              : "text-muted-foreground hover:text-primary hover:bg-primary/10"
          }`}
          title={isSaved ? "Unsave job" : "Save job"}
        >
          {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${levelColors[job.level] ?? "bg-muted text-muted-foreground border-border"}`}>
          {job.level}
        </span>
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${typeColors[job.type] ?? "bg-muted text-muted-foreground border-border"}`}>
          {job.type}
        </span>
      </div>

      {job.stack.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {job.stack.slice(0, 5).map((tech) => (
            <span key={tech} className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono bg-muted text-muted-foreground">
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

// ── CheckboxGroup ────────────────────────────────────────────────────────────

interface CheckboxGroupProps {
  label: string;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
}

function CheckboxGroup({ label, options, selected, onChange }: CheckboxGroupProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
          {label}
        </span>
        {selected.length > 0 && (
          <button
            onClick={() => onChange([])}
            className="text-xs text-primary hover:text-primary/70 transition-colors"
          >
            Clear
          </button>
        )}
      </div>
      <div className="space-y-1.5">
        {options.map((opt) => {
          const checked = selected.includes(opt);
          return (
            <label
              key={opt}
              className="flex items-center gap-2 cursor-pointer group/item select-none"
            >
              <div
                className={`h-4 w-4 rounded border flex items-center justify-center transition-colors shrink-0 ${
                  checked
                    ? "bg-primary border-primary"
                    : "border-border bg-card group-hover/item:border-primary/50"
                }`}
                onClick={() => onChange(toggle(selected, opt))}
              >
                {checked && (
                  <svg className="h-2.5 w-2.5 text-primary-foreground" viewBox="0 0 10 10" fill="none">
                    <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
              <span
                className={`text-sm transition-colors ${checked ? "text-foreground font-medium" : "text-muted-foreground group-hover/item:text-foreground"}`}
                onClick={() => onChange(toggle(selected, opt))}
              >
                {opt}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

// ── StackInput ───────────────────────────────────────────────────────────────

interface StackInputProps {
  stacks: string[];
  onChange: (next: string[]) => void;
}

function StackInput({ stacks, onChange }: StackInputProps) {
  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = (
    input.length > 0
      ? STACK_SUGGESTIONS.filter(
          (s) => s.toLowerCase().includes(input.toLowerCase()) && !stacks.includes(s)
        )
      : STACK_SUGGESTIONS.filter((s) => !stacks.includes(s)).slice(0, 10)
  ).slice(0, 8);

  function addStack(tech: string) {
    if (!stacks.includes(tech)) {
      onChange([...stacks, tech]);
    }
    setInput("");
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && filtered.length > 0 && filtered[0]) {
      e.preventDefault();
      addStack(filtered[0]);
    } else if (e.key === "Backspace" && input === "" && stacks.length > 0) {
      onChange(stacks.slice(0, -1));
    }
  }

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={containerRef} className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
          Stack
        </span>
        {stacks.length > 0 && (
          <button
            onClick={() => onChange([])}
            className="text-xs text-primary hover:text-primary/70 transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {/* Chips + input */}
      <div
        className="min-h-[38px] w-full rounded-lg border border-border bg-card px-2 py-1.5 flex flex-wrap gap-1.5 cursor-text focus-within:border-primary/60 focus-within:ring-1 focus-within:ring-primary/20 transition-all"
        onClick={() => inputRef.current?.focus()}
      >
        {stacks.map((tech) => (
          <span
            key={tech}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-medium bg-primary/15 text-primary border border-primary/25"
          >
            {tech}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onChange(stacks.filter((s) => s !== tech)); }}
              className="hover:text-primary/60 transition-colors leading-none"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKeyDown}
          placeholder={stacks.length === 0 ? "type to add..." : ""}
          className="flex-1 min-w-[80px] bg-transparent text-sm text-foreground placeholder:text-muted-foreground/50 outline-none font-mono"
        />
      </div>

      {/* Suggestions */}
      {focused && filtered.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <span className="text-xs text-muted-foreground/60 self-center font-mono">suggestions:</span>
          {filtered.map((tech) => (
            <button
              key={tech}
              type="button"
              onMouseDown={(e) => { e.preventDefault(); addStack(tech); }}
              className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono bg-muted hover:bg-primary/15 hover:text-primary text-muted-foreground transition-colors border border-border hover:border-primary/25"
            >
              {tech}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Home ─────────────────────────────────────────────────────────────────────

export function Home() {
  const [search, setSearch] = useState("");
  const [postedWithin, setPostedWithin] = useState(7);
  const [levels, setLevels] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [countries, setCountries] = useState<string[]>([]);
  const [stacks, setStacks] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { saveJob, isSaved } = useSavedJobs();

  const activeFilterCount =
    (search ? 1 : 0) +
    (postedWithin !== 7 ? 1 : 0) +
    levels.length +
    types.length +
    countries.length +
    stacks.length;

  const hasFilters = activeFilterCount > 0;
  const showRecent = !search && levels.length === 0 && types.length === 0 && countries.length === 0 && stacks.length === 0 && postedWithin === 7;

  const { data: jobsData, isLoading: isLoadingJobs } = useListJobs({
    search: search || undefined,
    country: countries.length > 0 ? countries.join(",") : undefined,
    level: levels.length > 0 ? levels.join(",") : undefined,
    type: types.length > 0 ? types.join(",") : undefined,
    stack: stacks.length > 0 ? stacks.join(",") : undefined,
    postedWithin: postedWithin > 0 ? postedWithin : undefined,
    page,
    limit: 18,
  });

  const { data: recentJobs, isLoading: isLoadingRecent } = useGetRecentJobs();

  function clearFilters() {
    setSearch("");
    setPostedWithin(7);
    setLevels([]);
    setTypes([]);
    setCountries([]);
    setStacks([]);
    setPage(1);
  }

  function handleChange(fn: () => void) {
    fn();
    setPage(1);
  }

  return (
    <div className="space-y-6">
      {/* Hero */}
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
          onChange={(e) => handleChange(() => setSearch(e.target.value))}
          className="pl-9 h-11 font-mono bg-card"
        />
      </div>

      {/* Filter panel */}
      <div className="rounded-xl border bg-card overflow-hidden">
        {/* Mobile toggle header */}
        <div className="flex items-center justify-between px-4 py-3 sm:hidden border-b border-border/50">
          <button
            onClick={() => setFiltersOpen((v) => !v)}
            className="flex items-center gap-2 text-sm font-medium text-foreground"
          >
            <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
            <span>
              Filters
              {activeFilterCount > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full text-xs font-bold bg-primary text-primary-foreground">
                  {activeFilterCount}
                </span>
              )}
            </span>
            {filtersOpen ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
          </button>
          {hasFilters && (
            <button onClick={clearFilters} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
              <X className="h-3 w-3" /> Clear all
            </button>
          )}
        </div>

        {/* Filter body — always visible on desktop, toggled on mobile */}
        <div className={`${filtersOpen ? "block" : "hidden"} sm:block p-4 space-y-5`}>

          {/* Row 1: Posted within / Level / Type */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {/* Posted within */}
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
                Posted within
              </span>
              <div className="space-y-1.5">
                {POSTED_WITHIN_OPTIONS.map((opt) => {
                  const active = postedWithin === opt.value;
                  return (
                    <label key={opt.value} className="flex items-center gap-2 cursor-pointer group/radio select-none">
                      <div
                        className={`h-4 w-4 rounded-full border-2 flex items-center justify-center transition-colors shrink-0 ${
                          active ? "border-primary" : "border-border group-hover/radio:border-primary/50"
                        }`}
                        onClick={() => handleChange(() => setPostedWithin(opt.value))}
                      >
                        {active && <div className="h-2 w-2 rounded-full bg-primary" />}
                      </div>
                      <span
                        className={`text-sm transition-colors ${active ? "text-foreground font-medium" : "text-muted-foreground group-hover/radio:text-foreground"}`}
                        onClick={() => handleChange(() => setPostedWithin(opt.value))}
                      >
                        {opt.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Level */}
            <CheckboxGroup
              label="Level"
              options={LEVELS}
              selected={levels}
              onChange={(next) => handleChange(() => setLevels(next))}
            />

            {/* Type */}
            <CheckboxGroup
              label="Job Type"
              options={TYPES}
              selected={types}
              onChange={(next) => handleChange(() => setTypes(next))}
            />
          </div>

          {/* Row 2: Country */}
          <div className="border-t border-border/50 pt-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
                  Country
                </span>
                {countries.length > 0 && (
                  <button
                    onClick={() => handleChange(() => setCountries([]))}
                    className="text-xs text-primary hover:text-primary/70 transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                {COUNTRIES.map((c) => {
                  const checked = countries.includes(c);
                  return (
                    <label key={c} className="flex items-center gap-2 cursor-pointer group/item select-none">
                      <div
                        className={`h-4 w-4 rounded border flex items-center justify-center transition-colors shrink-0 ${
                          checked ? "bg-primary border-primary" : "border-border bg-card group-hover/item:border-primary/50"
                        }`}
                        onClick={() => handleChange(() => setCountries(toggle(countries, c)))}
                      >
                        {checked && (
                          <svg className="h-2.5 w-2.5 text-primary-foreground" viewBox="0 0 10 10" fill="none">
                            <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </div>
                      <span
                        className={`text-sm transition-colors ${checked ? "text-foreground font-medium" : "text-muted-foreground group-hover/item:text-foreground"}`}
                        onClick={() => handleChange(() => setCountries(toggle(countries, c)))}
                      >
                        {c}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 3: Stack */}
          <div className="border-t border-border/50 pt-4">
            <StackInput
              stacks={stacks}
              onChange={(next) => handleChange(() => setStacks(next))}
            />
          </div>

          {/* Clear all — desktop */}
          {hasFilters && (
            <div className="border-t border-border/50 pt-3 hidden sm:flex justify-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-8 gap-1.5 text-muted-foreground hover:text-foreground text-xs"
              >
                <X className="h-3.5 w-3.5" />
                Clear all filters
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Recent Jobs — only when no filters active */}
      {showRecent && (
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
            {isLoadingJobs
              ? "Loading..."
              : `${jobsData?.total ?? 0} job${(jobsData?.total ?? 0) !== 1 ? "s" : ""} found`}
          </h2>
          {/* Desktop filter badge */}
          {activeFilterCount > 0 && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
              <SlidersHorizontal className="h-3 w-3" />
              {activeFilterCount} filter{activeFilterCount !== 1 ? "s" : ""} active
            </span>
          )}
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
              Try widening your filters — remember, more selections = more results (OR logic).
            </p>
            <Button variant="outline" size="sm" onClick={clearFilters} className="mt-4">
              Clear all filters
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
