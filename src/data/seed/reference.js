/**
 * Fictional reference data for the seed generator. All company names are
 * invented for the demo.
 */

export const CARRIER_SEED = [
  { id: 'CAR-01', name: 'Northwind Freight', code: 'NWF', mode: 'Ground', status: 'Active', hq: 'Chicago, IL', slaDays: 5, weeklyCapacity: 120, contractSince: '2019-04-01', regions: ['Midwest', 'Northeast'], contact: 'Rachel Imani', profile: { share: 16, onTime: 0.9, incident: 0.04 } },
  { id: 'CAR-02', name: 'Meridian Express', code: 'MRX', mode: 'Express', status: 'Active', hq: 'Memphis, TN', slaDays: 2, weeklyCapacity: 90, contractSince: '2020-01-15', regions: ['National'], contact: 'Tomás Herrera', profile: { share: 14, onTime: 0.93, incident: 0.03 } },
  { id: 'CAR-03', name: 'BlueLine Logistics', code: 'BLL', mode: 'Ground', status: 'Active', hq: 'Dallas, TX', slaDays: 6, weeklyCapacity: 110, contractSince: '2018-09-10', regions: ['South', 'West'], contact: 'Grace Whitfield', profile: { share: 12, onTime: 0.82, incident: 0.06 } },
  { id: 'CAR-04', name: 'Atlas Parcel', code: 'ATP', mode: 'Ground', status: 'Active', hq: 'Columbus, OH', slaDays: 4, weeklyCapacity: 140, contractSince: '2021-06-01', regions: ['Midwest', 'Northeast', 'South'], contact: 'Victor Lindqvist', profile: { share: 11, onTime: 0.87, incident: 0.05 } },
  { id: 'CAR-05', name: 'Cobalt Air Cargo', code: 'CAC', mode: 'Air', status: 'Active', hq: 'Louisville, KY', slaDays: 2, weeklyCapacity: 50, contractSince: '2022-02-20', regions: ['National', 'Canada'], contact: 'Amara Diallo', profile: { share: 7, onTime: 0.95, incident: 0.02 } },
  { id: 'CAR-06', name: 'Summit Ground', code: 'SMG', mode: 'Ground', status: 'Probation', hq: 'Denver, CO', slaDays: 6, weeklyCapacity: 80, contractSince: '2020-11-03', regions: ['West', 'Mountain'], contact: 'Noah Petrakis', profile: { share: 8, onTime: 0.68, incident: 0.1 } },
  { id: 'CAR-07', name: 'Harbor & Rail Co.', code: 'HRC', mode: 'Rail', status: 'Active', hq: 'Kansas City, MO', slaDays: 8, weeklyCapacity: 60, contractSince: '2017-05-22', regions: ['Midwest', 'West'], contact: 'Elena Marchetti', profile: { share: 6, onTime: 0.8, incident: 0.04 } },
  { id: 'CAR-08', name: 'Vector Courier', code: 'VCR', mode: 'Express', status: 'Active', hq: 'Atlanta, GA', slaDays: 3, weeklyCapacity: 70, contractSince: '2023-03-14', regions: ['South', 'Northeast'], contact: 'Jonah Feld', profile: { share: 7, onTime: 0.89, incident: 0.05 } },
  { id: 'CAR-09', name: 'Pioneer Linehaul', code: 'PLH', mode: 'Ground', status: 'Active', hq: 'Phoenix, AZ', slaDays: 6, weeklyCapacity: 90, contractSince: '2019-08-08', regions: ['West', 'Mexico'], contact: 'Isabel Cruz', profile: { share: 6, onTime: 0.84, incident: 0.06 } },
  { id: 'CAR-10', name: 'Keystone Express', code: 'KSX', mode: 'Express', status: 'Active', hq: 'Philadelphia, PA', slaDays: 3, weeklyCapacity: 75, contractSince: '2021-10-11', regions: ['Northeast', 'Canada'], contact: 'Owen Mallory', profile: { share: 6, onTime: 0.91, incident: 0.03 } },
  { id: 'CAR-11', name: 'Aurora Air Freight', code: 'AAF', mode: 'Air', status: 'Active', hq: 'Seattle, WA', slaDays: 3, weeklyCapacity: 40, contractSince: '2022-07-30', regions: ['West', 'Canada'], contact: 'Mei Takahashi', profile: { share: 4, onTime: 0.88, incident: 0.03 } },
  { id: 'CAR-12', name: 'Granite Transport', code: 'GRT', mode: 'Ground', status: 'Suspended', hq: 'Salt Lake City, UT', slaDays: 7, weeklyCapacity: 55, contractSince: '2018-02-02', regions: ['Mountain', 'West'], contact: 'Caleb Ostrowski', profile: { share: 3, onTime: 0.6, incident: 0.14 } },
];

export const CITIES = [
  { city: 'Chicago', region: 'IL', country: 'US' },
  { city: 'New York', region: 'NY', country: 'US' },
  { city: 'Los Angeles', region: 'CA', country: 'US' },
  { city: 'Dallas', region: 'TX', country: 'US' },
  { city: 'Houston', region: 'TX', country: 'US' },
  { city: 'Atlanta', region: 'GA', country: 'US' },
  { city: 'Seattle', region: 'WA', country: 'US' },
  { city: 'Denver', region: 'CO', country: 'US' },
  { city: 'Phoenix', region: 'AZ', country: 'US' },
  { city: 'Miami', region: 'FL', country: 'US' },
  { city: 'Boston', region: 'MA', country: 'US' },
  { city: 'Philadelphia', region: 'PA', country: 'US' },
  { city: 'Detroit', region: 'MI', country: 'US' },
  { city: 'Minneapolis', region: 'MN', country: 'US' },
  { city: 'Nashville', region: 'TN', country: 'US' },
  { city: 'Portland', region: 'OR', country: 'US' },
  { city: 'Salt Lake City', region: 'UT', country: 'US' },
  { city: 'Charlotte', region: 'NC', country: 'US' },
  { city: 'Columbus', region: 'OH', country: 'US' },
  { city: 'San Diego', region: 'CA', country: 'US' },
  { city: 'Toronto', region: 'ON', country: 'CA' },
  { city: 'Vancouver', region: 'BC', country: 'CA' },
  { city: 'Montreal', region: 'QC', country: 'CA' },
  { city: 'Monterrey', region: 'NL', country: 'MX' },
];

export const HUBS = [
  'Memphis, TN', 'Louisville, KY', 'Indianapolis, IN', 'Dallas–Fort Worth, TX', 'Ontario, CA',
  'Columbus, OH', 'Allentown, PA', 'Reno, NV', 'Kansas City, MO', 'Atlanta, GA',
];

export const CUSTOMERS = [
  'Halcyon Outfitters', 'Brightwell Pharma', 'Kestrel Electronics', 'Northgate Home Goods', 'Lumen Medical Supply',
  'Copperleaf Foods', 'Vantage Auto Parts', 'Juniper & Co.', 'Silverline Apparel', 'Ironclad Tools',
  'Oakridge Furniture', 'Bluefin Seafood Co.', 'Evergreen Garden Supply', 'Nimbus Devices', 'Redwood Office Supply',
  'Polaris Sports', 'Tidewater Beverages', 'Cascade Outdoor', 'Summitview Pharmacy', 'Quartz Labs',
  'Mosaic Interiors', 'Beacon Hardware', 'Fernway Pet Supply', 'Orchid Cosmetics', 'Granary Bakeries',
  'Helix Biotech', 'Driftwood Books', 'Starling Toys',
];

/** Actors appearing on seeded activity (fictional team + integrations). */
export const SEED_ACTORS = ['Maya Chen', 'Daniel Okafor', 'Priya Raman', 'Lucas Ferreira', 'Sofia Novak', 'Ethan Brooks'];
export const INTEGRATION_ACTOR = 'Carrier EDI Feed';
export const PORTAL_ACTOR = 'Customer Portal';

export const DELAY_REASONS = [
  'Weather disruption on linehaul route',
  'Missed linehaul connection at hub',
  'Capacity shortfall at sortation facility',
  'Customs documentation hold',
  'Mechanical issue with trailer',
  'Hub congestion during peak volume',
];

export const ADDRESS_REASONS = [
  'Suite number missing from consignee address',
  'Postal code does not match city',
  'Consignee business closed at listed address',
  'Street address could not be geocoded',
];

export const FAILED_REASONS = [
  'Consignee unavailable — no signature',
  'Access restricted at delivery location',
  'Receiving dock closed',
  'Recipient refused delivery',
];

export const RESOLUTION_NOTES = {
  'Delivery Delayed': [
    'Rebooked on next linehaul departure; customer notified of revised ETA.',
    'Carrier recovered schedule via expedited transfer. Customer informed.',
    'Shipment re-routed through alternate hub; delivered with customer approval.',
  ],
  'Failed Delivery': [
    'Second attempt scheduled with confirmed receiving window.',
    'Customer arranged dock access; reattempt succeeded.',
  ],
  'Address Verification': [
    'Corrected address confirmed with consignee by phone; label reissued.',
    'Customer supplied suite number; carrier updated delivery record.',
  ],
  'Missing Tracking Update': ['Carrier provided manual scan confirmation; EDI feed resynchronised.'],
  'Damaged Shipment': [
    'Claim filed with carrier; replacement shipped under new tracking number.',
    'Inspection showed outer packaging damage only; customer accepted goods.',
  ],
  'Returned Shipment': ['Return processed at origin warehouse; credit issued to customer.'],
};
