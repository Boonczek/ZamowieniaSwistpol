import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Zamówienia Świstpol",
    short_name: "Świstpol",
    description: "Magazyn i zamówienia tartaku Świstpol.",
    start_url: "/zamowienia",
    display: "standalone",
    background_color: "#f3efe4",
    theme_color: "#161616",
    lang: "pl",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
