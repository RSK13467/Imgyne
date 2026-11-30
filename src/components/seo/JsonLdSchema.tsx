export function JsonLdSchema() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Imgyne",
    applicationCategory: "DesignApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires HTML5 Canvas, WebAssembly, and modern browser support.",
    url: "https://imgyne.pages.dev/",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    description:
      "Browser-based pattern, mosaic, cross-stitch, dot-to-dot, and line-art studio with local processing.",
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
