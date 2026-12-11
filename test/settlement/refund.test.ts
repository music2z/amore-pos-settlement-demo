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
  orderWithCouponAndMembership,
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

  // 정산 기준서 4.2 끝전 케이스: 같은 금액 3라인, 할인 100원
  const equalThreeLines = (discountTotal: number): Order => ({
    orderId: "O20261128-1042-0999",
    storeId: "ST-1042",
    businessDate: "2026-11-28",
    items: [
      { sku: "A", name: "A", unitPrice: 10000, qty: 1 },
      { sku: "B", name: "B", unitPrice: 10000, qty: 1 },
      { sku: "C", name: "C", unitPrice: 10000, qty: 1 },
    ],
    discounts: [{ type: "CPN", code: "CPN-DEMO", amount: discountTotal }],
    discountTotal,
    paidTotal: 30000 - discountTotal,
    payMethod: "CARD",
  });
  const refundEach = (o: Order) =>
    o.items.map((i) => calcRefundAmount(o, [{ sku: i.sku, qty: i.qty }]));
  const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);

  it("끝전 +1: 33/33/33 합 99 → 첫 라인 34, 환불 9,966/9,967/9,967", () => {
    const order = equalThreeLines(100);
    const r = refundEach(order);
    expect(r).toEqual([9966, 9967, 9967]);
    expect(sum(r)).toBe(order.paidTotal); // 29,900
  });

  it("끝전 -1: 67/67/67 합 201 → 첫 라인 66, 환불 9,934/9,933/9,933", () => {
    const order = equalThreeLines(200);
    const r = refundEach(order);
    expect(r).toEqual([9934, 9933, 9933]);
    expect(sum(r)).toBe(order.paidTotal); // 29,800
  });

  it("orderWithThreeLines: 안분 2882/2882/4237 (끝전 0), 환불 합 = paidTotal", () => {
    const order = orderWithThreeLines();
    const r = refundEach(order);
    expect(r).toEqual([30451, 30451, 44763]);
    expect(sum(r)).toBe(order.paidTotal); // 105,665
  });

  it("3라인 전량 환불 한 번에 계산해도 paidTotal 과 같다", () => {
    const order = equalThreeLines(100);
    const refund = calcRefundAmount(
      order,
      order.items.map((i) => ({ sku: i.sku, qty: i.qty })),
    );
    expect(refund).toBe(order.paidTotal);
  });
});
