/** A product's key as people read it: pb_300 → PB-300. */
export const productCode = (key: string) => key.toUpperCase().replaceAll("_", "-");
