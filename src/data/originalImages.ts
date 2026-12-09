export interface StudioFolderPhoto {
  filename: string;
  label: string;
  url: string;
}

const toUrl = (filename: string) =>
  `/src/assets/images/original/${filename.replace(/ /g, '%20')}`;

export const ORIGINAL_COT_PHOTOS: StudioFolderPhoto[] = [
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.46 PM(1).jpeg',
    label: 'Diamond Tuft — Angle View',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.46 PM(1).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.46 PM(2).jpeg',
    label: 'Diamond Tuft — Front View',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.46 PM(2).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.46.11 PM.jpeg',
    label: 'Cube Weave Shelf — View 1',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.46.11 PM.jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.46 PM.jpeg',
    label: 'Cube Weave Shelf — View 2',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.46 PM.jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.47 PM(7).jpeg',
    label: 'Slatted Gallery — Room View',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.47 PM(7).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.47 PM(10).jpeg',
    label: 'Slatted Gallery — Front View',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.47 PM(10).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.47 PM(9).jpeg',
    label: 'Prism Block — Angle View',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.47 PM(9).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.47 PM(8).jpeg',
    label: 'Prism Block — Front View',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.47 PM(8).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.47 PM(1).jpeg',
    label: 'Chevron Panel — Shelf View',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.47 PM(1).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.47 PM(2).jpeg',
    label: 'Chevron Panel — Classic View',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.47 PM(2).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-12-03 at 1.15.10 PM(1).jpeg',
    label: 'Diamond Medallion — Studio View',
    url: toUrl('WhatsApp Image 2026-12-03 at 1.15.10 PM(1).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-12-03 at 1.15.10 PM(4).jpeg',
    label: 'Diamond Medallion — Room View',
    url: toUrl('WhatsApp Image 2026-12-03 at 1.15.10 PM(4).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-12-03 at 1.15.10 PM(6).jpeg',
    label: 'Espresso Studded — Room View',
    url: toUrl('WhatsApp Image 2026-12-03 at 1.15.10 PM(6).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-12-03 at 1.15.10 PM(5).jpeg',
    label: 'Espresso Studded — Front View',
    url: toUrl('WhatsApp Image 2026-12-03 at 1.15.10 PM(5).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.46.11 PM(1).jpeg',
    label: 'Carved Heritage Arch',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.46.11 PM(1).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.47 PM(3).jpeg',
    label: 'Velvet Inlay Grid Cot',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.47 PM(3).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.47 PM(4).jpeg',
    label: 'Turned Pillar Diwan Cot',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.47 PM(4).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.47 PM(5).jpeg',
    label: 'Vertical Spindle Frame',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.47 PM(5).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.47 PM(6).jpeg',
    label: 'Baluster Gallery Cot',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.47 PM(6).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-11-20 at 4.33.47 PM.jpeg',
    label: 'Triple Slat Platform Cot',
    url: toUrl('WhatsApp Image 2026-11-20 at 4.33.47 PM.jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-12-03 at 1.15.10 PM(2).jpeg',
    label: 'Square Lattice Teak Cot',
    url: toUrl('WhatsApp Image 2026-12-03 at 1.15.10 PM(2).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-12-03 at 1.15.10 PM(3).jpeg',
    label: 'Waffle Grid Studio View',
    url: toUrl('WhatsApp Image 2026-12-03 at 1.15.10 PM(3).jpeg'),
  },
  {
    filename: 'WhatsApp Image 2026-12-03 at 1.15.10 PM.jpeg',
    label: 'Waffle Grid Deck View',
    url: toUrl('WhatsApp Image 2026-12-03 at 1.15.10 PM.jpeg'),
  },
  {
    filename: 'un/WhatsApp Image 2026-12-08 at 4.49.45 PM.jpeg',
    label: 'Upholstery Cot — Teal Wingback',
    url: '/images/un/WhatsApp%20Image%202026-12-08%20at%204.49.45%20PM.jpeg',
  },
  {
    filename: 'un/WhatsApp Image 2026-12-08 at 4.48.53 PM.jpeg',
    label: 'Upholstery Cot — Emerald Channel',
    url: '/images/un/WhatsApp%20Image%202026-12-08%20at%204.48.53%20PM.jpeg',
  },
  {
    filename: 'sofa/WhatsApp Image 2026-12-08 at 4.45.15 PM.jpeg',
    label: 'Upholstery Sofa — Terracotta Fluted',
    url: '/images/sofa/WhatsApp%20Image%202026-12-08%20at%204.45.15%20PM.jpeg',
  },
  {
    filename: 'recliner/WhatsApp Image 2026-12-08 at 5.28.10 PM.jpeg',
    label: 'Recliner — Single Power Lounge',
    url: '/images/recliner/WhatsApp%20Image%202026-12-08%20at%205.28.10%20PM.jpeg',
  },
  {
    filename: 'recliner/WhatsApp Image 2026-12-08 at 5.28.10 PM(1).jpeg',
    label: 'Recliner — Double Dual Lounge',
    url: '/images/recliner/WhatsApp%20Image%202026-12-08%20at%205.28.10%20PM(1).jpeg',
  },
  {
    filename: 'recliner/WhatsApp Image 2026-12-08 at 5.28.10 PM(2).jpeg',
    label: 'Recliner — Triple 3-Seater Lounge',
    url: '/images/recliner/WhatsApp%20Image%202026-12-08%20at%205.28.10%20PM(2).jpeg',
  },
];
