"use client";

import { useEffect } from "react";

/**
 * Fades up every [data-reveal] element as it scrolls into view. Only
 * elements still below the fold when the page opens are hidden first, so
 * nothing on screen blinks, and without JavaScript everything just shows.
 * A [data-reveal-group] reveals its children one after another.
 */
export function RevealOnScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const els = [...document.querySelectorAll<HTMLElement>("[data-reveal], [data-reveal-group]")].filter(
      (el) => el.getBoundingClientRect().top > window.innerHeight * 0.9,
    );
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-revealed");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    for (const el of els) {
      el.classList.add("reveal-waiting");
      io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  return null;
}
