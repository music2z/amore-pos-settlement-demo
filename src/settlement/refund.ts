/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, RefundLine } from "./types";

/**
 * 환불 금액 = 환불 라인 금액 합계 − 주문 할인(discountTotal)의 비례 안분액.
 * 안분액은 원 단위 절사(Math.floor). 전액환불이면 안분액 = discountTotal 이므로 paidTotal 과 같다.
 */
export function calcRefundAmount(order: Order, lines: RefundLine[]): number {
  const refundGross = lines.reduce((sum, l) => {
    const item = order.items.find((i) => i.sku === l.sku)!;
    return sum + item.unitPrice * l.qty;
  }, 0);

  const orderGross = order.items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
  if (orderGross === 0 || order.discountTotal === 0) return refundGross;

  const share = Math.floor((order.discountTotal * refundGross) / orderGross);
  return refundGross - share;
}
