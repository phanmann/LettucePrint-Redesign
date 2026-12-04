'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import ProductPreviewImage from '@/components/shop/ProductPreviewImage'
import { getRelatedProducts } from '@/lib/related-products'

export default function RelatedProducts({ currentPath, preferred = [] }: { currentPath: string; preferred?: string[] }) {
  const track = useRef<HTMLDivElement>(null)
  const scroll = (direction: number) => {
    const el = track.current
    if (el) el.scrollBy({ left: direction * el.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const products = getRelatedProducts(currentPath, preferred)
  const productKey = products.map((product) => product.href).join('|')
  const [canScrollPrevious, setCanScrollPrevious] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)

  useEffect(() => {
    const el = track.current
    if (!el) return
    const updateBoundaries = () => {
      // Allow for fractional pixels at snap points and responsive widths.
      setCanScrollPrevious(el.scrollLeft > 1)
      setCanScrollNext(el.scrollWidth - el.clientWidth - el.scrollLeft > 1)
    }
    const observer = new ResizeObserver(updateBoundaries)
    observer.observe(el)
    for (const child of el.children) observer.observe(child)
    el.addEventListener('scroll', updateBoundaries, { passive: true })
    window.addEventListener('resize', updateBoundaries)
    updateBoundaries()
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', updateBoundaries)
      window.removeEventListener('resize', updateBoundaries)
    }
  }, [productKey])

  return <section aria-label="You might also want" className="mt-20 pt-12 border-t border-gray-100">
    <h2 className="text-h2 font-semibold text-gray-900 mb-8">You might also want</h2>
    <div className="relative px-4 sm:px-6">
      <button type="button" aria-label="Previous recommended products" disabled={!canScrollPrevious} onClick={() => scroll(-1)} className="absolute -left-3 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-gray-300 bg-white text-lp-green focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-35 disabled:text-gray-400"><ArrowRight size={18} className="rotate-180" /></button>
      <div ref={track} tabIndex={0} aria-label="Recommended products" className="flex gap-3 lg:gap-6 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {products.map((product) => (
            <Link
              key={product.href}
              href={product.href}
              className="group min-w-0 shrink-0 basis-[calc((100%-12px)/2)] lg:basis-[calc((100%-72px)/4)] snap-start bg-white rounded-card shadow-card border border-gray-100 overflow-hidden flex flex-col motion-safe:hover:-translate-y-1 hover:shadow-lg transition-all duration-300"
            >
              <div className="relative h-32 sm:h-48 lg:h-52 w-full overflow-hidden bg-gray-100">
                <ProductPreviewImage
                  productPath={product.href}
                  alt={product.name}
                  className="motion-safe:group-hover:scale-105 transition-transform duration-500"
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 25vw"
                />
                <span className="absolute top-3 left-3 bg-lp-green text-white text-[9px] sm:text-[10px] font-bold uppercase tracking-widest px-2 sm:px-3 py-1 sm:py-1.5 rounded-full">
                  {product.badge}
                </span>
              </div>

              <div className="p-2.5 sm:p-5 flex flex-col flex-1">
                <h3 className="text-base sm:text-[20px] sm:leading-[1.1] leading-tight font-semibold text-gray-900 mb-3 group-hover:text-lp-green transition-colors">
                  {product.name}
                </h3>
                <p className="text-small text-gray-600 leading-relaxed mb-5">
                  {product.description}
                </p>

                <ul className="space-y-1.5 sm:space-y-2 mb-4 sm:mb-6 flex-1">
                  {product.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-xs text-gray-600">
                      <span className="w-1.5 h-1.5 rounded-full bg-lp-green flex-shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>

                <div className="inline-flex w-full items-center justify-center gap-1.5 sm:gap-2 rounded-full border-2 border-lp-green bg-white px-1 sm:px-3 py-3 sm:py-3.5 text-[10px] sm:text-small font-semibold uppercase tracking-wider text-lp-green transition-all duration-200 group-hover:bg-lp-green group-hover:text-white">
                  Shop Product <ArrowRight size={14} />
                </div>
              </div>
            </Link>
          ))}
      </div>
      <button type="button" aria-label="Next recommended products" disabled={!canScrollNext} onClick={() => scroll(1)} className="absolute -right-3 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-gray-300 bg-white text-lp-green focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-35 disabled:text-gray-400"><ArrowRight size={18} /></button>
    </div>
  </section>
}
