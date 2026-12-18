"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

const navLinks = [
  { href: "/#about", label: "About" },
  { href: "/photography", label: "Photography" },
];

export function Header() {
  const pathname = usePathname();
  // When Vercel regenerates the cached home page (ISR), it renders it with the
  // pathname "/index" rather than "/". Treat both as home, or the cached HTML
  // ships the scrolled-state header and hydration never corrects it.
  const isHome = pathname === "/" || pathname === "/index";
  // Over the home page splash the bar is transparent with white text;
  // once scrolled past it (or on any other page) it gets its normal background.
  const [overHero, setOverHero] = useState(isHome);

  useEffect(() => {
    if (!isHome) {
      setOverHero(false);
      return;
    }

    const handleScroll = () => {
      setOverHero(window.scrollY <= 50);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isHome]);

  const toggleClass = overHero
    ? "text-white/90 hover:bg-white/10 hover:text-white"
    : "text-muted-foreground hover:bg-muted hover:text-foreground";

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-40 border-b transition-colors duration-300",
        overHero
          ? "border-transparent bg-transparent text-white"
          : "border-border bg-background/80 text-foreground backdrop-blur-sm"
      )}
    >
      <nav className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Clay Kaufmann
        </Link>

        {/* Desktop nav — CSS-only responsive, no hydration flash */}
        <ul className="hidden md:flex items-center gap-6">
          {navLinks.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className={cn(
                  "text-sm transition-colors",
                  overHero
                    ? "text-white/90 hover:text-white"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {link.label}
              </Link>
            </li>
          ))}
          <li>
            <ThemeToggle className={toggleClass} />
          </li>
        </ul>

        {/* Mobile hamburger — CSS-only hide on desktop */}
        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle className={toggleClass} />
          <Sheet>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Open menu"
                  className={cn(
                    overHero && "text-white hover:bg-white/10 hover:text-white"
                  )}
                />
              }
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="right" className="w-64">
              <SheetHeader>
                <SheetTitle>Navigation</SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-4 px-4">
                {navLinks.map((link) => (
                  <SheetClose
                    key={link.href}
                    render={
                      <Link
                        href={link.href}
                        className="text-base text-foreground hover:text-primary transition-colors"
                      />
                    }
                  >
                    {link.label}
                  </SheetClose>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
