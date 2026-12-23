import { localDev } from "eve/channels/auth";
import { eveChannel } from "eve/channels/eve";
import { appSession } from "../lib/principal";
import { sessionFromApp } from "../lib/session";

export default eveChannel({
  auth: [
    // The app's signed-in people, with their company and role as the app reads them (APP_URL is the app's address).
    appSession(sessionFromApp(() => process.env.APP_URL)),
    // `eve dev` on this machine only: a production build refuses it.
    localDev(),
  ],
});
