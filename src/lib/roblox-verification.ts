export function robloxBioContainsVerificationCode(
  about: string | null | undefined,
  verificationCode: string,
): boolean {
  return typeof about === "string" && verificationCode.length === 4 && about.includes(verificationCode);
}
