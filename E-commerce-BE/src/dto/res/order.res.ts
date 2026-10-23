export interface BuyNowOrderRes {
	id: string;
	orderNumber: string;
	status: string;
	paymentMethod: string;
	paymentStatus: string;
	paymentTransactionId?: string;
	subtotalAmount: number;
	shippingFee: number;
	taxAmount: number;
	discountAmount: number;
	totalAmount: number;
	totalItems: number;
	shippingAddress: string;
	shippingWard: string;
	shippingDistrict: string | null;
	shippingCity: string;
	shippingPhone: string;
	customerName: string;
	notes?: string;
}

export interface BuyNowProductRes {
	id: string;
	name: string;
	slug: string;
	thumbnailImage: string;
}

export interface BuyNowResponseData {
	order: BuyNowOrderRes;
	product: BuyNowProductRes;
	paymentMethod: string;
}

export class OrderRes {
	static formatBuyNowResponse(order: any, product: any): BuyNowResponseData {
		return {
			order: {
				id: order.id,
				orderNumber: order.orderNumber,
				status: order.status,
				paymentMethod: order.paymentMethod,
				paymentStatus: order.paymentStatus,
				paymentTransactionId: order.paymentTransactionId,
				subtotalAmount: parseFloat(order.subtotalAmount.toString()),
				shippingFee: parseFloat(order.shippingFee.toString()),
				taxAmount: parseFloat(order.taxAmount.toString()),
				discountAmount: parseFloat(order.discountAmount.toString()),
				totalAmount: parseFloat(order.totalAmount.toString()),
				totalItems: order.totalItems,
				shippingAddress: order.shippingAddress,
				shippingWard: order.shippingWard,
				shippingDistrict: order.shippingDistrict,
				shippingCity: order.shippingCity,
				shippingPhone: order.shippingPhone,
				customerName: order.customerName,
				notes: order.notes,
			},
			product: {
				id: product.id,
				name: product.name,
				slug: product.slug,
				thumbnailImage: product.thumbnailImage,
			},
			paymentMethod: order.paymentMethod,
		};
	}

	static formatOrderMinimal(order: any): BuyNowOrderRes {
		return {
			id: order.id,
			orderNumber: order.orderNumber,
			status: order.status,
			paymentMethod: order.paymentMethod,
			paymentStatus: order.paymentStatus,
			paymentTransactionId: order.paymentTransactionId,
			subtotalAmount: parseFloat(order.subtotalAmount.toString()),
			shippingFee: parseFloat(order.shippingFee.toString()),
			taxAmount: parseFloat(order.taxAmount.toString()),
			discountAmount: parseFloat(order.discountAmount.toString()),
			totalAmount: parseFloat(order.totalAmount.toString()),
			totalItems: order.totalItems,
			shippingAddress: order.shippingAddress,
			shippingWard: order.shippingWard,
			shippingDistrict: order.shippingDistrict,
			shippingCity: order.shippingCity,
			shippingPhone: order.shippingPhone,
			customerName: order.customerName,
			notes: order.notes,
		};
	}
}
