import { initBotId } from "botid/client/core";
import { personCheckOn, personCheckPaths } from "@/lib/site/person-check";

// F6.8.15: the public forms' requests carry the proof that a browser made them, read by `isProgram` on the server.
if (personCheckOn) initBotId({ protect: personCheckPaths });
