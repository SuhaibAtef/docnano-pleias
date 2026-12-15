import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/app/", "/docs/"].map(route => ({
    url: `https://suhaibatef.github.io/docnano-pleias${route}`,
  }));
}
