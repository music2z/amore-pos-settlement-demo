/**
 * calcRefundAmount 테스트.
 *
 * 환불 금액은 "고객이 실제로 낸 돈" 기준이어야 한다.
 * - 할인 없는 주문: 단가 × 수량 그대로.
 * - 전액환불: 결제 금액(paidTotal)과 같아야 한다.
 * - 할인 있는 주문의 부분환불: 주문 할인(discountTotal)을
 *   라인 금액 비율로 안분한 만큼 빼야 한다.
 *
 * 금액은 모두 원(KRW), 정수.
 * 호출 경로: RefundService.partial() → calcRefundAmount()
 * 주문 데이터는 test/fixtures/orders.ts 참고 (모두 가짜 데이터).
 */
import { describe, expect, it } from "vitest";
import { calcRefundAmount } from "../../src/settlement/refund";
import {
  orderNoDiscount,
  orderWithCoupon,
  orderWithThreeLines,
} from "../fixtures/orders";
import type { Order } from "../../src/settlement/types";

describe("calcRefundAmount", () => {
  it("할인 없는 주문의 부분환불", () => {
    const order = orderNoDiscount(); // 62,000원, 할인 없음
    const refund = calcRefundAmount(order, [{ sku: "SK-TONER-200", qty: 1 }]);
    expect(refund).toBe(24000);
  });

  it("전액환불은 결제 금액과 같다", () => {
    const order = orderNoDiscount();
    const refund = calcRefundAmount(order, [
      { sku: "SK-TONER-200", qty: 1 },
      { sku: "SK-CREAM-50", qty: 1 },
    ]);
    expect(refund).toBe(order.paidTotal);
  });

  // DEMO-121: ST-1042 11/28 정산에서 부분환불 3건이 할인분만큼
  // 과다 환불되어 SETL 과 ₩3,200 어긋남.
  // 토너 24,000원 라인에 안분되는 할인은
  //   8,600 × 24,000 / 86,000 = 2,400원
  // 이므로 환불 금액은 24,000 − 2,400 = 21,600원이어야 한다.
  // (orderWithCouponAndMembership 는 멤버십 할인 케이스용)

  it("쿠폰 할인 주문의 부분환불은 할인 안분액을 뺀다", () => {
    const order = orderWithCoupon(); // 86,000원, CPN-WINTER10 10% → 할인 8,600원
    const refund = calcRefundAmount(order, [{ sku: "SK-TONER-200", qty: 1 }]);
    expect(refund).toBe(21600);
  });
});

// 정산 기준서 4.2: 라인 금액 비율 안분(HALF_UP), 끝전은 최대 금액 라인(동률이면 앞선 라인).
describe("calcRefundAmount 끝전 (기준서 4.2)", () => {
  const mk = (
    items: [string, number, number][],
    discountTotal: number,
  ): Order => ({
    orderId: "O-TEST",
    storeId: "ST-1042",
    businessDate: "2026-11-28",
    items: items.map(([sku, unitPrice, qty]) => ({ sku, name: sku, unitPrice, qty })),
    discounts: [],
    discountTotal,
    paidTotal: items.reduce((s, [, p, q]) => s + p * q, 0) - discountTotal,
    payMethod: "CARD",
  });

  it("fixture 3라인(33,333/33,333/49,000, 할인 10,001): 라인 할인 2,882/2,882/4,237", () => {
    // 합계 115,666. 10,001×33,333/115,666=2,882.12→2,882, 10,001×49,000/115,666=4,236.76→4,237. 합 10,001 (끝전 0)
    const order = orderWithThreeLines();
    expect(calcRefundAmount(order, [{ sku: "SK-MIST-100", qty: 1 }])).toBe(30451);
    expect(calcRefundAmount(order, [{ sku: "SK-SERUM-30", qty: 1 }])).toBe(44763);
    expect(
      calcRefundAmount(order, [
        { sku: "SK-MIST-100", qty: 1 },
        { sku: "SK-CLEANSER-150", qty: 1 },
        { sku: "SK-SERUM-30", qty: 1 },
      ]),
    ).toBe(order.paidTotal);
  });

  // 금액 1,000 / 1,000 / 3,000 (합 5,000), 할인 7원 → 1.4 / 1.4 / 4.2 → 1 / 1 / 4, 끝전 +1 은 최대 라인(C)에 → 1 / 1 / 5
  it("끝전은 금액이 가장 큰 라인에 붙는다", () => {
    const order = mk([["A", 1000, 1], ["B", 1000, 1], ["C", 3000, 1]], 7);
    expect(calcRefundAmount(order, [{ sku: "A", qty: 1 }])).toBe(999);
    expect(calcRefundAmount(order, [{ sku: "B", qty: 1 }])).toBe(999);
    expect(calcRefundAmount(order, [{ sku: "C", qty: 1 }])).toBe(2995); // 3,000 − 5
  });

  it("라인별 전량환불 합은 paidTotal 과 같다 (= 총액 − discountTotal)", () => {
    const order = mk([["A", 1000, 1], ["B", 1000, 1], ["C", 3000, 1]], 7);
    const sum = ["A", "B", "C"].reduce(
      (s, sku) => s + calcRefundAmount(order, [{ sku, qty: 1 }]),
      0,
    );
    expect(sum).toBe(4993);
    expect(sum).toBe(order.paidTotal);
  });

  // C 라인: 단가 1,000 × 3, 라인 할인 5. 환불 할인 = 5×r/3 HALF_UP → r=1: 1.67→2, r=2: 3.33→3, r=3: 5
  it("수량 부분환불은 라인 할인×환불수량/라인수량을 HALF_UP, 전량환불은 라인 할인 전체", () => {
    const order = mk([["A", 1000, 1], ["B", 1000, 1], ["C", 1000, 3]], 7);
    expect(calcRefundAmount(order, [{ sku: "C", qty: 1 }])).toBe(998);
    expect(calcRefundAmount(order, [{ sku: "C", qty: 2 }])).toBe(1997);
    expect(calcRefundAmount(order, [{ sku: "C", qty: 3 }])).toBe(2995);
  });

  // 1,000×3 라인, 할인 100 → 33.33 ×3 → 33/33/33, 끝전 1 은 동률이므로 앞선 라인(A)
  it("최대 금액 동률이면 앞선 라인에 끝전이 붙는다", () => {
    const order = mk([["A", 1000, 1], ["B", 1000, 1], ["C", 1000, 1]], 100);
    expect(calcRefundAmount(order, [{ sku: "A", qty: 1 }])).toBe(966); // 1,000 − 34
    expect(calcRefundAmount(order, [{ sku: "B", qty: 1 }])).toBe(967);
    expect(calcRefundAmount(order, [{ sku: "C", qty: 1 }])).toBe(967);
    expect(
      calcRefundAmount(order, [
        { sku: "A", qty: 1 },
        { sku: "B", qty: 1 },
        { sku: "C", qty: 1 },
      ]),
    ).toBe(2900);
  });
});
