export function JsonLdSchema() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Imgyne | Image Processing Engine - Client-side",
    alternateName: "Imgyne",
    applicationCategory: "DesignApplication",
    operatingSystem: "Any",
    author: {
      "@type": "Person",
      name: "MD. Raiyan Sazid Khan",
    },
    browserRequirements: "Requires HTML5 Canvas, WebAssembly, and modern browser support.",
    url: "https://imgyne.pages.dev/",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    description:
      "Local-first client-side image processing engine for paint-by-number templates, geometric mosaics, cross-stitch charts, dot-to-dot sheets, and clean line art.",
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
