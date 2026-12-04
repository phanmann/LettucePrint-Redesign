'use client'
import RelatedProducts from '@/components/shop/RelatedProducts'

import FaqSection from '@/components/seo/FaqSection'
import OrderShortcut from '@/components/shop/OrderShortcut'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import Link from 'next/link'
import Button from '@/components/ui/Button'
import CustomPackagingHeroForm from '@/components/quote/CustomPackagingHeroForm'
import CollectionGallery from '@/components/shop/CollectionGallery'

const mylarFaqs = [
  {
    "q": "What sizes of Mylar bags can I order?",
    "a": "The standard online option is a 4 × 5 in. eighth-size bag. For other dimensions, enter the width and length in inches and an optional gusset in the quote form. You can include multiple bag sizes."
  },
  {
    "q": "Can I order custom-shaped Mylar bags?",
    "a": "Yes. Die-cut Mylar bags offer a custom silhouette. Provide your dieline or describe your proposed shape so the team can review it with your request."
  },
  {
    "q": "Which print finishes are available?",
    "a": "The quote form offers Matte, Gloss, and Soft-Touch, plus spot finishes including Spot Gloss, Spot Hologram, and Spot Gold Foil. Include your preferred combination for review with your bag specifications."
  },
  {
    "q": "What zipper options can I choose?",
    "a": "Standard Mylar bags offer a standard zipper or a child-resistant zipper. Share your product type and packaging requirements with the team; a zipper choice alone does not establish that the finished package meets every applicable requirement."
  },
  {
    "q": "Do I need print-ready artwork to request a quote?",
    "a": "No. The form lets you indicate whether your artwork is print-ready. For die-cut bags, provide a dieline or describe the shape. The die-cut product page lists AI, PDF, and EPS as preferred formats, with CMYK preferred."
  },
  {
    "q": "What details should I include in my quote request?",
    "a": "Include bag dimensions, an optional gusset, print and spot finishes, and artwork readiness. Describe custom shapes or special packaging requirements so the team can review your specific configuration."
  }
]

export default function MylarBagsPage() {
  return (
    <>
      <Navbar />
      <main className="product-quote-layout packaging-quote-boundary">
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

        <div className="max-w-7xl mx-auto px-4 py-12 sm:px-6 lg:px-8">
          <FaqSection faqs={mylarFaqs} />
        </div>

        <section className="py-16 bg-white border-t border-gray-100">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-h2 font-semibold text-gray-900 mb-4">Need compliance packaging?</h2>
            <p className="text-body text-gray-500 mb-8">We understand cannabis compliance requirements. Tell us your state and product type and we&apos;ll make sure your bags meet the rules.</p>
            <Link href="/get-quote"><Button size="lg">Talk to Us</Button></Link>
          </div>
        </section>
      </main>
        <div className="max-w-7xl mx-auto px-4 pb-16 sm:px-6 lg:px-8"><RelatedProducts currentPath="/shop/packaging/mylar-bags" /></div>
      <OrderShortcut label="Request quote" /><Footer />
    </>
  )
}
