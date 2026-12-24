/** What a typed code (CFG-2412-7KQ) reads as once its look-alikes are put right: a full one is worth asking the server about. */
export const completeCode = (text: string) =>
  /^CFG\d{4}[0-9A-Z]{3,6}$/.test(text.toUpperCase().replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0"));
