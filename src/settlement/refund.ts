/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, RefundLine } from "./types";

/**
 * 환불 금액 = 환불 라인 금액 합(refundGross) − 안분 할인액.
 * 안분 할인액 = round(discountTotal × refundGross / orderGross)
 */
export function calcRefundAmount(order: Order, lines: RefundLine[]): number {
  const refundGross = lines.reduce((sum, l) => {
    const item = order.items.find((i) => i.sku === l.sku)!;
    return sum + item.unitPrice * l.qty;
  }, 0);
  const orderGross = order.items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
  if (orderGross <= 0 || !order.discountTotal) return refundGross;
  const share = Math.round((order.discountTotal * refundGross) / orderGross);
  return refundGross - share;
}
