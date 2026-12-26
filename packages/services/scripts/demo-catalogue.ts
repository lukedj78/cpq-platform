/** The demo catalogue (F6.6.7): one product for each industry pack, both chosen by Luca on 2026-12-26. */
import type { DemoOrganization, DemoProduct } from "./demo-product.ts";

export const DEMO_ORG: DemoOrganization = { id: "demo-catalogue", name: "Azienda demo", slug: "azienda-demo" };

/** Under the templates' own names: «Finestra / portafinestra» and «Pergola bioclimatica PB-300». */
export const demoProducts: DemoProduct[] = [
  { template: "serramenti/finestra", configurator: "Serramenti" },
  { template: "tende-pergole/pb_300", configurator: "Tende e pergole" },
];
