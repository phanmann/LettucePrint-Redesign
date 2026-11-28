import type { Metadata } from 'next'
import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { ArrowRight } from 'lucide-react'
import ProductPreviewImage from '@/components/shop/ProductPreviewImage'

export const metadata: Metadata = {
  title: 'Marketing Materials Printing',
  description: 'Business cards, postcards, brochures, flyers, posters, and booklets printed by Lettuce Print in Brooklyn.',
  alternates: { canonical: 'https://lettuceprint.com/shop/marketing-materials' },
}

const products = [
      {
        name: 'Business Cards',
        href: '/shop/marketing-materials/business-cards',
        imagePath: '/shop/marketing-materials/business-cards/standard',
        features: ['Standard & premium stock', 'Soft touch & gloss options', 'Spot UV available', 'Fast turnaround'],
      },
      {
        name: 'Flyers & Posters',
        href: '/shop/marketing-materials/flyers',
        imagePath: '/shop/marketing-materials/flyers/half-page',
        features: ['Flyers and standard posters', 'Sizes from 5.5×8.5 to 24×36', 'Full-color printing', 'Fast turnaround'],
      },
      {
        name: 'Postcards',
        href: '/shop/marketing-materials/postcards',
        imagePath: '/shop/marketing-materials/postcards/standard',
        features: ['Standard & premium stock', 'Single or double-sided', 'Rounded corners available', 'Great for direct mail'],
      },
      {
        name: 'Brochures & Booklets',
        href: '/shop/marketing-materials/brochures',
        imagePath: '/shop/marketing-materials/brochures/tri-fold-letter',
        features: ['Tri-fold & bi-fold brochures', 'Saddle-stitch & perfect bound booklets', 'Uncoated & soft touch options', 'Custom sizes'],
      },
    ]

export default function MarketingMaterialsPage() {
  return <>
    <Navbar />
    <main className="pt-[72px]">
      <section className="border-b border-gray-100 bg-white pt-14 pb-8 sm:pt-16 sm:pb-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-lp-green">Marketing Materials</p>
          <h1 className="mb-5 max-w-3xl text-display font-semibold text-gray-900">Print pieces that make the handoff feel premium.</h1>
          <p className="max-w-2xl text-body-lg text-gray-500">Cards, mailers, flyers, posters, brochures, and booklets — built for launches, events, retail, sales teams, and client leave-behinds.</p>
        </div>
      </section>
      <section className="py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-3 gap-5">
          {products.map(product => (
            <Link key={product.href} href={product.href} className="group flex flex-col focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lp-green bg-white border border-gray-100 rounded-card p-7 min-w-0 shadow-card hover:shadow-card-hover hover:-translate-y-1 transition-all">
              <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-gray-50 mb-6">
                <ProductPreviewImage
                  productPath={product.imagePath}
                  alt={product.name}
                  sizes="(min-width: 1280px) 344px, (min-width: 768px) calc((100vw - 240px) / 3), (min-width: 640px) calc(100vw - 106px), calc(100vw - 90px)"
                  className="object-cover"
                />
              </div>
              <h2 className="text-h3 font-semibold text-gray-900 mb-3">{product.name}</h2>
              <ul className="space-y-2 mb-6">
                {product.features.map(feature => (
                  <li key={feature} className="text-small text-gray-600">{feature}</li>
                ))}
              </ul>
              <span className="mt-auto inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-lp-green">View options <ArrowRight size={13} /></span>
            </Link>
          ))}
        </div>
      </section>
    </main>
    <Footer />
  </>
}
