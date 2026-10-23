import { LessThan } from "typeorm";
import AppDataSource from "../config/database";
import { Order, OrderStatus, PaymentMethod } from "../entities/Order";
import { OrderService } from "./order.service";

/**
 * Sweep nền tự huỷ đơn MoMo TREO: đơn paymentMethod=MoMo còn ở trạng thái
 * PENDING quá 60 PHÚT mà không có callback thành công/thất bại nào về
 * (user bỏ ngang ở cổng thanh toán) sẽ bị chuyển CANCELLED + hoàn kho qua
 * đúng cơ chế chống hoàn trùng của OrderService (cancelOrderWithStockRestore)
 * nên không thể hoàn kho hai lần kể cả khi IPN/return về đúng lúc sweep chạy.
 * Đơn COD PENDING tuyệt đối không bị đụng: với COD, PENDING là trạng thái
 * chờ xác nhận/giao hàng bình thường, không phải đơn treo thanh toán.
 *
 * QUYẾT ĐỊNH KỸ THUẬT: ngưỡng hết hạn = 60 phút kể từ lúc tạo đơn, chu kỳ
 * quét = 5 phút. Sweep không bao giờ làm sập server: toàn thân bọc
 * try/catch, lỗi ở từng đơn cũng chỉ log rồi bỏ qua.
 */
const EXPIRY_THRESHOLD_MS = 60 * 60 * 1000;
const SWEEP_INTERVAL_MS = 5 * 60 * 1000;
const EXPIRY_CANCEL_REASON = "Auto-cancelled: MoMo payment not completed within 60 minutes";

let orderService: OrderService | null = null;

function getOrderService(): OrderService {
	if (!orderService) {
		orderService = new OrderService();
	}
	return orderService;
}

async function sweepExpiredMoMoOrders(): Promise<void> {
	try {
		const cutoff = new Date(Date.now() - EXPIRY_THRESHOLD_MS);
		const expiredOrders = await AppDataSource.getRepository(Order).find({
			where: {
				paymentMethod: PaymentMethod.MOMO,
				status: OrderStatus.PENDING,
				createdAt: LessThan(cutoff),
			},
		});

		for (const order of expiredOrders) {
			try {
				const transitioned = await getOrderService().cancelOrderWithStockRestore(order.id, {
					cancelledAt: new Date(),
					cancelReason: EXPIRY_CANCEL_REASON,
				});
				if (transitioned) {
					console.log(
						`[OrderExpiry] Đã tự huỷ đơn MoMo treo ${order.orderNumber} (tạo lúc ${order.createdAt.toISOString()}) và hoàn kho`,
					);
				}
			} catch (error) {
				console.error(`[OrderExpiry] Lỗi khi tự huỷ đơn ${order.orderNumber}:`, error);
			}
		}
	} catch (error) {
		console.error("[OrderExpiry] Sweep failed:", error);
	}
}

export function startOrderExpirySweep(): void {
	void sweepExpiredMoMoOrders();
	const timer = setInterval(() => {
		void sweepExpiredMoMoOrders();
	}, SWEEP_INTERVAL_MS);
	if (typeof timer.unref === "function") {
		timer.unref();
	}
	console.log("[OrderExpiry] Sweep đơn MoMo treo đã khởi động (quét mỗi 5 phút, hạn 60 phút)");
}
