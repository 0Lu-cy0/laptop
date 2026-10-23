import { Request, Response } from "express";
import { OrderService } from "../services/order.service";
import { isMockMomoEnabled } from "../services/momo-payment.service";

const orderService = new OrderService();

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

/**
 * Trang giả lập cổng MoMo (chỉ khi mock bật — xem isMockMomoEnabled).
 * GET /api/payment/momo/mock/:orderNumber
 *
 * Thay cho trang đóng gói trong data: URL trước đây (Chrome chặn điều
 * hướng top-frame tới data: và data URL bị cắt tại ký tự '#'). Trang
 * này được phục vụ qua route thật của BE; hai nút bấm POST callback về
 * đúng đường IPN mock hiện có (/api/payment/momo/callback, chữ ký
 * mock_signature) rồi điều hướng trình duyệt về trang kết quả của FE
 * kèm resultCode — giữ đúng hợp đồng luồng mock cũ.
 */
export const getMockPaymentPage = async (req: Request, res: Response) => {
	if (!isMockMomoEnabled()) {
		return res.status(404).type("text/plain").send("Not found");
	}

	const { orderNumber } = req.params;

	try {
		const order = await orderService.getOrderByNumber(orderNumber);
		const amount = Math.round(Number((order as any).totalAmount));

		const clientUrl = (process.env.CLIENT_URL || "").replace(/\/+$/, "");
		const apiUrl = (process.env.API_URL || "").replace(/\/+$/, "");
		const ipnUrl = `${apiUrl}/api/payment/momo/callback`;
		const successReturnUrl = `${clientUrl}/order-success?orderNumber=${encodeURIComponent(orderNumber)}&resultCode=0`;
		const failReturnUrl = `${clientUrl}/order-success?orderNumber=${encodeURIComponent(orderNumber)}&resultCode=1`;

		const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mock MoMo Payment</title>
<script>
async function handlePayment(resultCode) {
	document.getElementById("btn-success").disabled = true;
	document.getElementById("btn-fail").disabled = true;
	const body = new URLSearchParams({
		orderId: ${JSON.stringify(orderNumber)},
		resultCode: String(resultCode),
		message: resultCode === 0 ? "Success" : "Failed",
		transId: "MOCK_" + Date.now(),
		amount: ${JSON.stringify(String(amount))},
		signature: "mock_signature",
	});
	try {
		await fetch(${JSON.stringify(ipnUrl)}, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: body.toString(),
		});
	} catch (e) { /* IPN mock lỗi vẫn điều hướng về FE như luồng cũ */ }
	window.location.href = resultCode === 0 ? ${JSON.stringify(successReturnUrl)} : ${JSON.stringify(failReturnUrl)};
}
</script>
</head>
<body style="font-family:Arial;padding:20px;text-align:center">
<h2>🎉 Mock MoMo Payment</h2>
<p><strong>Order:</strong> ${escapeHtml(orderNumber)}</p>
<p><strong>Amount:</strong> ${escapeHtml(amount.toLocaleString("en-US"))} VND</p>
<div style="margin:20px">
<button id="btn-success" onclick="handlePayment(0)" style="background:#d82d8b;color:white;padding:10px 20px;border:none;border-radius:5px;margin:10px;cursor:pointer;font-size:16px">✅ Thanh toán thành công</button>
<br><br>
<button id="btn-fail" onclick="handlePayment(1)" style="background:#ccc;color:black;padding:10px 20px;border:none;border-radius:5px;margin:10px;cursor:pointer;font-size:16px">❌ Thanh toán thất bại</button>
</div>
<p style="color:#666;font-size:12px">Development Mode - Mock Payment</p>
</body>
</html>`;

		// CSP riêng cho trang công cụ mock này (không đổi CSP toàn cục):
		// trang cần inline script + fetch về đúng origin của BE (ipnUrl).
		// Helmet mặc định (script-src 'self', script-src-attr 'none') sẽ
		// chặn cả script lẫn onclick inline khiến hai nút chết.
		let connectSrc = "'self'";
		try {
			connectSrc += " " + new URL(ipnUrl).origin;
		} catch {
			/* ipnUrl sai định dạng — giữ 'self' */
		}
		res.setHeader(
			"Content-Security-Policy",
			`default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src ${connectSrc}; base-uri 'none'; frame-ancestors 'none'`,
		);

		return res.type("html").send(html);
	} catch (error) {
		return res
			.status(404)
			.type("html")
			.send('<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Mock MoMo Payment</title></head><body style="font-family:Arial;padding:20px;text-align:center"><h2>Không tìm thấy đơn hàng</h2><p>Đơn ' + escapeHtml(orderNumber) + ' không tồn tại.</p></body></html>');
	}
};
