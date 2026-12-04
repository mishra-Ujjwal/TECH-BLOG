import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

// /search is kept out of the index by its own noindex tag. It is not blocked
// here, because a blocked page cannot be crawled, so the noindex would never
// be seen and the URL could still be indexed from links.
const disallow = ["/api/", "/studio"];

/**
 * Search and AI answer engines we want reading the site. A crawler that matches a
 * named group ignores the "*" group, so each one carries the same disallow list.
 */
const namedCrawlers = [
  "Googlebot",
  "Googlebot-Image",
  "Google-Extended",
  "Bingbot",
  "Applebot",
  "Applebot-Extended",
  "DuckDuckBot",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: namedCrawlers, allow: "/", disallow },
      { userAgent: "*", allow: "/", disallow },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
