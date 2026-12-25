"use client";

import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@cpq-platform/ui/components/alert-dialog";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { revokeAgentAction } from "../actions";

export interface AgentRow {
  id: string;
  agent: string;
  /** Who authorized it, short. */
  person: string;
  scopes: string[];
  since: string;
  lastUsed: string;
}

/** F6.3.6, after board C5: each agent, who let it in, what it may do, when it was last used, and «Revoca». */
export function AgentsView({ agents }: { agents: AgentRow[] }) {
  const t = useTranslations("Agents");
  const router = useRouter();
  const [revoking, setRevoking] = useState<AgentRow | null>(null);
  const revokeButton = (a: AgentRow) => (
    <Button variant="outline" size="sm" onClick={() => setRevoking(a)} aria-label={t("revokeOf", { name: a.agent })}>
      {t("revoke")}
    </Button>
  );
  return (
    <div className="flex flex-1 flex-col gap-5 max-md:gap-3.5">
      <PageHeader className="max-md:hidden" as="h2" size="section" title={t("title")} description={t("description")} />
      {agents.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon name="bot" />
            </EmptyMedia>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("agent")}</TableHead>
                  <TableHead>{t("person")}</TableHead>
                  <TableHead>{t("scopes")}</TableHead>
                  <TableHead>{t("since")}</TableHead>
                  <TableHead>{t("lastUsed")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {agents.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell weight="label">{a.agent}</TableCell>
                    <TableCell>{a.person}</TableCell>
                    <TableCell>
                      <span className="flex flex-wrap gap-1">
                        {a.scopes.map((s) => (
                          <Badge key={s} variant="neutral">
                            {s}
                          </Badge>
                        ))}
                      </span>
                    </TableCell>
                    <TableCell>{a.since}</TableCell>
                    <TableCell>{a.lastUsed}</TableCell>
                    <TableCell>{revokeButton(a)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="flex flex-col gap-3.5 md:hidden">
            {agents.map((a) => (
              <li key={a.id}>
                <Item variant="card" size="entry" className="w-full">
                  <ItemContent>
                    <ItemTitle>{a.agent}</ItemTitle>
                    <ItemDescription size="detail">
                      {a.person} · {a.lastUsed}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>{revokeButton(a)}</ItemActions>
                </Item>
              </li>
            ))}
          </ul>
        </>
      )}
      <Alert variant="neutral" appearance="soft">
        <Icon name="info" />
        <AlertTitle>{t("howTitle")}</AlertTitle>
        <AlertDescription>{t("how")}</AlertDescription>
      </Alert>
      <AlertDialog open={revoking !== null} onOpenChange={(open) => (open ? null : setRevoking(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("revokeTitle", { name: revoking?.agent ?? "", person: revoking?.person ?? "" })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("revokeDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                if (revoking) await revokeAgentAction(revoking.id);
                setRevoking(null);
                router.refresh();
              }}
            >
              {t("revoke")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
