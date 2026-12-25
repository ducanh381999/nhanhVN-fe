/**
 * IBM Plex Sans (interface) and IBM Plex Mono (codes and figures), self-hosted woff2 under
 * SIL OFL 1.1 (see OFL.txt). Releases: @ibm/plex-sans@1.3.6, @ibm/plex-mono@2.5.0.
 * No request to a font service at build or run time (ADR-027 D-1).
 *
 * adjustFontFallback is off so each CSS variable holds only the Plex family name; the width
 * comparison in tests/e2e/fonts.spec.ts relies on that.
 */
import localFont from "next/font/local";

export const plexSans = localFont({
  src: [
    { path: "./IBMPlexSans-Regular.woff2", weight: "400", style: "normal" },
    { path: "./IBMPlexSans-Medium.woff2", weight: "500", style: "normal" },
    { path: "./IBMPlexSans-SemiBold.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-plex-sans",
  display: "swap",
  adjustFontFallback: false,
});

export const plexMono = localFont({
  src: [
    { path: "./IBMPlexMono-Regular.woff2", weight: "400", style: "normal" },
    { path: "./IBMPlexMono-Medium.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
  adjustFontFallback: false,
});
