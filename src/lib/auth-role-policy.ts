export type LoginRole = "admin" | "customer";

/** Impede que um login válido num portal crie uma sessão para o outro papel. */
export function isExpectedLoginRole(expected: LoginRole, actual: string): actual is LoginRole {
  return actual === expected;
}

export function isAcceptableNewPassword(password: string): boolean {
  return password.length >= 8 && password.length <= 200;
}
