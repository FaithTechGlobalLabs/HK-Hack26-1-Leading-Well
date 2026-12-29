import localFont from "next/font/local";

export const display = localFont({
  src: [{ path: "./fonts/outfit-latin-var.woff2", style: "normal" }],
  variable: "--font-outfit",
  display: "swap",
});

export const body = localFont({
  src: [{ path: "./fonts/rubik-latin-var.woff2", style: "normal" }],
  variable: "--font-rubik",
  display: "swap",
});
