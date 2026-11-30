/** Remounts on every shop navigation (/s, /pay, /o): a 200 ms fade, plus an 8 px rise unless motion is reduced.
 *  Plain CSS (tw-animate-css), so it plays on the server-rendered page without waiting for hydration. */
export default function ShopTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-in duration-200 ease-out fade-in motion-safe:slide-in-from-bottom-2">{children}</div>;
}
