import type { MetadataRoute } from "next";

/** Gives Android phones the name and icon when Salment is added to the home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Salment",
    short_name: "Salment",
    start_url: "/",
    display: "browser",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
