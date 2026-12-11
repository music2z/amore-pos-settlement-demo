/**
 * calcRefundAmount 테스트.
 *
 * 환불 금액은 "고객이 실제로 낸 돈" 기준이어야 한다.
 * - 할인 없는 주문: 단가 × 수량 그대로.
 * - 전액환불: 결제 금액(paidTotal)과 같아야 한다.
 * - 할인 있는 주문의 부분환불: 주문 할인(discountTotal)을
 *   라인 금액 비율로 안분한 만큼 빼야 한다 (라인별 ROUND_HALF_UP, 끝전은 최대 금액 라인에 배분).
 *
 * 금액은 모두 원(KRW), 정수.
 * 호출 경로: RefundService.partial() → calcRefundAmount()
 * 주문 데이터는 test/fixtures/orders.ts 참고 (모두 가짜 데이터).
 */
import { describe, expect, it } from "vitest";
import { calcRefundAmount } from "../../src/settlement/refund";
import type { Order } from "../../src/settlement/types";
import {
  orderNoDiscount,
  orderWithCoupon,
  orderWithCouponAndMembership,
  orderWithThreeLines,
} from "../fixtures/orders";

/**
 * 반올림 경계(.5) 검증용 인라인 주문 (가짜 데이터).
 * 라인 A 1,000 / 라인 B 1,000 / 라인 C 2,000, 합계 4,000원, 할인 1원.
 * 결제 금액 3,999원.
 */
function orderOddDiscount(): Order {
  return {
    orderId: "O20261128-1042-0999",
    storeId: "ST-1042",
    businessDate: "2026-11-28",
    items: [
      { sku: "SK-A", name: "데모 A", unitPrice: 1000, qty: 1 },
      { sku: "SK-B", name: "데모 B", unitPrice: 1000, qty: 1 },
      { sku: "SK-C", name: "데모 C", unitPrice: 2000, qty: 1 },
    ],
    discounts: [{ type: "CPN", code: "CPN-DEMO-HALF", amount: 1 }],
    discountTotal: 1,
    paidTotal: 3999,
    payMethod: "CARD",
  };
}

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

  // 끝전 검증: orderWithThreeLines (33,333 / 33,333 / 49,000, 합계 115,666원, 할인 10,001원)
  // 라인별 안분 (ROUND_HALF_UP):
  //   라인1: 10,001 × 33,333 / 115,666 = 2,881.947… → 2,882
  //   라인2: 동일                       → 2,882
  //   라인3: 10,001 × 49,000 / 115,666 = 4,236.759… → 4,237
  //   합계 2,882 + 2,882 + 4,237 = 10,001 (끝전 없음)

  it("끝전 픽스처: 라인1(33,333) 단독 환불 = 33,333 − 2,882 = 30,451", () => {
    const refund = calcRefundAmount(orderWithThreeLines(), [
      { sku: "SK-MIST-100", qty: 1 },
    ]);
    expect(refund).toBe(30451);
  });

  it("끝전 픽스처: 라인3(49,000) 단독 환불 = 49,000 − 4,237 = 44,763", () => {
    const refund = calcRefundAmount(orderWithThreeLines(), [
      { sku: "SK-SERUM-30", qty: 1 },
    ]);
    expect(refund).toBe(44763);
  });

  it("끝전 픽스처: 라인1+라인2 환불 = 66,666 − (2,882 + 2,882) = 60,902", () => {
    const refund = calcRefundAmount(orderWithThreeLines(), [
      { sku: "SK-MIST-100", qty: 1 },
      { sku: "SK-CLEANSER-150", qty: 1 },
    ]);
    expect(refund).toBe(60902);
  });

  it("끝전 픽스처: 전 라인 환불은 결제 금액(105,665원)과 같다", () => {
    const order = orderWithThreeLines();
    const refund = calcRefundAmount(order, [
      { sku: "SK-MIST-100", qty: 1 },
      { sku: "SK-CLEANSER-150", qty: 1 },
      { sku: "SK-SERUM-30", qty: 1 },
    ]);
    expect(refund).toBe(105665);
    expect(refund).toBe(order.paidTotal);
  });

  // 반올림 경계(.5) 검증: orderOddDiscount (A 1,000 / B 1,000 / C 2,000, 할인 1원)
  //   라인C 안분: 1 × 2,000 / 4,000 = 0.5 → ROUND_HALF_UP → 1
  //   라인C 단독 환불 = 2,000 − 1 = 1,999
  it("반올림 경계(.5): 라인C 단독 환불은 0.5를 올림해 1원 안분 → 1,999", () => {
    const refund = calcRefundAmount(orderOddDiscount(), [
      { sku: "SK-C", qty: 1 },
    ]);
    expect(refund).toBe(1999);
  });

  // 반올림 경계(.25) 검증: 라인A 단독 환불
  //   라인A 안분: 1 × 1,000 / 4,000 = 0.25 → 0
  //   라인A 단독 환불 = 1,000
  it("반올림 경계(.25): 라인A 단독 환불은 안분 0원 → 1,000", () => {
    const refund = calcRefundAmount(orderOddDiscount(), [
      { sku: "SK-A", qty: 1 },
    ]);
    expect(refund).toBe(1000);
  });

  // 라인별 ROUND_HALF_UP 기준 손계산: 라인A 0.25→0, 라인B 0.25→0, 합 0 → 환불 2,000.
  // 전체 안분(1 × 2,000 / 4,000 = 0.5 → 1)을 한 번에 반올림하면 1,999 가 된다.
  // 두 방식의 차이가 나는 케이스이므로 기대값은 라인별 기준을 따른다.
  // (구현이 다르면 실패가 정상 보고 대상이며, 여기서 테스트를 구현에 맞추지 않는다.)
  it("라인별 반올림: 라인A+B 환불은 각 라인 0.25→0 씩 → 2,000", () => {
    const refund = calcRefundAmount(orderOddDiscount(), [
      { sku: "SK-A", qty: 1 },
      { sku: "SK-B", qty: 1 },
    ]);
    expect(refund).toBe(2000);
  });

  // 전액환불(끝전 포함): 라인A 0 + 라인B 0 + 라인C 1 = 1 → 3,999 = paidTotal
  it("반올림 경계 주문의 전액환불은 결제 금액(3,999원)과 같다", () => {
    const order = orderOddDiscount();
    const refund = calcRefundAmount(order, [
      { sku: "SK-A", qty: 1 },
      { sku: "SK-B", qty: 1 },
      { sku: "SK-C", qty: 1 },
    ]);
    expect(refund).toBe(order.paidTotal);
  });
});
