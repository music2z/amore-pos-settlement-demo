/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, RefundLine } from "./types";

/**
 * 환불 금액 = 환불 라인 금액 합 − 환불 라인 할인 합 (정산 기준서 4.2)
 * 1) 주문 전체 라인별로 discountTotal 을 금액 비율로 안분, 원 단위 반올림(ROUND_HALF_UP).
 * 2) 안분 합과 discountTotal 의 차이(끝전)는 금액이 가장 큰 라인(동률이면 앞선 라인)에 가감.
 * 3) 환불 라인 할인 = 주문 라인 할인 × (환불 수량 / 주문 수량), 원 단위 반올림.
 *    전량 환불이면 라인 할인 그대로.
 */
export function calcRefundAmount(order: Order, lines: RefundLine[]): number {
  const refundGross = lines.reduce((sum, l) => {
    const item = order.items.find((i) => i.sku === l.sku)!;
    return sum + item.unitPrice * l.qty;
  }, 0);

  const orderGross = order.items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  if (!order.discountTotal || orderGross <= 0) return refundGross;

  const amounts = order.items.map((i) => i.unitPrice * i.qty);
  const lineDiscounts = amounts.map((a) =>
    Math.round((order.discountTotal * a) / orderGross),
  );
  const remainder =
    order.discountTotal - lineDiscounts.reduce((s, d) => s + d, 0);
  if (remainder !== 0) {
    let maxIdx = 0;
    for (let k = 1; k < amounts.length; k++) {
      if (amounts[k] > amounts[maxIdx]) maxIdx = k;
    }
    lineDiscounts[maxIdx] += remainder;
  }

  const refundDiscount = lines.reduce((sum, l) => {
    const idx = order.items.findIndex((i) => i.sku === l.sku);
    const item = order.items[idx];
    const d = lineDiscounts[idx];
    return sum + (l.qty === item.qty ? d : Math.round((d * l.qty) / item.qty));
  }, 0);

  return refundGross - refundDiscount;
}
