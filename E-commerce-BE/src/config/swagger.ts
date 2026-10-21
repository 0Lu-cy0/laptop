import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";
import { Application } from "express";

const options: swaggerJsdoc.Options = {
	definition: {
		openapi: "3.0.0",
		info: {
			title: "E-Commerce Laptop API",
			version: "1.0.0",
			description: "API documentation cho hệ thống bán laptop trực tuyến",
			contact: {
				name: "API Support",
				email: "support@ecommerce.com",
			},
		},
		servers: [
			{ url: "http://localhost:3052/api", description: "Development server" },
			{ url: "https://api.example.com/api", description: "Production server" },
		],
		components: {
			securitySchemes: {
				bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
				cookieAuth: { type: "apiKey", in: "cookie", name: "accessToken" },
			},
			schemas: {
				RegisterRequest: {
					type: "object",
					required: ["firstName", "lastName", "email", "phoneNumber", "password"],
					properties: {
						firstName: { type: "string", example: "John" },
						lastName: { type: "string", example: "Doe" },
						email: { type: "string", format: "email", example: "john@example.com" },
						phoneNumber: { type: "string", example: "0123456789" },
						password: { type: "string", format: "password", minLength: 8, example: "Password123" },
					},
				},
				LoginRequest: {
					type: "object",
					required: ["email", "password"],
					properties: {
						email: { type: "string", format: "email", example: "john@example.com" },
						password: { type: "string", format: "password", example: "Password123" },
					},
				},
				SuccessResponse: {
					type: "object",
					properties: {
						success: { type: "boolean", example: true },
						message: { type: "string", example: "Success" },
						data: { type: "object" },
					},
				},
				ErrorResponse: {
					type: "object",
					properties: {
						success: { type: "boolean", example: false },
						message: { type: "string", example: "Error message" },
						code: { type: "string", example: "ERROR_CODE" },
						status: { type: "integer", example: 400 },
					},
				},
				Product: {
					type: "object",
					properties: {
						id: { type: "string", format: "uuid" },
						name: { type: "string", example: "Laptop Dell XPS 15" },
						price: { type: "number", example: 25000000 },
						description: { type: "string" },
						stock: { type: "integer", example: 10 },
						categoryId: { type: "string", format: "uuid" },
						brandId: { type: "string", format: "uuid" },
					},
				},
				CartItem: {
					type: "object",
					required: ["productId", "quantity"],
					properties: {
						productId: { type: "string", format: "uuid" },
						quantity: { type: "integer", minimum: 1, example: 1 },
					},
				},
				AddToCartRequest: {
					type: "object",
					required: ["productId", "quantity"],
					properties: {
						productId: { type: "string", format: "uuid" },
						quantity: { type: "integer", minimum: 1, example: 1 },
					},
				},
				Order: {
					type: "object",
					properties: {
						id: { type: "string", format: "uuid" },
						userId: { type: "string", format: "uuid" },
						status: {
							type: "string",
							enum: ["pending", "confirmed", "shipped", "delivered", "cancelled"],
						},
						totalAmount: { type: "number" },
						items: {
							type: "array",
							items: {
								$ref: "#/components/schemas/OrderItem",
							},
						},
					},
				},
				OrderItem: {
					type: "object",
					properties: {
						productId: { type: "string", format: "uuid" },
						quantity: { type: "integer", minimum: 1 },
						price: { type: "number" },
					},
				},
				Category: {
					type: "object",
					properties: {
						id: { type: "string", format: "uuid" },
						name: { type: "string" },
						description: { type: "string" },
						slug: { type: "string" },
					},
				},
				Brand: {
					type: "object",
					properties: {
						id: { type: "string", format: "uuid" },
						name: { type: "string" },
						description: { type: "string" },
						logo: { type: "string", format: "uri" },
						country: { type: "string" },
						sortOrder: { type: "integer" },
						isActive: { type: "boolean" },
					},
				},
				// Brand create / update request bodies
				BrandCreateRequest: {
					type: "object",
					required: ["name", "slug"],
					properties: {
						name: { type: "string", example: "Apple" },
						slug: { type: "string", example: "apple" },
						description: { type: "string" },
						country: { type: "string" },
						sortOrder: { type: "integer", example: 1 },
						logo: { type: "string", format: "binary" },
					},
				},
				BrandUpdateRequest: {
					type: "object",
					properties: {
						name: { type: "string" },
						slug: { type: "string" },
						description: { type: "string" },
						country: { type: "string" },
						sortOrder: { type: "integer" },
						logo: { type: "string", format: "binary" },
						isActive: { type: "boolean" },
					},
				},
				// Brand list/collection response
				BrandListResponse: {
					type: "object",
					properties: {
						items: { type: "array", items: { $ref: "#/components/schemas/Brand" } },
						total: { type: "integer" },
						page: { type: "integer" },
						limit: { type: "integer" },
					},
				},
				// Cart / checkout related schemas
				CartProduct: {
					type: "object",
					properties: {
						id: { type: "string", format: "uuid" },
						name: { type: "string" },
						price: { type: "number" },
						thumbnail: { type: "string", format: "uri" },
						stock: { type: "integer" },
					},
				},
				CartItemFull: {
					type: "object",
					properties: {
						id: { type: "string", format: "uuid" },
						product: { $ref: "#/components/schemas/CartProduct" },
						quantity: { type: "integer" },
						subTotal: { type: "number" },
					},
				},
				CartResponse: {
					type: "object",
					properties: {
						items: { type: "array", items: { $ref: "#/components/schemas/CartItemFull" } },
						totalQuantity: { type: "integer" },
						totalAmount: { type: "number" },
					},
				},
				CartSummaryResponse: {
					type: "object",
					properties: {
						totalItems: { type: "integer" },
						totalAmount: { type: "number" },
					},
				},
				// New schema: Update cart item quantity
				UpdateCartItemRequest: {
					type: "object",
					required: ["quantity"],
					properties: {
						quantity: { type: "integer", minimum: 1, example: 1 },
					},
				},
				// Payment related schemas
				CreatePaymentRequest: {
					type: "object",
					required: ["orderNumber", "method"],
					properties: {
						orderNumber: { type: "string", example: "ORD20251111001" },
						method: { type: "string", enum: ["MOMO", "COD", "BANK_TRANSFER"], example: "MOMO" },
						returnUrl: {
							type: "string",
							format: "uri",
							example: "https://client.app/payment-return",
						},
						notifyUrl: {
							type: "string",
							format: "uri",
							example: "https://api.example.com/api/payment/momo/callback",
						},
					},
				},
				PaymentResponse: {
					type: "object",
					properties: {
						id: { type: "string", format: "uuid" },
						orderId: { type: "string", format: "uuid" },
						amount: { type: "number" },
						paymentMethod: { type: "string" },
						paymentStatus: { type: "string", enum: ["PENDING", "COMPLETED", "FAILED"] },
						paymentUrl: { type: "string", format: "uri", nullable: true },
						createdAt: { type: "string", format: "date-time" },
						updatedAt: { type: "string", format: "date-time" },
					},
				},
				Payment: {
					type: "object",
					properties: {
						id: { type: "string", format: "uuid" },
						orderId: { type: "string", format: "uuid" },
						amount: { type: "number" },
						paymentMethod: { type: "string" },
						paymentStatus: { type: "string" },
						transactionId: { type: "string", nullable: true },
						createdAt: { type: "string", format: "date-time" },
						updatedAt: { type: "string", format: "date-time" },
					},
				},
				MoMoCallbackRequest: {
					type: "object",
					properties: {
						partnerCode: { type: "string" },
						orderId: { type: "string" },
						requestId: { type: "string" },
						amount: { type: "number" },
						orderInfo: { type: "string" },
						orderType: { type: "string" },
						transId: { type: "string" },
						resultCode: { type: "integer" },
						message: { type: "string" },
						payType: { type: "string" },
						responseTime: { type: "integer" },
						extraData: { type: "string" },
						signature: { type: "string" },
					},
				},
				Coupon: {
					type: "object",
					properties: {
						id: { type: "string", format: "uuid" },
						code: { type: "string" },
						name: { type: "string" },
						description: { type: "string" },
						type: { type: "string", enum: ["PERCENTAGE", "FIXED_AMOUNT"] },
						value: { type: "number" },
						minOrderAmount: { type: "number" },
						maxDiscountAmount: { type: "number" },
						usageLimit: { type: "integer" },
						usedCount: { type: "integer" },
						usageLimitPerUser: { type: "integer" },
						startDate: { type: "string", format: "date-time" },
						endDate: { type: "string", format: "date-time" },
						status: { type: "string" },
						isFirstOrderOnly: { type: "boolean" },
					},
				},
				CouponValidationResponse: {
					type: "object",
					properties: {
						valid: { type: "boolean" },
						reason: { type: "string" },
						discount: { type: "number" },
						coupon: { $ref: "#/components/schemas/Coupon" },
					},
				},
				ApiResponse: {
					type: "object",
					properties: {
						success: { type: "boolean", example: true },
						message: { type: "string", example: "Operation completed successfully" },
						statusCode: { type: "integer", example: 200 },
						data: {
							type: "object",
							description: "Response data - varies by endpoint",
						},
					},
				},
				MoMoPaymentUrlResponse: {
					type: "object",
					properties: {
						orderNumber: { type: "string", example: "ORD20251112001" },
						orderId: { type: "string", format: "uuid" },
						paymentUrl: {
							type: "string",
							format: "uri",
							example: "https://test-payment.momo.vn/gw_payment/...",
						},
						amount: { type: "number", example: 200000 },
						status: { type: "string", example: "PENDING" },
					},
				},
				Notification: {
					type: "object",
					properties: {
						id: { type: "string", format: "uuid" },
						title: { type: "string", example: "Cập nhật đơn hàng" },
						message: { type: "string", example: "Đơn hàng #ORD20251112001 đã được tạo thành công" },
						type: {
							type: "string",
							enum: [
								"ORDER_CREATED",
								"ORDER_CONFIRMED",
								"ORDER_SHIPPED",
								"ORDER_DELIVERED",
								"ORDER_CANCELLED",
								"PAYMENT_SUCCESS",
								"PAYMENT_FAILED",
								"PROMOTION",
								"SYSTEM",
								"WELCOME",
							],
							example: "ORDER_CREATED",
						},
						priority: {
							type: "string",
							enum: ["LOW", "NORMAL", "HIGH", "URGENT"],
							example: "HIGH",
						},
						isRead: { type: "boolean", example: false },
						readAt: { type: "string", format: "date-time", nullable: true },
						data: { type: "object", example: { orderNumber: "ORD20251112001" } },
						actionUrl: { type: "string", example: "/orders/ORD20251112001" },
						imageUrl: { type: "string", format: "uri", nullable: true },
						userId: { type: "string", format: "uuid" },
						isGlobal: { type: "boolean", example: false },
						expiresAt: { type: "string", format: "date-time", nullable: true },
						isActive: { type: "boolean", example: true },
						createdAt: { type: "string", format: "date-time" },
						updatedAt: { type: "string", format: "date-time" },
					},
				},
			},
		},
		security: [{ cookieAuth: [] }],
		tags: [
			{ name: "Authentication", description: "API xác thực người dùng" },
			{ name: "Users", description: "API quản lý người dùng" },
			{ name: "Products", description: "API quản lý sản phẩm" },
			{ name: "Categories", description: "API quản lý danh mục" },
			{ name: "Brands", description: "API quản lý thương hiệu" },
			{ name: "Cart", description: "API quản lý giỏ hàng" },
			{ name: "Orders", description: "API quản lý đơn hàng" },
			{ name: "Orders - Admin", description: "API quản lý đơn hàng cho Admin" },
			{ name: "Payment", description: "API thanh toán" },
			{ name: "Notifications", description: "API thông báo cho user" },
			{ name: "Notifications - Admin", description: "API quản lý thông báo cho Admin" },
		],
	},
	apis: ["./src/routes/*.ts", "./src/routes/**/*.ts", "./src/controllers/*.ts"],
};

const swaggerSpec = swaggerJsdoc(options);

export const setupSwagger = (app: Application): void => {
	app.use(
		"/api-docs",
		swaggerUi.serve,
		swaggerUi.setup(swaggerSpec, {
			explorer: true,
			swaggerOptions: {
				persistAuthorization: true,
			},
			customCss: ".swagger-ui .topbar { display: none }",
		}),
	);
	app.get("/api-docs.json", (req, res) => {
		res.setHeader("Content-Type", "application/json");
		res.send(swaggerSpec);
	});

	console.log("📚 Swagger docs available at http://localhost:3052/api-docs");
};

export default swaggerSpec;
