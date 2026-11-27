import type { MetadataRoute } from "next";

/** Lets the app be installed on a phone or desktop with the Fitly icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FITLY OS",
    short_name: "FITLY OS",
    description: "Agency Operating System van Fitly Marketing",
    start_url: "/vandaag",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    lang: "nl",
    icons: [
      { src: "/brand/fitly-app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/fitly-app-icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/fitly-app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
