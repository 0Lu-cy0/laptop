// src/services/email.service.ts
import nodemailer from "nodemailer";
import { getOTPEmailTemplate, getOrderConfirmationEmailTemplate } from "../utils/emailTemplates";
import { logger } from "../config/logger";

class EmailService {
	private transporter;

	constructor() {
		// Option 1: Sử dụng Gmail service
		this.transporter = nodemailer.createTransport({
			service: "gmail",
			auth: {
				user: process.env.MAIL_USER,
				pass: process.env.MAIL_PASSWORD,
			},
		});
	}

	// Gửi email OTP đặt lại mật khẩu
	async sendPasswordResetOTP(to: string, otp: string): Promise<void> {
		const mailOptions = {
			from: `"TechEra" <${process.env.MAIL_FROM || process.env.MAIL_USER}>`,
			to: to,
			subject: "Your Password Reset OTP",
			html: getOTPEmailTemplate(otp),
		};

		try {
			logger.info(`Sending password reset OTP to ${to}`);
			await this.transporter.sendMail(mailOptions);
			logger.info(`Email sent successfully to ${to}`);
		} catch (error) {
			logger.error(`Error sending email to ${to}:`, error);
			// In a real application, you might want to throw an error
			// or handle it in a way that the user is notified.
			throw new Error("Failed to send email.");
		}
	}

	// Gửi email xác nhận đơn hàng
	async sendOrderConfirmation(
		to: string,
		orderData: {
			orderNumber: string;
			customerName: string;
			subtotalAmount?: number;
			totalAmount: number;
			discountAmount?: number;
			couponCode?: string;
			shippingFee?: number;
			orderDate?: string;
			productImage?: string;
			productName?: string;
		},
	): Promise<void> {
		const mailOptions = {
			from: `"TechEra E-Commerce" <${process.env.MAIL_FROM || process.env.MAIL_USER}>`,
			to: to,
			subject: `✅ Xác nhận đơn hàng #${orderData.orderNumber} - TechEra`,
			html: getOrderConfirmationEmailTemplate(orderData),
		};

		try {
			logger.info(`Sending order confirmation email to ${to} for order ${orderData.orderNumber}`);
			await this.transporter.sendMail(mailOptions);
			logger.info(`Order confirmation email sent successfully to ${to}`);
		} catch (error) {
			logger.error(`Error sending order confirmation email to ${to}:`, error);
			// Don't throw error to avoid failing the order creation
			// Just log the error
		}
	}

	// Gửi email hủy đơn hàng
	async sendOrderCancellationEmail(
		to: string,
		orderData: {
			orderNumber: string;
			customerName: string;
			reason: string;
			totalAmount: number;
		},
	): Promise<void> {
		const mailOptions = {
			from: `"TechEra E-Commerce" <${process.env.MAIL_FROM || process.env.MAIL_USER}>`,
			to: to,
			subject: `❌ Đơn hàng #${orderData.orderNumber} đã bị hủy - TechEra`,
			html: `
				<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
					<div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center;">
						<h1 style="margin: 0;">Đơn hàng đã bị hủy</h1>
					</div>
					<div style="padding: 30px; background-color: #f9f9f9;">
						<p>Xin chào <strong>${orderData.customerName}</strong>,</p>
						<p>Đơn hàng <strong>#${orderData.orderNumber}</strong> của bạn đã bị hủy.</p>
						<div style="background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0;">
							<p style="margin: 0;"><strong>Lý do hủy:</strong></p>
							<p style="margin: 5px 0 0 0;">${orderData.reason}</p>
						</div>
						<p><strong>Số tiền:</strong> ${new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
							orderData.totalAmount,
						)}</p>
						<p>Nếu bạn đã thanh toán, số tiền sẽ được hoàn lại trong vòng 3-7 ngày làm việc.</p>
						<p>Nếu bạn có bất kỳ thắc mắc nào, vui lòng liên hệ với chúng tôi.</p>
						<p>Trân trọng,<br><strong>TechEra Team</strong></p>
					</div>
				</div>
			`,
		};

		try {
			logger.info(`Sending order cancellation email to ${to} for order ${orderData.orderNumber}`);
			await this.transporter.sendMail(mailOptions);
			logger.info(`Order cancellation email sent successfully to ${to}`);
		} catch (error) {
			logger.error(`Error sending order cancellation email to ${to}:`, error);
		}
	}
}

export default new EmailService();
