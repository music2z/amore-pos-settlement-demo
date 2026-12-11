import type { MembershipGrade } from "./types";

/** 등급별 할인율(%) — 정가 합계 기준 */
export const MEMBERSHIP_RATES: Record<MembershipGrade, number> = {
  BASIC: 0,
  SILVER: 3,
  GOLD: 5,
  VIP: 10,
};

/** 멤버십 할인액. 정가 합계 기준, 원 단위 버림. */
export function calcMembershipDiscount(gross: number, grade: MembershipGrade): number {
  const rate = MEMBERSHIP_RATES[grade];
  if (rate === undefined) throw new Error(`알 수 없는 멤버십 등급: ${grade}`);
  return Math.floor((gross * rate) / 100);
}
