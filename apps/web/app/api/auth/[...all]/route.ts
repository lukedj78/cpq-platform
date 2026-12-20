import { toNextJsHandler } from "better-auth/next-js";
import { getRequestAuth } from "@/lib/server/auth";

export const GET = async (request: Request) => toNextJsHandler((await getRequestAuth()).handler).GET(request);
export const POST = async (request: Request) => toNextJsHandler((await getRequestAuth()).handler).POST(request);
