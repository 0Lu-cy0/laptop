import api from "./api";

export interface ShippingCalculation {
	distance: number; // kilometers
	estimatedTime: number; // minutes
	shippingFee: number; // VND
	freeShipping: boolean;
}

export interface CalculateShippingRequest {
	address: string;
	district: string;
	city: string;
	orderTotal: number;
}

export const shippingService = {
	calculateShipping: async (data: CalculateShippingRequest): Promise<ShippingCalculation> => {
		const response = await api.post("/shipping/calculate", data);
		if (response.data.success === false) {
			throw new Error(response.data.message || "Failed to calculate shipping");
		}
		return response.data.data;
	},

	calculateShippingByCoordinates: async (
		lat: number,
		lng: number,
		orderTotal: number = 0,
	): Promise<ShippingCalculation> => {
		const response = await api.post("/shipping/calculate-coordinates", {
			lat,
			lng,
			orderTotal,
		});
		if (response.data.success === false) {
			throw new Error(response.data.message || "Failed to calculate shipping");
		}
		return response.data.data;
	},
};
