import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/server/auth";

export const GET = (request: Request) => toNextJsHandler(getAuth().handler).GET(request);
export const POST = (request: Request) => toNextJsHandler(getAuth().handler).POST(request);
