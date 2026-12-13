import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** `path` as a URL on `origin`, or `fallback` when it would lead anywhere else. */
export function sameOriginUrl(path: string | null, origin: string, fallback: string): URL {
  if (path?.startsWith("/") && URL.canParse(path, origin)) {
    const url = new URL(path, origin);
    if (url.origin === origin) return url;
  }
  return new URL(fallback, origin);
}
