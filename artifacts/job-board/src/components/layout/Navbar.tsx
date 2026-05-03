import React from "react";
import { Link, useLocation } from "wouter";
import { Terminal, Bookmark, BarChart3, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { Button } from "@/components/ui/button";

export function Navbar() {
  const [location] = useLocation();
  const { theme, setTheme } = useTheme();

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto max-w-7xl flex h-14 items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6 md:gap-10">
          <Link href="/" className="flex items-center gap-2 text-primary font-mono font-bold text-lg hover:text-primary/90 transition-colors">
            <Terminal className="h-5 w-5" />
            <span>DevBoard</span>
          </Link>
          <nav className="hidden md:flex gap-6">
            <Link 
              href="/" 
              className={`text-sm font-medium transition-colors hover:text-primary ${location === "/" ? "text-foreground" : "text-muted-foreground"}`}
            >
              Browse
            </Link>
            <Link 
              href="/saved" 
              className={`text-sm font-medium transition-colors hover:text-primary ${location === "/saved" ? "text-foreground" : "text-muted-foreground"}`}
            >
              Saved
            </Link>
            <Link 
              href="/stats" 
              className={`text-sm font-medium transition-colors hover:text-primary ${location === "/stats" ? "text-foreground" : "text-muted-foreground"}`}
            >
              Stats
            </Link>
          </nav>
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            title="Toggle theme"
            className="text-muted-foreground hover:text-foreground"
          >
            <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
            <span className="sr-only">Toggle theme</span>
          </Button>

          {/* Mobile nav icons */}
          <div className="flex md:hidden items-center gap-1">
            <Button variant="ghost" size="icon" asChild className={location === "/saved" ? "text-foreground" : "text-muted-foreground"}>
              <Link href="/saved">
                <Bookmark className="h-5 w-5" />
                <span className="sr-only">Saved</span>
              </Link>
            </Button>
            <Button variant="ghost" size="icon" asChild className={location === "/stats" ? "text-foreground" : "text-muted-foreground"}>
              <Link href="/stats">
                <BarChart3 className="h-5 w-5" />
                <span className="sr-only">Stats</span>
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
