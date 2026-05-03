import React from "react";
import { Navbar } from "./Navbar";

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-[100dvh] flex-col bg-background selection:bg-primary/30">
      <Navbar />
      <main className="flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-7xl">
        {children}
      </main>
      <footer className="border-t py-6 md:py-0">
        <div className="container mx-auto max-w-7xl flex flex-col items-center justify-between gap-4 md:h-16 md:flex-row px-4 sm:px-6 lg:px-8">
          <p className="text-sm leading-loose text-muted-foreground text-center md:text-left">
            Built for developers. Aggregating top engineering roles worldwide.
          </p>
          <div className="flex items-center gap-4 text-sm text-muted-foreground font-mono">
             <span>{new Date().getFullYear()} © DevBoard</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
