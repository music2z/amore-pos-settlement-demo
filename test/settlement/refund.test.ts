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

describe("calcRefundAmount 끝전/반올림 안분", () => {
  const mk = (
    items: { sku: string; unitPrice: number; qty: number }[],
    discountTotal: number,
  ): Order => ({
    orderId: "O-TEST",
    storeId: "ST-1042",
    businessDate: "2026-11-28",
    items: items.map((i) => ({ ...i, name: i.sku })),
    discounts: [],
    discountTotal,
    paidTotal: items.reduce((s, i) => s + i.unitPrice * i.qty, 0) - discountTotal,
    payMethod: "CARD",
  });

  it("픽스처 3라인 주문: 라인별 안분 결과 (2,882 / 2,882 / 4,237)", () => {
    const order = orderWithThreeLines();
    expect(calcRefundAmount(order, [{ sku: "SK-MIST-100", qty: 1 }])).toBe(30451);
    expect(calcRefundAmount(order, [{ sku: "SK-CLEANSER-150", qty: 1 }])).toBe(30451);
    expect(calcRefundAmount(order, [{ sku: "SK-SERUM-30", qty: 1 }])).toBe(44763);
  });

  it("끝전(+1)은 금액이 가장 큰 라인에 붙는다", () => {
    // 10/10/30, 할인 7 → 반올림 1/1/4 = 6, 끝전 +1 → 최대 라인(30)이 5
    const order = mk(
      [
        { sku: "A", unitPrice: 10, qty: 1 },
        { sku: "B", unitPrice: 10, qty: 1 },
        { sku: "C", unitPrice: 30, qty: 1 },
      ],
      7,
    );
    expect(calcRefundAmount(order, [{ sku: "C", qty: 1 }])).toBe(25);
    expect(calcRefundAmount(order, [{ sku: "A", qty: 1 }])).toBe(9);
    expect(calcRefundAmount(order, [{ sku: "B", qty: 1 }])).toBe(9);
  });

  it("동률이면 앞선 라인에 끝전이 붙는다 (-1)", () => {
    // 10/10/10, 할인 5 → 반올림 2/2/2 = 6, 끝전 -1 → 첫 라인이 1
    const order = mk(
      [
        { sku: "A", unitPrice: 10, qty: 1 },
        { sku: "B", unitPrice: 10, qty: 1 },
        { sku: "C", unitPrice: 10, qty: 1 },
      ],
      5,
    );
    expect(calcRefundAmount(order, [{ sku: "A", qty: 1 }])).toBe(9);
    expect(calcRefundAmount(order, [{ sku: "B", qty: 1 }])).toBe(8);
    expect(calcRefundAmount(order, [{ sku: "C", qty: 1 }])).toBe(8);
  });

  it("동률이면 앞선 라인에 끝전이 붙는다 (+1)", () => {
    // 10/10/10, 할인 4 → 1.33 → 1/1/1 = 3, 끝전 +1 → 첫 라인이 2
    const order = mk(
      [
        { sku: "A", unitPrice: 10, qty: 1 },
        { sku: "B", unitPrice: 10, qty: 1 },
        { sku: "C", unitPrice: 10, qty: 1 },
      ],
      4,
    );
    expect(calcRefundAmount(order, [{ sku: "A", qty: 1 }])).toBe(8);
    expect(calcRefundAmount(order, [{ sku: "B", qty: 1 }])).toBe(9);
  });

  it("환불 라인 할인은 half-up 반올림 (2.5 → 3)", () => {
    // 단일 라인 5,000 x 2, 할인 5 → 1개 환불 시 5 × 1/2 = 2.5 → 3
    const order = mk([{ sku: "A", unitPrice: 5000, qty: 2 }], 5);
    expect(calcRefundAmount(order, [{ sku: "A", qty: 1 }])).toBe(5000 - 3);
  });

  it("환불 라인 할인 반올림 내림 경계 (1.33 → 1)", () => {
    // 할인 4, 수량 3 중 1개 → 4/3 = 1.33 → 1
    const order = mk([{ sku: "A", unitPrice: 1000, qty: 3 }], 4);
    expect(calcRefundAmount(order, [{ sku: "A", qty: 1 }])).toBe(1000 - 1);
  });

  it("전량 환불이면 라인 할인 합 = discountTotal (환불액 = 결제액)", () => {
    const all = (o: Order) =>
      o.items.map((i) => ({ sku: i.sku, qty: i.qty }));
    const three = orderWithThreeLines();
    expect(calcRefundAmount(three, all(three))).toBe(three.paidTotal);

    const tie = mk(
      [
        { sku: "A", unitPrice: 10, qty: 1 },
        { sku: "B", unitPrice: 10, qty: 1 },
        { sku: "C", unitPrice: 10, qty: 1 },
      ],
      5,
    );
    expect(calcRefundAmount(tie, all(tie))).toBe(tie.paidTotal);

    const multiQty = mk([{ sku: "A", unitPrice: 5000, qty: 2 }], 5);
    expect(calcRefundAmount(multiQty, all(multiQty))).toBe(multiQty.paidTotal);
  });
});
