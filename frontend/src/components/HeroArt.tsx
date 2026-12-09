import { ProductArt } from "./ProductArt";

/**
 * The welcome illustration: a few Glowwy products grouped on a soft blush oval,
 * standing in for the product photo of the design.
 */
export function HeroArt({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`relative aspect-[5/4] ${className}`}>
      <div className="absolute inset-x-[6%] bottom-[4%] top-[14%] rounded-[50%] bg-linear-to-br from-blush-200 via-coral-100 to-leaf-100 blur-[2px]" />
      <div className="absolute left-[8%] top-[22%] w-[34%] -rotate-6 overflow-hidden rounded-[2rem] shadow-xl shadow-blush-900/15 ring-4 ring-white">
        <ProductArt id={0} category="Serum" name="Barrier Repair Serum" className="block aspect-[3/4] w-full" />
      </div>
      <div className="absolute left-[33%] top-[6%] z-10 w-[36%] overflow-hidden rounded-[2rem] shadow-2xl shadow-blush-900/20 ring-4 ring-white">
        <ProductArt id={2} category="Cleanser" name="Calm Cloud Cleanser" className="block aspect-[3/4] w-full" />
      </div>
      <div className="absolute right-[6%] top-[26%] w-[32%] rotate-6 overflow-hidden rounded-[2rem] shadow-xl shadow-blush-900/15 ring-4 ring-white">
        <ProductArt id={1} category="Moisturizer" name="Cloud Gel Cream" className="block aspect-[3/4] w-full" />
      </div>
      <div className="absolute bottom-[6%] left-[18%] z-20 rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-cream-800 shadow-lg">
        <span className="text-coral-500">★</span> 4.8 · Gentle pick
      </div>
    </div>
  );
}
