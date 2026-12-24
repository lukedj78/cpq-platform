import { localDev } from "eve/channels/auth";
import { eveChannel } from "eve/channels/eve";
import { appSession } from "../lib/principal";
import { sessionFromApp } from "../lib/session";

const local = localDev();

export default eveChannel({
  auth: [
    // The app's signed-in people, with their company and role as the app reads them (APP_URL is the app's address).
    appSession(sessionFromApp(() => process.env.APP_URL)),
    // `eve eval` on this machine only (evals/): its sessions may stand in for the app's answers. localDev answers
    // nobody outside a local development server, so a deployment never grants this.
    async (request) => {
      const caller = await local(request);
      return caller ? { ...caller, allowToolStubs: true } : null;
    },
    // `eve dev` on this machine only: a production build refuses it.
    local,
  ],
});
