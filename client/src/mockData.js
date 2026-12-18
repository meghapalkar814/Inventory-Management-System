export const CATEGORIES = ["Electronics", "Apparel", "Packaging", "Raw Materials", "Tools"];

export const initialProducts = [
  { id: "p1", sku: "ELX-1042", name: "USB-C Fast Charger 65W", category: "Electronics", stock: 8, reorderPoint: 20, capacity: 120, price: 24.99, location: "A-12" },
  { id: "p2", sku: "APL-0091", name: "Cotton Crew Tee — Black", category: "Apparel", stock: 340, reorderPoint: 100, capacity: 500, price: 9.5, location: "B-04" },
  { id: "p3", sku: "PKG-2210", name: "Corrugated Mailer Box M", category: "Packaging", stock: 42, reorderPoint: 150, capacity: 800, price: 0.65, location: "C-01" },
  { id: "p4", sku: "RAW-3305", name: "Aluminum Sheet 2mm", category: "Raw Materials", stock: 210, reorderPoint: 80, capacity: 400, price: 14.2, location: "D-18" },
  { id: "p5", sku: "TLS-0044", name: "Cordless Drill 20V", category: "Tools", stock: 15, reorderPoint: 25, capacity: 60, price: 89.0, location: "E-07" },
  { id: "p6", sku: "ELX-1099", name: "Bluetooth Earbuds Pro", category: "Electronics", stock: 3, reorderPoint: 30, capacity: 150, price: 59.99, location: "A-06" },
  { id: "p7", sku: "APL-0120", name: "Fleece Zip Hoodie — Grey", category: "Apparel", stock: 76, reorderPoint: 60, capacity: 300, price: 32.0, location: "B-11" },
  { id: "p8", sku: "PKG-2244", name: "Bubble Wrap Roll 50m", category: "Packaging", stock: 5, reorderPoint: 20, capacity: 90, price: 11.4, location: "C-09" },
  { id: "p9", sku: "RAW-3350", name: "PLA Filament 1kg — White", category: "Raw Materials", stock: 63, reorderPoint: 40, capacity: 200, price: 18.75, location: "D-02" },
  { id: "p10", sku: "TLS-0087", name: "Digital Caliper 150mm", category: "Tools", stock: 28, reorderPoint: 15, capacity: 80, price: 22.3, location: "E-15" },
  { id: "p11", sku: "ELX-1150", name: "Wireless Mouse — Slate", category: "Electronics", stock: 54, reorderPoint: 40, capacity: 200, price: 15.6, location: "A-19" },
  { id: "p12", sku: "PKG-2299", name: "Kraft Paper Tape", category: "Packaging", stock: 112, reorderPoint: 50, capacity: 300, price: 3.1, location: "C-14" },
];

// Simple 14-day stock-movement series used for the trend chart
export const movementSeries = [
  { day: "Jul 27", inbound: 120, outbound: 98 },
  { day: "Jul 28", inbound: 80, outbound: 110 },
  { day: "Jul 29", inbound: 60, outbound: 140 },
  { day: "Jul 30", inbound: 200, outbound: 90 },
  { day: "Jul 31", inbound: 40, outbound: 130 },
  { day: "Aug 01", inbound: 90, outbound: 100 },
  { day: "Aug 02", inbound: 150, outbound: 85 },
  { day: "Aug 03", inbound: 70, outbound: 120 },
  { day: "Aug 04", inbound: 110, outbound: 95 },
  { day: "Aug 05", inbound: 60, outbound: 150 },
  { day: "Aug 06", inbound: 130, outbound: 105 },
  { day: "Aug 07", inbound: 95, outbound: 115 },
  { day: "Aug 08", inbound: 170, outbound: 90 },
  { day: "Aug 09", inbound: 85, outbound: 125 },
];