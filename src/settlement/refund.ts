/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, RefundLine } from "./types";

/** 환불 금액 = 환불 라인 합계 − 주문 할인 안분액 (원 단위 정수) */
export function calcRefundAmount(order: Order, lines: RefundLine[]): number {
  const gross = lines.reduce((sum, l) => {
    const item = order.items.find((i) => i.sku === l.sku)!;
    return sum + item.unitPrice * l.qty;
  }, 0);
  const orderTotal = order.items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  if (!order.discountTotal || orderTotal === 0) return gross;

  // 정산 기준서 4.2: 주문 전체 라인 금액 비율로 discountTotal 안분 (정수 연산 ROUND_HALF_UP)
  const D = order.discountTotal;
  const amts = order.items.map((i) => i.unitPrice * i.qty);
  const lineDisc = amts.map((a) => Math.floor((2 * D * a + orderTotal) / (2 * orderTotal)));

  // 끝전(discountTotal - 안분 합)은 금액이 가장 큰 라인(동률이면 앞선 라인)에 가산
  const remainder = D - lineDisc.reduce((s, d) => s + d, 0);
  if (remainder !== 0) {
    let maxIdx = 0;
    for (let k = 1; k < amts.length; k++) if (amts[k] > amts[maxIdx]) maxIdx = k;
    lineDisc[maxIdx] += remainder;
  }

  // 환불 할인: 라인 할인 × 환불수량/라인수량 을 원 단위 ROUND_HALF_UP 정수 처리.
  // 전량환불(r === q)이면 정확히 라인 할인 전체가 되어 paidTotal 과 일치한다.
  let refundDiscount = 0;
  for (const l of lines) {
    const idx = order.items.findIndex((i) => i.sku === l.sku);
    const q = order.items[idx].qty;
    refundDiscount += Math.floor((2 * lineDisc[idx] * l.qty + q) / (2 * q));
  }
  return gross - refundDiscount;
}
