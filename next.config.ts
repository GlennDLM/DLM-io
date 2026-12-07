import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Offerte-PDF's: lettertype en merkteken worden van schijf gelezen en moeten mee in de serverbundel
  outputFileTracingIncludes: {
    "/sales/offertes/[id]/pdf": ["./src/fonts/lufga/*.otf", "./public/brand/mark.png"],
    "/o/[token]/pdf": ["./src/fonts/lufga/*.otf", "./public/brand/mark.png"],
  },
};

export default nextConfig;
