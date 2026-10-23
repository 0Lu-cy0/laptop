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

/**
 * Mock MoMo chỉ bật khi MOCK_MOMO_PAYMENT=true VÀ NODE_ENV=development.
 * Dùng chung cho createPayment (sinh payUrl mock), trang giả lập
 * GET /api/payment/momo/mock/:orderNumber và các route công cụ mock.
 */
export function isMockMomoEnabled(): boolean {
	return process.env.MOCK_MOMO_PAYMENT === "true" && process.env.NODE_ENV === "development";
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

		if (isMockMomoEnabled()) {
			// Trang giả lập được phục vụ qua route thật của BE
			// (GET /api/payment/momo/mock/:orderNumber) thay cho data: URL.
			// Lý do: Chrome chặn điều hướng top-frame tới data: URL, và data
			// URL bị cắt tại ký tự '#' đầu tiên nên trang mock cũ không dùng
			// được bằng trình duyệt thật.
			const apiBase = (process.env.API_URL || "").replace(/\/+$/, "");
			const mockPayUrl = `${apiBase}/api/payment/momo/mock/${encodeURIComponent(orderId)}`;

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
		const requestType = "captureWallet";
		const integerAmount = Math.round(Number(amount));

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


		const signature = crypto.createHmac("sha256", this.secretKey).update(rawSignature).digest("hex");

		const requestBody = {
			partnerCode: this.partnerCode,
			requestId,
			amount: integerAmount,
			orderId,
			orderInfo,
			redirectUrl: redirectUrl,
			ipnUrl: ipnUrl,
			requestType,
			extraData,
			lang: "vi",
			signature,
		};
		try {

			const response = await axios.post(this.endpoint, requestBody, {
				headers: {
					"Content-Type": "application/json",
					"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
					Accept: "application/json",
					"Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
				},
				timeout: 30000,
			});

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

		if (signature === "mock_signature" && process.env.MOCK_MOMO_PAYMENT === "true") {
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
