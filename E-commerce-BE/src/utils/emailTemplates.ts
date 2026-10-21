// src/utils/emailTemplates.ts

export const getOTPEmailTemplate = (otp: string): string => {
	return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Your OTP Code</title>
        <style>
            body {
                font-family: Arial, sans-serif;
                background-color: #f4f4f4;
                margin: 0;
                padding: 0;
            }
            .container {
                max-width: 600px;
                margin: 20px auto;
                background-color: #ffffff;
                padding: 20px;
                border-radius: 8px;
                box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
            }
            .header {
                text-align: center;
                padding-bottom: 20px;
                border-bottom: 1px solid #dddddd;
            }
            .header h1 {
                margin: 0;
                color: #333333;
            }
            .content {
                padding: 20px 0;
                text-align: center;
            }
            .content p {
                color: #555555;
                line-height: 1.6;
            }
            .otp-code {
                display: inline-block;
                font-size: 24px;
                font-weight: bold;
                color: #ffffff;
                background-color: #007bff;
                padding: 10px 20px;
                margin: 20px 0;
                border-radius: 5px;
                letter-spacing: 2px;
            }
            .footer {
                text-align: center;
                padding-top: 20px;
                border-top: 1px solid #dddddd;
                font-size: 12px;
                color: #888888;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>TechEra</h1>
            </div>
            <div class="content">
                <p>Hello,</p>
                <p>Thank you for registering with us. Please use the following One-Time Password (OTP) to complete your action. This OTP is valid for 5 minutes.</p>
                <div class="otp-code">${otp}</div>
                <p>If you did not request this OTP, please ignore this email.</p>
            </div>
            <div class="footer">
                <p>&copy; ${new Date().getFullYear()} TechEra. All rights reserved.</p>
                <p>123 Tech Street, Silicon Valley, CA 94105</p>
            </div>
        </div>
    </body>
    </html>
    `;
};
export const getOrderConfirmationEmailTemplate = (orderData: {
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
}): string => {
	const formatCurrency = (amount: number) => `₫${amount.toLocaleString("vi-VN")}`;
	const currentDate = orderData.orderDate || new Date().toLocaleDateString("vi-VN");

	return `
	<!DOCTYPE html>
	<html lang="vi">
	<head>
		<meta charset="UTF-8">
		<meta name="viewport" content="width=device-width, initial-scale=1.0">
		<title>Xác nhận đơn hàng #${orderData.orderNumber}</title>
		<style>
			* {
				margin: 0;
				padding: 0;
				box-sizing: border-box;
			}
			body {
				font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
				background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
				margin: 0;
				padding: 40px 20px;
				color: #333;
			}
			.email-wrapper {
				max-width: 650px;
				margin: 0 auto;
				background: #ffffff;
				border-radius: 16px;
				overflow: hidden;
				box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
			}
			.header {
				background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
				padding: 40px 30px;
				text-align: center;
				color: white;
			}
			.header-icon {
				width: 80px;
				height: 80px;
				background: rgba(255, 255, 255, 0.2);
				border-radius: 50%;
				margin: 0 auto 20px;
				display: flex;
				align-items: center;
				justify-content: center;
				font-size: 40px;
				backdrop-filter: blur(10px);
			}
			.header h1 {
				font-size: 28px;
				font-weight: 600;
				margin-bottom: 8px;
				letter-spacing: -0.5px;
			}
			.header p {
				font-size: 16px;
				opacity: 0.95;
				font-weight: 300;
			}
			.content {
				padding: 40px 30px;
			}
			.greeting {
				font-size: 16px;
				line-height: 1.8;
				color: #555;
				margin-bottom: 30px;
				padding: 20px;
				background: #f8f9ff;
				border-left: 4px solid #667eea;
				border-radius: 8px;
			}
			.greeting strong {
				color: #667eea;
				font-weight: 600;
			}
			.order-section {
				margin: 30px 0;
			}
			.section-title {
				font-size: 14px;
				font-weight: 600;
				color: #667eea;
				text-transform: uppercase;
				letter-spacing: 1px;
				margin-bottom: 20px;
				padding-bottom: 12px;
				border-bottom: 2px solid #e8ecff;
			}
			.order-details {
				background: #ffffff;
				border-radius: 12px;
				border: 1px solid #e8ecff;
				overflow: hidden;
			}
			.detail-row {
				display: flex;
				justify-content: space-between;
				align-items: center;
				padding: 16px 20px;
				border-bottom: 1px solid #f5f7ff;
				transition: background 0.2s;
			}
			.detail-row:hover {
				background: #fafbff;
			}
			.detail-row:last-child {
				border-bottom: none;
			}
			.detail-label {
				font-size: 14px;
				color: #666;
				font-weight: 400;
			}
			.detail-value {
				font-size: 15px;
				color: #333;
				font-weight: 600;
				text-align: right;
			}
			.coupon-badge {
				display: inline-block;
				background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
				color: white;
				padding: 6px 14px;
				border-radius: 20px;
				font-size: 13px;
				font-weight: 600;
				letter-spacing: 0.5px;
			}
			.total-section {
				margin-top: 20px;
				background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
				border-radius: 12px;
				padding: 24px;
				display: flex;
				justify-content: space-between;
				align-items: center;
				box-shadow: 0 8px 24px rgba(102, 126, 234, 0.3);
			}
			.total-label {
				font-size: 16px;
				color: white;
				font-weight: 500;
				letter-spacing: 0.5px;
			}
			.total-value {
				font-size: 28px;
				color: white;
				font-weight: 700;
				letter-spacing: -0.5px;
			}
			.footer {
				background: #f8f9ff;
				padding: 30px;
				text-align: center;
				color: #666;
				font-size: 14px;
				line-height: 1.6;
			}
			.footer-divider {
				width: 60px;
				height: 3px;
				background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
				margin: 0 auto 20px;
				border-radius: 2px;
			}
			.product-preview {
				display: flex;
				align-items: center;
				background: #ffffff;
				border: 1px solid #e8ecff;
				border-radius: 12px;
				padding: 20px;
				margin: 20px 0;
			}
			.product-image {
				margin-right: 15px;
				flex-shrink: 0;
			}
			.product-info {
				flex: 1;
			}
			@media only screen and (max-width: 600px) {
				body {
					padding: 20px 10px;
				}
				.header {
					padding: 30px 20px;
				}
				.header h1 {
					font-size: 24px;
				}
				.content {
					padding: 30px 20px;
				}
				.total-value {
					font-size: 24px;
				}
			}
		</style>
	</head>
	<body>
		<div class="email-wrapper">
			<div class="header">
				<div class="header-icon">✓</div>
				<h1>Đặt hàng thành công!</h1>
				<p>Cảm ơn bạn đã tin tưởng và mua sắm</p>
			</div>
			
			<div class="content">
				<div class="greeting">
					Xin chào <strong>${orderData.customerName}</strong>,<br><br>
					Đơn hàng <strong>#${
						orderData.orderNumber
					}</strong> của bạn đã được đặt thành công vào ngày <strong>${currentDate}</strong>. Chúng tôi đang xử lý đơn hàng và sẽ thông báo cho bạn ngay khi có cập nhật.
				</div>
				
				${
					orderData.productImage && orderData.productName
						? `
				<div class="product-preview">
					<div class="product-image">
						<img src="${orderData.productImage}" alt="${orderData.productName}" style="width: 400px; height: 200px; object-fit: cover; border-radius: 8px; border: 1px solid #eee;">
					</div>
					<div class="product-info">
						<h4 style="margin: 10px 0 5px 0; color: #333; font-size: 16px;">${orderData.productName}</h4>
						<p style="color: #666; font-size: 14px; margin: 0;">Sản phẩm đã đặt</p>
					</div>
				</div>
				`
						: ""
				}
				
				<div class="order-section">
					<div class="section-title">Thông tin đơn hàng</div>
					
					<div class="order-details">
						<div class="detail-row">
							<span class="detail-label">Mã đơn hàng</span>
							<span class="detail-value">${orderData.orderNumber}</span>
						</div>
						
						<div class="detail-row">
							<span class="detail-label">Ngày đặt hàng</span>
							<span class="detail-value">${currentDate}</span>
						</div>
						
						${
							orderData.subtotalAmount
								? `
						<div class="detail-row">
							<span class="detail-label">Tổng tiền hàng</span>
							<span class="detail-value">${formatCurrency(orderData.subtotalAmount)}</span>
						</div>
						`
								: ""
						}
						
						${
							orderData.discountAmount && orderData.discountAmount > 0
								? `
						<div class="detail-row">
							<span class="detail-label">Giảm giá (Voucher)</span>
							<span class="detail-value" style="color: #f5576c;">-${formatCurrency(orderData.discountAmount)}</span>
						</div>
						`
								: ""
						}
						
						${
							orderData.couponCode
								? `
						<div class="detail-row">
							<span class="detail-label">Mã giảm giá</span>
							<span class="detail-value"><span class="coupon-badge">${orderData.couponCode}</span></span>
						</div>
						`
								: ""
						}
						
						<div class="detail-row">
							<span class="detail-label">Phí vận chuyển</span>
							<span class="detail-value">${formatCurrency(orderData.shippingFee || 0)}</span>
						</div>
					</div>
					
					<div class="total-section">
						<span class="total-label">Tổng thanh toán</span>
						<span class="total-value">${formatCurrency(orderData.totalAmount)}</span>
					</div>
				</div>
			</div>
			
			<div class="footer">
				<div class="footer-divider"></div>
				<p>Nếu bạn có bất kỳ câu hỏi nào, đừng ngần ngại liên hệ với chúng tôi.<br>
				Chúng tôi luôn sẵn sàng hỗ trợ bạn!</p>
			</div>
		</div>
	</body>
	</html>
	`;
};
