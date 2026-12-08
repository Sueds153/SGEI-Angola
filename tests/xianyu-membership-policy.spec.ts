import { expect, test } from "@playwright/test";
import { addOneCalendarMonth, canReserveXianyuCredit, getXianyuMonthlyPeriodKey, XIANYU_FREE_DAILY_SEARCH_LIMIT } from "../src/lib/xianyu/credit-policy";
import { XIANYU_PLANS } from "../src/lib/xianyu/types";

test("limita utilização gratuita a duas pesquisas novas por dia", () => {
  expect(XIANYU_FREE_DAILY_SEARCH_LIMIT).toBe(2);
  expect(canReserveXianyuCredit(1, 2)).toBe(true);
  expect(canReserveXianyuCredit(2, 2)).toBe(false);
  expect(canReserveXianyuCredit(0, 0)).toBe(false);
});

test("define créditos mensais coerentes para os três planos", () => {
  expect(XIANYU_PLANS.BASIC.monthlySearchLimit).toBe(40);
  expect(XIANYU_PLANS.PRO.monthlySearchLimit).toBe(120);
  expect(XIANYU_PLANS.RESELLER.monthlySearchLimit).toBe(300);
});

test("calcula o período mensal sem saltar o mês em datas de fim de mês", () => {
  const start = new Date("2026-01-31T12:00:00.000Z");
  expect(addOneCalendarMonth(start).toISOString()).toBe("2026-02-28T12:00:00.000Z");
  expect(getXianyuMonthlyPeriodKey(start)).toBe("paid:2026-01-31T12:00:00.000Z");
});
