/**
 * GA4 event tracking composable.
 * All methods are safe to call during SSR — they no-op when window/gtag is unavailable.
 */
export function useAnalytics() {
  function trackEvent(name: string, params?: Record<string, unknown>) {
    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', name, params)
    }
  }

  return {
    /** Track when a user views a zodiac sign page */
    trackSignPageView: (slug: string, animal: string, element: string) => {
      trackEvent('sign_page_view', { slug, animal, element })
    },

    /** Track when a user scrolls to or clicks a section within a sign page */
    trackSignSectionView: (slug: string, sectionName: string) => {
      trackEvent('sign_section_view', { slug, section_name: sectionName })
    },

    /** Track when a user submits the birth year calculator */
    trackCalculatorSubmit: (birthYear: number, resultSlug: string) => {
      trackEvent('calculator_submit', { birth_year: birthYear, result_slug: resultSlug })
    },

    /** Track when a user checks compatibility between two signs */
    trackCompatibilityCheck: (signA: string, signB: string, score: number) => {
      trackEvent('compatibility_check', { sign_a: signA, sign_b: signB, score })
    },

    /** Track newsletter signup */
    trackNewsletterSignup: (sourcePage: string) => {
      trackEvent('newsletter_signup', { source_page: sourcePage })
    },

    /** Track cross-link navigation between zodiac sign pages */
    trackCrossLinkClick: (fromSlug: string, toSlug: string, linkType: string) => {
      trackEvent('cross_link_click', { from_slug: fromSlug, to_slug: toSlug, link_type: linkType })
    },

    /** Track when a user reads a blog post */
    trackBlogRead: (slug: string, title: string) => {
      trackEvent('blog_read', { slug, title })
    },

    /** Track a click on a personal reading CTA (placement = where on the site it sits) */
    trackReadingCtaClick: (placement: string) => {
      trackEvent('reading_cta_click', { placement })
    },

    // ── GA4 Standard Ecommerce Events ─────────

    /** GA4 standard: view_item — fired when product modal opens */
    trackViewItem: (product: {
      id: string; title: string; price: number
      element?: string; productType?: string; variant?: string
    }) => {
      trackEvent('view_item', {
        currency: 'USD',
        value: product.price,
        items: [{
          item_id: product.id,
          item_name: product.title,
          price: product.price,
          item_category: product.element || 'uncategorized',
          item_category2: product.productType || 'unknown',
          item_variant: product.variant || '',
        }],
      })
    },

    /** GA4 standard: add_to_cart — fired when item is added to cart */
    trackAddToCart: (product: {
      id: string; title: string; price: number; quantity: number
      element?: string; productType?: string; variant?: string
    }) => {
      trackEvent('add_to_cart', {
        currency: 'USD',
        value: product.price * product.quantity,
        items: [{
          item_id: product.id,
          item_name: product.title,
          price: product.price,
          quantity: product.quantity,
          item_category: product.element || 'uncategorized',
          item_category2: product.productType || 'unknown',
          item_variant: product.variant || '',
        }],
      })
    },

    /** GA4 standard: begin_checkout — fired when a checkout was created, just before the redirect to Stripe */
    trackBeginCheckout: (items: Array<{
      id: string; title: string; price: number; quantity: number; variant?: string
    }>, total: number) => {
      trackEvent('begin_checkout', {
        currency: 'USD',
        value: total,
        items: items.map(item => ({
          item_id: item.id,
          item_name: item.title,
          price: item.price,
          quantity: item.quantity,
          item_variant: item.variant || '',
        })),
      })
    },

    /** GA4 standard: purchase — fired once per paid order on the post-payment page */
    trackPurchase: (order: {
      transactionId: string; value: number; currency: string
      itemId: string; itemName: string; variant?: string
    }) => {
      trackEvent('purchase', {
        transaction_id: order.transactionId,
        currency: order.currency,
        value: order.value,
        items: [{
          item_id: order.itemId,
          item_name: order.itemName,
          price: order.value,
          quantity: 1,
          item_variant: order.variant || '',
        }],
      })
    },

    /** Generic event tracker for custom events */
    trackEvent,
  }
}
