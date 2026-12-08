import { expect, test } from "@playwright/test";
import { isAcceptableNewPassword, isExpectedLoginRole } from "../src/lib/auth-role-policy";

test("separa o login de cliente do login de administrador", () => {
  expect(isExpectedLoginRole("customer", "customer")).toBe(true);
  expect(isExpectedLoginRole("customer", "admin")).toBe(false);
  expect(isExpectedLoginRole("admin", "admin")).toBe(true);
  expect(isExpectedLoginRole("admin", "customer")).toBe(false);
});

test("exige palavras-passe com pelo menos oito caracteres no registo", () => {
  expect(isAcceptableNewPassword("curta7!")).toBe(false);
  expect(isAcceptableNewPassword("passphrase8")).toBe(true);
  expect(isAcceptableNewPassword("a".repeat(201))).toBe(false);
});
