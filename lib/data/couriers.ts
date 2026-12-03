export interface CourierPartner {
  id: string
  name: string
  trackingUrl: string
  note?: string
}

export const INDIAN_COURIER_PARTNERS: CourierPartner[] = [
  {
    id: 'delhivery',
    name: 'Delhivery',
    trackingUrl: 'https://www.delhivery.com/track',
    note: 'Track with Waybill / AWB number',
  },
  {
    id: 'bluedart',
    name: 'Blue Dart',
    trackingUrl: 'https://www.bluedart.com/',
    note: 'Use TrackDart on Blue Dart homepage with Waybill No.',
  },
  {
    id: 'dtdc',
    name: 'DTDC',
    trackingUrl: 'https://www.dtdc.in/',
    note: 'Enter AWB / Consignment Number',
  },
  {
    id: 'xpressbees',
    name: 'XpressBees',
    trackingUrl: 'https://www.xpressbees.com/',
    note: 'Track Shipment with AWB / Tracking ID',
  },
  {
    id: 'shadowfax',
    name: 'Shadowfax',
    trackingUrl: 'https://www.shadowfax.in/',
    note: 'Track with AWB / SF Tracking Number',
  },
  {
    id: 'indiapost',
    name: 'India Post',
    trackingUrl: 'https://www.indiapost.gov.in/',
    note: 'Speed Post / Registered Post Track & Trace',
  },
]

export function getCourierPartnerInfo(partnerName?: string): CourierPartner | null {
  if (!partnerName) return null
  const q = partnerName.trim().toLowerCase()
  return (
    INDIAN_COURIER_PARTNERS.find(
      (c) => c.id === q || c.name.toLowerCase() === q || c.name.toLowerCase().includes(q)
    ) || null
  )
}
