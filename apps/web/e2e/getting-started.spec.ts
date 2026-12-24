import { expect, test } from "@playwright/test";
import { newOrganization } from "./helpers";

test("the first steps read what the organization has, and stay reduced once reduced (B13)", async ({ page }) => {
  await newOrganization(page, "Primi Passi");
  await page.goto("/it/app");
  const list = page.getByRole("region", { name: "Per iniziare" });
  await expect(list.getByText("1 di 7 fatti")).toBeVisible();
  await expect(list.getByRole("link", { name: "Invita il team" })).toHaveAttribute("href", "/it/app/settings/members");

  await list.getByRole("button", { name: "Riduci" }).click();
  await expect(list).toBeHidden();
  await page.reload();
  const reduced = page.getByRole("button", { name: "Per iniziare: 1 di 7" });
  await expect(reduced).toBeVisible();
  await expect(list).toBeHidden();

  // On a phone the button opens it as a drawer, and a step leads to its page.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await reduced.click();
  await page.getByRole("dialog").getByRole("link", { name: "Fai il primo preventivo" }).click();
  await expect(page).toHaveURL(/\/app\/configure/);
});
