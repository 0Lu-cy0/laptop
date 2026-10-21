import crypto from "crypto";
import axios from "axios";

export interface MoMoPaymentRequest {
	orderId: string;
	amount: number;
	orderInfo: string;
	redirectUrl: string;
	ipnUrl: string;
	extraData?: string;
}

export interface MoMoPaymentResponse {
	partnerCode: string;
	orderId: string;
	requestId: string;
	amount: number;
	responseTime: number;
	message: string;
	resultCode: number;
	payUrl?: string;
	deeplink?: string;
	qrCodeUrl?: string;
}

export class MoMoPaymentService {
	private partnerCode: string;
	private accessKey: string;
	private secretKey: string;
	private endpoint: string;

	constructor() {
		this.partnerCode = process.env.MOMO_PARTNER_CODE!;
		this.accessKey = process.env.MOMO_ACCESS_KEY!;
		this.secretKey = process.env.MOMO_SECRET_KEY!;
		this.endpoint = process.env.MOMO_ENDPOINT || "https://test-payment.momo.vn/v2/gateway/api/create";
	}

	async createPayment(paymentData: MoMoPaymentRequest): Promise<MoMoPaymentResponse> {
		const { orderId, amount, orderInfo, redirectUrl, ipnUrl, extraData = "" } = paymentData;

		// MOCK MODE: Chỉ mock khi có biến MOCK_MOMO_PAYMENT=true
		const shouldMock = process.env.MOCK_MOMO_PAYMENT === "true";
		if (shouldMock && process.env.NODE_ENV === "development") {
			console.log("🎯 DEVELOPMENT MODE: Using MoMo mock response");

			// ✅ Tạo mock payment URL với format đúng - không duplicate orderNumber
			const successUrl = `${redirectUrl}${redirectUrl.includes("?") ? "&" : "?"}resultCode=0`;
			const failUrl = `${redirectUrl}${redirectUrl.includes("?") ? "&" : "?"}resultCode=1`;

			const mockPayUrl = `data:text/html,<html><head><script>
				function handlePayment(resultCode) {
					// Tạo form ẩn để POST callback
					const form = document.createElement('form');
					form.method = 'POST';
					form.action = '${ipnUrl}';
					form.style.display = 'none';
					
					const fields = {
						orderId: '${orderId}',
						resultCode: resultCode,
						message: resultCode === 0 ? 'Success' : 'Failed',
						transId: 'MOCK_' + Date.now(),
						amount: ${Math.round(Number(amount))},
						signature: 'mock_signature'
					};
					
					for (const [key, value] of Object.entries(fields)) {
						const input = document.createElement('input');
						input.type = 'hidden';
						input.name = key;
						input.value = value;
						form.appendChild(input);
					}
					
					document.body.appendChild(form);
					
					// Submit form callback trước
					form.submit();
					
					// Sau 500ms redirect về frontend
					setTimeout(() => {
						window.location.href = resultCode === 0 ? '${successUrl}' : '${failUrl}';
					}, 500);
				}
			</script></head><body style="font-family:Arial;padding:20px;text-align:center">
				<h2>🎉 Mock MoMo Payment</h2>
				<p><strong>Order:</strong> ${orderId}</p>
				<p><strong>Amount:</strong> ${Math.round(Number(amount)).toLocaleString()} VND</p>
				<div style="margin:20px">
					<button onclick="handlePayment(0)" 
					   style="background:#d82d8b;color:white;padding:10px 20px;border:none;border-radius:5px;margin:10px;cursor:pointer;font-size:16px">
					   ✅ Thanh toán thành công
					</button>
					<br><br>
					<button onclick="handlePayment(1)" 
					   style="background:#ccc;color:black;padding:10px 20px;border:none;border-radius:5px;margin:10px;cursor:pointer;font-size:16px">
					   ❌ Thanh toán thất bại  
					</button>
				</div>
				<p style="color:#666;font-size:12px">Development Mode - Mock Payment</p>
			</body></html>`;

			return {
				partnerCode: this.partnerCode,
				orderId,
				requestId: `${orderId}_${Date.now()}`,
				amount: Math.round(Number(amount)),
				responseTime: Date.now(),
				message: "Successful.",
				resultCode: 0,
				payUrl: mockPayUrl,
			};
		}

		const requestId = `${orderId}_${Date.now()}`;
		const requestType = "captureWallet"; // ✅ Sửa theo MoMo v2 chuẩn
		const integerAmount = Math.round(Number(amount));

		// ✅ MoMo v2 signature order chuẩn với field names đúng
		const rawSignature = [
			`accessKey=${this.accessKey}`,
			`amount=${integerAmount}`,
			`extraData=${extraData}`,
			`ipnUrl=${ipnUrl}`,
			`orderId=${orderId}`,
			`orderInfo=${orderInfo}`,
			`partnerCode=${this.partnerCode}`,
			`redirectUrl=${redirectUrl}`,
			`requestId=${requestId}`,
			`requestType=${requestType}`,
		].join("&");

		console.log("🎯 Raw signature string:", rawSignature);
		console.log("🎯 Secret key:", this.secretKey);

		const signature = crypto.createHmac("sha256", this.secretKey).update(rawSignature).digest("hex");
		console.log("🎯 Generated signature:", signature);

		const requestBody = {
			partnerCode: this.partnerCode,
			// ✅ Bỏ accessKey - chỉ dùng để ký signature
			requestId,
			amount: integerAmount, // ✅ Số nguyên, không phải string
			orderId,
			orderInfo,
			redirectUrl: redirectUrl, // ✅ Đúng field name
			ipnUrl: ipnUrl, // ✅ Đúng field name
			requestType,
			extraData,
			lang: "vi",
			signature,
		};
		try {
			console.log("🎯 MoMo Request Body:", JSON.stringify(requestBody, null, 2));
			console.log("🎯 MoMo Endpoint:", this.endpoint);

			const response = await axios.post(this.endpoint, requestBody, {
				headers: {
					"Content-Type": "application/json",
					"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
					Accept: "application/json",
					"Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
				},
				timeout: 30000,
			});

			console.log("🎯 MoMo Response:", JSON.stringify(response.data, null, 2));
			return response.data;
		} catch (error) {
			console.error("🚨 MoMo Error Details:", {
				message: error.message,
				response: error.response?.data,
				status: error.response?.status,
				config: {
					url: error.config?.url,
					method: error.config?.method,
					data: error.config?.data,
				},
			});
			throw new Error(`MoMo payment creation failed: ${error.message}`);
		}
	}

	verifySignature(data: any): boolean {
		const { signature } = data;

		// Mock mode: Accept mock_signature
		if (signature === "mock_signature" && process.env.MOCK_MOMO_PAYMENT === "true") {
			console.log("✅ Mock signature accepted");
			return true;
		}

		const {
			partnerCode,
			orderId,
			requestId,
			amount,
			orderInfo,
			orderType,
			transId,
			resultCode,
			message,
			payType,
			responseTime,
			extraData,
		} = data;

		const rawSignature = [
			`accessKey=${this.accessKey}`,
			`amount=${amount}`,
			`extraData=${extraData}`,
			`message=${message}`,
			`orderId=${orderId}`,
			`orderInfo=${orderInfo}`,
			`orderType=${orderType}`,
			`partnerCode=${partnerCode}`,
			`payType=${payType}`,
			`requestId=${requestId}`,
			`responseTime=${responseTime}`,
			`resultCode=${resultCode}`,
			`transId=${transId}`,
		].join("&");

		const expectedSignature = crypto.createHmac("sha256", this.secretKey).update(rawSignature).digest("hex");

		return signature === expectedSignature;
	}

	async queryPaymentStatus(orderId: string, requestId: string) {
		const rawSignature = [
			`accessKey=${this.accessKey}`,
			`orderId=${orderId}`,
			`partnerCode=${this.partnerCode}`,
			`requestId=${requestId}`,
		].join("&");

		const signature = crypto.createHmac("sha256", this.secretKey).update(rawSignature).digest("hex");

		const requestBody = {
			partnerCode: this.partnerCode,
			requestId,
			orderId,
			lang: "vi",
			signature,
		};

		try {
			const response = await axios.post("https://test-payment.momo.vn/v2/gateway/api/query", requestBody, {
				headers: {
					"Content-Type": "application/json",
				},
				timeout: 30000,
			});

			return response.data;
		} catch (error) {
			throw new Error(`MoMo payment query failed: ${error.message}`);
		}
	}

	isPaymentSuccessful(resultCode: number): boolean {
		return resultCode === 0;
	}
}
