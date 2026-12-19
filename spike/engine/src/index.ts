export { E, type Expr } from "./ast.js";
export { compile, validateModel, evaluate, availableValues, suggestRepairs, resolve } from "./engine.js";
export type { DomainMap, Evaluation, Explanation, ModelDiagnostics, AttributeState } from "./engine.js";
export { price, selectPriceList, roundDiv } from "./price.js";
export type { PriceBreakdown, PriceContext, PriceResult } from "./price.js";
export { describeVisual } from "./visual.js";
export type { VisualDescription, VisualPart } from "./visual.js";
export { ProductModelSchema, PriceListSchema } from "./schema.js";
export type { ProductModelInput, Selections, SelectionValue } from "./schema.js";
