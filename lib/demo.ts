import type { Field } from "@/lib/leads";

export const demoRows: { fields: Field[]; level: string; working: boolean; updatedAt: string }[] = [
  ["Morrow Goods", "morrowgoods.example", "Nina Patel", "Contacted", "Home & Living", "US"],
  ["Juniper & Oak", "juniperandoak.example", "Jamie Park", "Researching", "Home & Living", "UK"],
  ["Form & Field", "formandfield.example", "Morgan Bell", "Replied", "Apparel", "US"],
  ["Kindred Supply", "kindredsupply.example", "Casey Chen", "New", "Outdoors", "CA"],
  ["Saltline Studio", "saltlinestudio.example", "Ari Brooks", "Follow-up", "Accessories", "US"],
  ["Good Harbor", "goodharbor.example", "Sam Rivera", "Researching", "Food & Drink", "AU"],
  ["Daymark Coffee", "daymarkcoffee.example", "Taylor Adams", "New", "Food & Drink", "US"],
  ["Studio Lumen", "studiolumen.example", "Alex Kim", "Contacted", "Accessories", "UK"],
  ["Little Coast", "littlecoast.example", "Rowan Blair", "New", "Kids", "US"],
  ["North Fern", "northfern.example", "Sasha Reed", "Researching", "Skincare", "CA"],
  ["Sunday Ritual", "sundayritual.example", "Cameron Lee", "Replied", "Skincare", "AU"],
  ["Paloma Paper", "palomapaper.example", "Sage Perry", "New", "Stationery", "US"],
  ["Open Meadow", "openmeadow.example", "Drew Fox", "New", "Outdoors", "US"],
  ["Wilder Table", "wildertable.example", "Devin Hall", "Researching", "Food & Drink", "CA"],
  ["Woven House", "wovenhouse.example", "Kendall Ray", "New", "Home & Living", "UK"],
  ["Common Thread", "commonthread.example", "Phoenix Dale", "New", "Apparel", "US"],
].map(([store, website, contact, level, category, country], index) => ({
  fields: [["Store", store], ["Website", website], ["Contact", contact], ["Category", category], ["Country", country]],
  level, working: [0, 2, 4, 7, 10].includes(index),
  updatedAt: new Date(Date.UTC(2026, 11, 4 - Math.floor(index / 2))).toISOString(),
}));

export const demoActivity = [
  { date: "2026-12-04", body: "Sent a short intro about the mobile product page and asked if they’d like a quick audit." },
  { date: "2026-12-02", body: "Reviewed the storefront. Product details are tucked far below the fold on mobile." },
  { date: "2026-11-30", body: "Added from the home goods list and identified Nina as the contact." },
];
