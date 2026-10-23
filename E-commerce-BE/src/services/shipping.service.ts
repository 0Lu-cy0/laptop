import axios from "axios";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";

interface GraphHopperRoute {
	distance: number;
	time: number;
}

interface GraphHopperResponse {
	paths: GraphHopperRoute[];
}

interface ShippingCalculation {
	distance: number;
	estimatedTime: number;
	shippingFee: number;
	freeShipping: boolean;
}

class ShippingService {
	private openRouteServiceUrl = "https://api.openrouteservice.org/v2/directions/driving-car";
	// Chỉ đọc khóa từ biến môi trường — không hardcode khóa trong mã nguồn.
	// Hiện không đường code nào dùng khóa này (calculateRoute tự tính Haversine),
	// nên thiếu khóa không ảnh hưởng hoạt động của service.
	private openRouteServiceKey = process.env.OPENROUTE_API_KEY;
	private storeLocation = {
		lat: parseFloat(process.env.STORE_LAT || "10.762622"),
		lng: parseFloat(process.env.STORE_LNG || "106.660172"),
	};

	private shippingRates = [
		{ maxDistance: 5, fee: 15000 },
		{ maxDistance: 10, fee: 25000 },
		{ maxDistance: 20, fee: 35000 },
		{ maxDistance: 50, fee: 50000 },
		{ maxDistance: Infinity, fee: 80000 },
	];

	private freeShippingThreshold = parseFloat(process.env.FREE_SHIPPING_THRESHOLD || "5000000");

	private calculateHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
		const R = 6371;
		const dLat = this.toRad(lat2 - lat1);
		const dLon = this.toRad(lon2 - lon1);
		const a =
			Math.sin(dLat / 2) * Math.sin(dLat / 2) +
			Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
		const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
		return R * c;
	}

	private toRad(degrees: number): number {
		return degrees * (Math.PI / 180);
	}

	async calculateRoute(destinationLat: number, destinationLng: number): Promise<GraphHopperRoute> {
		const straightDistance = this.calculateHaversineDistance(
			this.storeLocation.lat,
			this.storeLocation.lng,
			destinationLat,
			destinationLng,
		);

		const routeDistance = straightDistance * 1.4;
		const routeDistanceMeters = routeDistance * 1000;

		const estimatedTimeMs = (routeDistance / 30) * 60 * 60 * 1000;


		return {
			distance: routeDistanceMeters,
			time: estimatedTimeMs,
		};
	}

	calculateShippingFee(distanceKm: number): number {
		for (const rate of this.shippingRates) {
			if (distanceKm <= rate.maxDistance) {
				return rate.fee;
			}
		}
		return this.shippingRates[this.shippingRates.length - 1].fee;
	}

	async calculateShipping(
		destinationLat: number,
		destinationLng: number,
		orderTotal: number,
	): Promise<ShippingCalculation> {
		const route = await this.calculateRoute(destinationLat, destinationLng);

		const distanceKm = route.distance / 1000;
		const estimatedTimeMinutes = Math.ceil(route.time / 1000 / 60);

		let shippingFee = this.calculateShippingFee(distanceKm);
		const freeShipping = orderTotal >= this.freeShippingThreshold;

		if (freeShipping) {
			shippingFee = 0;
		}

		return {
			distance: Math.round(distanceKm * 10) / 10,
			estimatedTime: estimatedTimeMinutes,
			shippingFee,
			freeShipping,
		};
	}

	async geocodeAddress(
		address: string,
		district: string | null | undefined,
		city: string,
		ward?: string | null,
	): Promise<{ lat: number; lng: number }> {
		try {
			// Địa chỉ kiểu G1 không còn district: bỏ qua phần trống và
			// fallback theo ward/city thay vì chèn "null" vào truy vấn.
			const fullAddress = [address, ward, district, city, "Vietnam"]
				.filter((part) => !!part && `${part}`.trim().length > 0)
				.join(", ");
			const response = await axios.get("https://nominatim.openstreetmap.org/search", {
				params: {
					q: fullAddress,
					format: "json",
					limit: 1,
				},
				headers: {
					"User-Agent": "TechStore-Ecommerce/1.0",
				},
				timeout: 5000,
			});

			if (response.data && response.data.length > 0) {
				return {
					lat: parseFloat(response.data[0].lat),
					lng: parseFloat(response.data[0].lon),
				};
			}

			return this.getDefaultCityCoordinates(city);
		} catch (error) {
			console.error("Geocoding error:", error);
			return this.getDefaultCityCoordinates(city);
		}
	}

	private getDefaultCityCoordinates(city: string): { lat: number; lng: number } {
		const cityCoords: Record<string, { lat: number; lng: number }> = {
			"Hồ Chí Minh": { lat: 10.762622, lng: 106.660172 },
			"TP.HCM": { lat: 10.762622, lng: 106.660172 },
			"Hà Nội": { lat: 21.028511, lng: 105.804817 },
			"Đà Nẵng": { lat: 16.047079, lng: 108.20623 },
			"Cần Thơ": { lat: 10.045162, lng: 105.746857 },
			"Hải Phòng": { lat: 20.844676, lng: 106.688081 },
		};

		for (const [cityName, coords] of Object.entries(cityCoords)) {
			if (city.toLowerCase().includes(cityName.toLowerCase())) {
				return coords;
			}
		}

		return cityCoords["Hồ Chí Minh"];
	}

	async calculateShippingFromAddress(
		address: string,
		district: string | null | undefined,
		city: string,
		orderTotal: number,
		ward?: string | null,
	): Promise<ShippingCalculation> {
		const coordinates = await this.geocodeAddress(address, district, city, ward);
		return this.calculateShipping(coordinates.lat, coordinates.lng, orderTotal);
	}
}

export default new ShippingService();
