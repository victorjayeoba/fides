import { Hero } from "@/components/site/hero";
import { ProductMock } from "@/components/site/product-mock";
import { BuiltOn } from "@/components/site/sections/built-on";
import { Developers } from "@/components/site/sections/developers";
import { Features } from "@/components/site/sections/features";
import { FinalCta } from "@/components/site/sections/final-cta";
import { HowItWorks } from "@/components/site/sections/how-it-works";
import { Problem } from "@/components/site/sections/problem";
import { Receipts } from "@/components/site/sections/receipts";
import { WhyQie } from "@/components/site/sections/why-qie";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";

export default function Home() {
  return (
    <>
      <SiteNav />
      <main>
        <Hero>
          <ProductMock />
        </Hero>
        <BuiltOn />
        <Problem />
        <HowItWorks />
        <Features />
        <Receipts />
        <WhyQie />
        <Developers />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
