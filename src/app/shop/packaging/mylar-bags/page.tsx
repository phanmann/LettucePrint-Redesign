'use client'

import OrderShortcut from '@/components/shop/OrderShortcut'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import Link from 'next/link'
import Button from '@/components/ui/Button'
import CustomPackagingHeroForm from '@/components/quote/CustomPackagingHeroForm'
import CollectionGallery from '@/components/shop/CollectionGallery'

export default function MylarBagsPage() {
  return (
    <>
      <Navbar />
      <main className="product-quote-layout">
        <section className="product-quote-hero bg-white pb-20 pt-[calc(72px+4rem)] border-b border-gray-100">
          <div className="product-quote-hero-grid mx-auto grid max-w-7xl grid-cols-1 gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start lg:gap-16 lg:px-8">
            <div className="product-quote-intro">
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-lp-green">Boxes & Packaging</p>
              <h1 className="text-display max-w-2xl font-semibold text-gray-900">Custom Mylar Bags</h1>
              <p className="text-body-lg mt-6 max-w-xl text-gray-500">Custom-printed packaging for cannabis brands, food products, supplements, and specialty retail. Shop 4 × 5 in. eighth-size standard bags online; request a quote for other sizes and specialty finishes.</p>
              <CollectionGallery
                label="Custom Mylar Bags"
                sources={['/shop/packaging/mylar-bags', '/shop/packaging/mylar-bags/standard', '/shop/packaging/mylar-bags/die-cut']}
              />
            </div>
            <div data-mobile-order-module role="region" aria-label="Request quote" tabIndex={-1} className="product-order-panel product-order-target product-quote-panel"><CustomPackagingHeroForm quoteType="mylar-bags" /></div>
          </div>
        </section>

        <section className="py-16 bg-white border-t border-gray-100">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-h2 font-semibold text-gray-900 mb-4">Need compliance packaging?</h2>
            <p className="text-body text-gray-500 mb-8">We understand cannabis compliance requirements. Tell us your state and product type and we&apos;ll make sure your bags meet the rules.</p>
            <Link href="/get-quote"><Button size="lg">Talk to Us</Button></Link>
          </div>
        </section>
      </main>
      <OrderShortcut label="Request quote" /><Footer />
    </>
  )
}
