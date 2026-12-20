// A small published product shared by the configuration and quote tests.
import type { Db } from "@cpq-platform/db";
import { E } from "@cpq-platform/engine";
import { modelService as m } from "../src/models.ts";
import { line, modeler, owner } from "./harness.ts";

export async function publishedDoor(db: Db) {
  const product = await m.createProduct(db, modeler, {
    configuratorId: await line(db),
    key: "porta",
    name: "Porta industriale",
  });
  const commands = [
    { type: "attribute.add", attribute: { id: "larghezza", type: "integer", min: 1000, max: 8000 } },
    {
      type: "attribute.add",
      attribute: { id: "manto", type: "enum", options: [{ id: "acciaio" }, { id: "coibentato" }] },
    },
    {
      type: "constraint.add",
      constraint: {
        id: "acciaio_max",
        severity: "hard",
        expr: E.implies(E.eq("manto", "acciaio"), E.cmp("<=", E.ref("larghezza"), E.lit(6000))),
        message: "Il manto in acciaio arriva a 6 m",
      },
    },
    {
      type: "priceList.add",
      priceList: {
        schemaVersion: 1,
        id: "listino",
        version: 1,
        productId: "porta",
        currency: "EUR",
        rounding: "halfUp",
        vatBasisPoints: 2200,
        rules: [{ type: "fixed", id: "base", label: "Base", amount: "100000" }],
      },
    },
  ];
  for (const cmd of commands) await m.applyCommand(db, modeler, product.id, cmd);
  await m.requestReview(db, modeler, product.id);
  await m.approve(db, owner, product.id);
  const v1 = await m.publish(db, modeler, product.id);
  return { product, v1 };
}
