import { Hero } from "@/components/site/hero";
import { ProductMock } from "@/components/site/product-mock";
import { BuiltOn } from "@/components/site/sections/built-on";
import { FinalCta } from "@/components/site/sections/final-cta";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";

// Scaffold: Agent B rewrites every section with Fides content (BUILD-PLAN B2).
export default function Home() {
  return (
    <>
      <SiteNav />
      <main>
        <Hero>
          <ProductMock />
        </Hero>
        <BuiltOn />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
