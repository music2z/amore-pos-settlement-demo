import { describe, expect, it } from "vitest";
import { closeDay, type PosTx } from "../../src/settlement/daily-close";
import { orderNoDiscount, orderWithCoupon, orderWithCouponAndMembership } from "../fixtures/orders";

const STORE = "ST-1042";
const DATE = "2026-11-28";

const sales = (): PosTx[] => [
  { kind: "SALE", txId: "S-0031", order: orderNoDiscount() }, // 62,000 카드
  { kind: "SALE", txId: "S-0087", order: orderWithCoupon() }, // 86,000 − 8,600 카드
  { kind: "SALE", txId: "S-0112", order: orderWithCouponAndMembership() }, // 86,000 − 12,900 간편결제
];

const refund = (txId: string, amount: number, payMethod: "CARD" | "EASY_PAY" = "CARD"): PosTx => ({
  kind: "REFUND",
  txId,
  orderId: "O-DEMO",
  storeId: STORE,
  businessDate: DATE,
  refundType: "PARTIAL",
  amount,
  payMethod,
});

describe("closeDay", () => {
  it("거래가 없으면 모두 0", () => {
    const r = closeDay(STORE, DATE, []);
    expect(r.saleCount).toBe(0);
    expect(r.netSales).toBe(0);
  });

  it("판매 건수와 정가 매출을 집계", () => {
    const r = closeDay(STORE, DATE, sales());
    expect(r.saleCount).toBe(3);
    expect(r.grossSales).toBe(234000);
  });

  it("주문 할인을 합산", () => {
    expect(closeDay(STORE, DATE, sales()).discountTotal).toBe(21500);
  });

  it("순매출 = 정가 − 할인 − 환불", () => {
    const r = closeDay(STORE, DATE, [...sales(), refund("R-0001", 24000)]);
    expect(r.netSales).toBe(234000 - 21500 - 24000);
  });

  it("환불 건수와 금액을 집계", () => {
    const r = closeDay(STORE, DATE, [...sales(), refund("R-0001", 24000), refund("R-0002", 5000)]);
    expect(r.refundCount).toBe(2);
    expect(r.refundTotal).toBe(29000);
  });

  it("결제수단별 금액은 결제 금액 기준", () => {
    const r = closeDay(STORE, DATE, sales());
    expect(r.byPayMethod.CARD).toBe(62000 + 77400);
    expect(r.byPayMethod.EASY_PAY).toBe(73100);
  });

  it("환불은 해당 결제수단 금액에서 뺀다", () => {
    const r = closeDay(STORE, DATE, [...sales(), refund("R-0003", 10000, "EASY_PAY")]);
    expect(r.byPayMethod.EASY_PAY).toBe(63100);
  });

  it("다른 매장 거래는 제외", () => {
    const other = orderNoDiscount();
    other.storeId = "ST-2001";
    const r = closeDay(STORE, DATE, [...sales(), { kind: "SALE", txId: "S-9999", order: other }]);
    expect(r.saleCount).toBe(3);
  });

  it("다른 영업일 거래는 제외", () => {
    const r = closeDay(STORE, "2026-11-29", sales());
    expect(r.saleCount).toBe(0);
  });

  it("같은 거래번호가 두 번 오면 오류", () => {
    const s = sales();
    expect(() => closeDay(STORE, DATE, [...s, s[0]])).toThrow(/중복/);
  });

  it("VAN 수수료는 승인·취소 건별 합계", () => {
    const r = closeDay(STORE, DATE, [...sales(), refund("R-0001", 24000)]);
    // 카드 승인 2 × 110 + 간편결제 승인 1 × 90 + 카드 취소 1 × 110
    expect(r.vanFeeTotal).toBe(420);
  });
});
