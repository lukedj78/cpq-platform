"use server";

import {
  type ChosenKind,
  type NotificationView,
  notificationService,
  type Role,
  ServiceError,
} from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

export interface NotificationList {
  latest: NotificationView[];
  toDo: NotificationView[];
  unread: number;
}

/** The bell's list (board C21), read each time it opens; null when it could not be read. */
export async function loadNotificationsAction(): Promise<NotificationList | null> {
  try {
    return await notificationService.list(getDb(), await requireServiceContext());
  } catch (e) {
    if (e instanceof ServiceError) return null;
    throw e;
  }
}

const done = async (work: Promise<unknown>) => {
  try {
    await work;
    return true;
  } catch (e) {
    if (e instanceof ServiceError) return false;
    throw e;
  }
};

/** One notice read, or all of them. */
export async function markNotificationsReadAction(id?: string): Promise<boolean> {
  const ok = await done(notificationService.markRead(getDb(), await requireServiceContext(), id));
  if (ok) revalidatePath("/[locale]/app", "layout");
  return ok;
}

/** Board C22: where one event reaches the person. */
export async function setNotificationPreferenceAction(p: {
  kind: ChosenKind;
  inApp: boolean;
  email: boolean;
}): Promise<boolean> {
  return done(notificationService.setPreference(getDb(), await requireServiceContext(), p));
}

/** Board Z3, "Chiedi accesso": the owners are told who asks, and for which role. */
export async function requestAccessAction(needed: Role): Promise<boolean> {
  return done(notificationService.requestAccess(getDb(), await requireServiceContext(), needed));
}
