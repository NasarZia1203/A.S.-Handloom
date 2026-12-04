import { Fragment } from 'react'
import Navbar from '@/components/Navbar'
import Hero from '@/components/Hero'
import WholesaleRetailBanner from '@/components/WholesaleRetailBanner'
import About from '@/components/About'
import SareeCollection from '@/components/SareeCollection'
import FabricCollection from '@/components/FabricCollection'
import HeritageWeavesSection from '@/components/HeritageWeavesSection'
import SuitSalwarSection from '@/components/SuitSalwarSection'
import SaleSection from '@/components/SaleSection'
import NDDSection from '@/components/NDDSection'
import OurShops from '@/components/OurShops'
import Contact from '@/components/Contact'
import Footer from '@/components/Footer'
import WhatsAppFloat from '@/components/WhatsAppFloat'
import SectionAnimator from '@/components/SectionAnimator'
import PromoBanner from '@/components/PromoBanner'
import { getSiteSettingsAsync } from '@/lib/data/promotions-store'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const settings = await getSiteSettingsAsync()
  const sections = (settings.homepage_sections || []).slice().sort((a, b) => a.sort_order - b.sort_order)
  const initialBanners = settings.promotion_banners || []
  const heroEnabled = sections.some((s) => s.id === 'hero' && s.is_enabled)

  return (
    <>
      <Navbar />
      <SectionAnimator />
      {!heroEnabled && <PromoBanner slot="top-strip" initialBanners={initialBanners} />}

      {sections.map((section) => {
        if (!section.is_enabled) return null

        let sectionNode: React.ReactNode = null
        switch (section.id) {
          case 'hero':
            sectionNode = (
              <>
                <Hero settings={settings} />
                <PromoBanner slot="top-strip" initialBanners={initialBanners} />
              </>
            )
            break

          case 'wholesale-retail':
            sectionNode = (
              <WholesaleRetailBanner
                heading={section.heading}
                subheading={section.subheading}
              />
            )
            break

          case 'ndd':
            sectionNode = (
              <NDDSection
                heading={section.heading}
                subheading={section.subheading}
                showPrices={settings.show_prices}
                showWholesalePrices={settings.show_wholesale_prices}
              />
            )
            break

          case 'sale':
            sectionNode = (
              <SaleSection
                heading={section.heading}
                subheading={section.subheading}
                showPrices={settings.show_prices}
                showWholesalePrices={settings.show_wholesale_prices}
              />
            )
            break

          case 'sarees':
            sectionNode = (
              <SareeCollection
                heading={section.heading}
                subheading={section.subheading}
                showPrices={settings.show_prices}
                showWholesalePrices={settings.show_wholesale_prices}
              />
            )
            break

          case 'fabrics':
            sectionNode = (
              <FabricCollection
                heading={section.heading}
                subheading={section.subheading}
                showPrices={settings.show_prices}
                showWholesalePrices={settings.show_wholesale_prices}
              />
            )
            break

          case 'chadar-gamcha':
            sectionNode = (
              <HeritageWeavesSection
                heading={section.heading}
                subheading={section.subheading}
                showPrices={settings.show_prices}
                showWholesalePrices={settings.show_wholesale_prices}
              />
            )
            break

          case 'suit-salwar':
            sectionNode = (
              <SuitSalwarSection
                heading={section.heading}
                subheading={section.subheading}
                showPrices={settings.show_prices}
                showWholesalePrices={settings.show_wholesale_prices}
              />
            )
            break

          case 'outlets':
          case 'shops':
            sectionNode = (
              <OurShops
                heading={section.heading}
                subheading={section.subheading}
                outlets={settings.outlets}
              />
            )
            break

          case 'about':
            sectionNode = (
              <About
                heading={section.heading}
                subheading={section.subheading}
              />
            )
            break

          case 'contact':
            sectionNode = (
              <Contact
                heading={section.heading}
                subheading={section.subheading}
                settings={settings}
              />
            )
            break

          default:
            return null
        }

        return (
          <Fragment key={section.id}>
            <PromoBanner slot={`before:${section.id}`} initialBanners={initialBanners} />
            {sectionNode}
            <PromoBanner slot={`after:${section.id}`} initialBanners={initialBanners} />
          </Fragment>
        )
      })}

      <Footer />
      <WhatsAppFloat />
    </>
  )
}
