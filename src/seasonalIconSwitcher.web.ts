import { seasonalIconFor } from "./seasonalIcon";

/**
 * Points the browser tab icon, the "Add to Home Screen" icon and the install
 * manifest at the current season. scripts/prepare-iphone-pwa.mjs publishes
 * the files and writes the official icon into the page as the fallback.
 */
export function startSeasonalIcon(): void {
  applySeasonalIcon();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") applySeasonalIcon();
  });
}

function applySeasonalIcon(): void {
  const icon = seasonalIconFor(new Date());
  setHref('link[rel="icon"]', `/icons/seasonal/${icon}.png`);
  setHref('link[rel="apple-touch-icon"]', `/icons/seasonal/${icon}.png`);
  setHref('link[rel="manifest"]', `/icons/seasonal/${icon}.webmanifest`);
}

function setHref(selector: string, href: string): void {
  const link = document.querySelector<HTMLLinkElement>(selector);
  if (link && link.getAttribute("href") !== href) link.setAttribute("href", href);
}
