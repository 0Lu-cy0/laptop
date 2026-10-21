import axios from "axios";
import { ApiException } from "../exception/ApiException";
import ErrorCode from "../exception/ErrorCode";

interface GraphHopperRoute {
	distance: number; // meters
	time: number; // milliseconds
}

interface GraphHopperResponse {
	paths: GraphHopperRoute[];
}

interface ShippingCalculation {
	distance: number; // kilometers
	estimatedTime: number; // minutes
	shippingFee: number; // VND
	freeShipping: boolean;
}

class ShippingService {
	private openRouteServiceUrl = "https://api.openrouteservice.org/v2/directions/driving-car";
	private openRouteServiceKey =
		process.env.OPENROUTE_API_KEY || "5b3ce3597851110001cf6248f6ac2b5ef09442ce9acfa0a98cc37eb8"; // Free tier API key
	private storeLocation = {
		// Tọa độ cửa hàng của bạn (ví dụ: TP.HCM)
		lat: parseFloat(process.env.STORE_LAT || "10.762622"),
		lng: parseFloat(process.env.STORE_LNG || "106.660172"),
	};

	// Bảng giá ship theo khoảng cách (giống Shopee)
	private shippingRates = [
		{ maxDistance: 5, fee: 15000 }, // Dưới 5km: 15k
		{ maxDistance: 10, fee: 25000 }, // 5-10km: 25k
		{ maxDistance: 20, fee: 35000 }, // 10-20km: 35k
		{ maxDistance: 50, fee: 50000 }, // 20-50km: 50k
		{ maxDistance: Infinity, fee: 80000 }, // Trên 50km: 80k
	];

	private freeShippingThreshold = parseFloat(process.env.FREE_SHIPPING_THRESHOLD || "500000"); // 500k

	/**
	 * Tính khoảng cách thẳng bằng công thức Haversine (km)
	 */
	private calculateHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
		const R = 6371; // Bán kính Trái Đất (km)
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

	/**
	 * Tính khoảng cách và thời gian từ cửa hàng đến địa chỉ khách hàng
	 * Dùng công thức Haversine + hệ số đường đi thực tế
	 */
	async calculateRoute(destinationLat: number, destinationLng: number): Promise<GraphHopperRoute> {
		// Tính khoảng cách thẳng theo công thức Haversine
		const straightDistance = this.calculateHaversineDistance(
			this.storeLocation.lat,
			this.storeLocation.lng,
			destinationLat,
			destinationLng,
		);

		// Nhân hệ số 1.4 để ước lượng khoảng cách đường đi thực tế
		// (đường thực tế luôn dài hơn đường chim bay do phải đi theo đường phố)
		const routeDistance = straightDistance * 1.4;
		const routeDistanceMeters = routeDistance * 1000;

		// Ước tính thời gian: 30km/h trung bình trong thành phố
		const estimatedTimeMs = (routeDistance / 30) * 60 * 60 * 1000;

		console.log("📏 Shipping calculation:", {
			straightDistance: straightDistance.toFixed(2) + " km",
			routeDistance: routeDistance.toFixed(2) + " km",
			estimatedTime: Math.ceil(estimatedTimeMs / 1000 / 60) + " phút",
		});

		return {
			distance: routeDistanceMeters,
			time: estimatedTimeMs,
		};
	}

	/**
	 * Tính phí ship dựa trên khoảng cách
	 */
	calculateShippingFee(distanceKm: number): number {
		for (const rate of this.shippingRates) {
			if (distanceKm <= rate.maxDistance) {
				return rate.fee;
			}
		}
		return this.shippingRates[this.shippingRates.length - 1].fee;
	}

	/**
	 * Tính toán shipping đầy đủ
	 */
	async calculateShipping(
		destinationLat: number,
		destinationLng: number,
		orderTotal: number,
	): Promise<ShippingCalculation> {
		const route = await this.calculateRoute(destinationLat, destinationLng);

		const distanceKm = route.distance / 1000; // Convert meters to km
		const estimatedTimeMinutes = Math.ceil(route.time / 1000 / 60); // Convert ms to minutes

		let shippingFee = this.calculateShippingFee(distanceKm);
		const freeShipping = orderTotal >= this.freeShippingThreshold;

		if (freeShipping) {
			shippingFee = 0;
		}

		return {
			distance: Math.round(distanceKm * 10) / 10, // Round to 1 decimal
			estimatedTime: estimatedTimeMinutes,
			shippingFee,
			freeShipping,
		};
	}

	/**
	 * Geocode địa chỉ thành tọa độ (sử dụng Nominatim hoặc service khác)
	 * Tạm thời trả về tọa độ giả định, bạn cần tích hợp geocoding API thực tế
	 */
	async geocodeAddress(address: string, district: string, city: string): Promise<{ lat: number; lng: number }> {
		try {
			// Sử dụng Nominatim (OpenStreetMap)
			const fullAddress = `${address}, ${district}, ${city}, Vietnam`;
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

			// Fallback: Trả về tọa độ mặc định theo thành phố
			return this.getDefaultCityCoordinates(city);
		} catch (error) {
			console.error("Geocoding error:", error);
			// Fallback to default city coordinates
			return this.getDefaultCityCoordinates(city);
		}
	}

	/**
	 * Lấy tọa độ mặc định theo tên thành phố
	 */
	private getDefaultCityCoordinates(city: string): { lat: number; lng: number } {
		const cityCoords: Record<string, { lat: number; lng: number }> = {
			"Hồ Chí Minh": { lat: 10.762622, lng: 106.660172 },
			"TP.HCM": { lat: 10.762622, lng: 106.660172 },
			"Hà Nội": { lat: 21.028511, lng: 105.804817 },
			"Đà Nẵng": { lat: 16.047079, lng: 108.20623 },
			"Cần Thơ": { lat: 10.045162, lng: 105.746857 },
			"Hải Phòng": { lat: 20.844676, lng: 106.688081 },
		};

		// Tìm thành phố gần đúng
		for (const [cityName, coords] of Object.entries(cityCoords)) {
			if (city.toLowerCase().includes(cityName.toLowerCase())) {
				return coords;
			}
		}

		return cityCoords["Hồ Chí Minh"];
	}

	/**
	 * Tính phí ship từ địa chỉ text
	 */
	async calculateShippingFromAddress(
		address: string,
		district: string,
		city: string,
		orderTotal: number,
	): Promise<ShippingCalculation> {
		const coordinates = await this.geocodeAddress(address, district, city);
		return this.calculateShipping(coordinates.lat, coordinates.lng, orderTotal);
	}
}

export default new ShippingService();
