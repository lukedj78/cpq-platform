export { E, type Expr, refsOf } from "./ast.ts";
export type {
  CommandErrorCode,
  CommandResult,
  DraftDiagnostic,
  DraftDocument,
  ModelCommand,
  ModelCommandInput,
} from "./commands.ts";
export {
  applyCommand,
  checkDraft,
  commandsFor,
  DraftDocumentSchema,
  emptyDraft,
  ModelCommandSchema,
  replay,
} from "./commands.ts";
export type { Drawing, DrawingExtent, DrawingNote, DrawingShape, DrawingView } from "./drawing.ts";
export { drawingOf } from "./drawing.ts";
export { drawingExpressions } from "./drawing-expressions.ts";
export type { DrawingProblem, ParsedDrawing } from "./drawing-text.ts";
export { parseDrawing, writeDrawing } from "./drawing-text.ts";
export type {
  AttributeState,
  ChoiceChange,
  ChoicePreview,
  CompiledModel,
  DomainMap,
  Evaluation,
  Explanation,
  ExpressionCheck,
  ExpressionType,
  ModelDiagnostics,
  Status,
} from "./engine.ts";
export {
  availableValues,
  checkExpression,
  compile,
  evaluate,
  explanationText,
  offeredOptions,
  previewChoice,
  resolve,
  suggestRepairs,
  validateModel,
} from "./engine.ts";
export type { ParsedExpression, SyntaxProblem } from "./expr-text.ts";
export { EXPRESSION_FUNCTIONS, parseExpression, writeExpression } from "./expr-text.ts";
export { importCommands } from "./import-model.ts";
export type { LogicState } from "./logic-state.ts";
export { firingExample, holdingExample, logicStates, neverFired, readConditions } from "./logic-state.ts";
export type { OrgPricedBreakdown, OrgPriceList } from "./org-price.ts";
export { applyOrgPriceList, OrgPriceListSchema, priceWithOrgList, selectOrgPriceList } from "./org-price.ts";
export type {
  PackCheck,
  PackCheckGroup,
  PackCheckId,
  PackFinding,
  PackManifest,
  PackProductSummary,
  PackReport,
  PackWalkSummary,
  ValidatedProduct,
  ValidatePackOptions,
} from "./pack.ts";
export { PACK_CHECKS, PACK_LIMITS, PACK_MANIFEST, PackManifestSchema, packDraft, validatePack } from "./pack.ts";
export type { PackChange, PackElementKind, PackUpdate, PackUpdateChoices, SideChange } from "./pack-update.ts";
export {
  chosenSide,
  diffPackUpdate,
  elements as packElements,
  packUpdateCommands,
  same as sameElement,
} from "./pack-update.ts";
export type { PriceBreakdown, PriceContext, PriceResult } from "./price.ts";
export { netOfGross, price, roundDiv, selectPriceList } from "./price.ts";
export type { MaterialSpec, PartLibrary, PartLibraryInput, Primitive, SceneMesh, SceneSpec } from "./scene.ts";
export { buildScene, diffScenes, PartLibrarySchema, PENDING_MATERIAL, partsOfModel, SCENE_LIMIT } from "./scene.ts";
export type {
  DataTable,
  DrawingItem,
  DrawingSpec,
  DrawingViewSpec,
  LocalizedText,
  PriceList,
  ProductModelInput,
  Selections,
  SelectionValue,
} from "./schema.ts";
export {
  DataTableSchema,
  LocalizedTextSchema,
  PriceListSchema,
  ProductModelSchema,
  textIn,
  withTextIn,
} from "./schema.ts";
export {
  CURRENT_MODEL_SCHEMA_VERSION,
  MODEL_SCHEMA_MIGRATIONS,
  migrateModel,
  type SchemaMigration,
  SchemaVersionError,
} from "./schema-migrations.ts";
export type { Section, SectionShape, SectionSlide, SectionSwing } from "./section.ts";
export { sectionOf } from "./section.ts";
export type { Cell, ImportFinding, TableImport, TableMapping, TableMappingInput } from "./table-import.ts";
export { importTable, readNumber, TableMappingSchema } from "./table-import.ts";
export type { Simulation, SimulationStep, TestCase, TestExpectation, TestFailure, TestResult } from "./testing.ts";
export { runTestCase, SelectionsSchema, simulate, TestCaseSchema, TestExpectationSchema } from "./testing.ts";
export type { Dimension } from "./units.ts";
export { convertQuantity, dimensionOf, isUnit, toAttributeUnit, UNITS } from "./units.ts";
export type { VersionChange, VersionDiff } from "./version-diff.ts";
export { diffVersions } from "./version-diff.ts";
export type { VisualDescription, VisualPart } from "./visual.ts";
export { describeVisual } from "./visual.ts";
export { mulberry32, randomSelections, randomWalk } from "./walk.ts";
