import { disableInstrumentation } from "eve/instrumentation";

// Customers' documents and conversations stay in the EU (ADR 0006): no traces to Vercel Agent Runs.
export default disableInstrumentation();
