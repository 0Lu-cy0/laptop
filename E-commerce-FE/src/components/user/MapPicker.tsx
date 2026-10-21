import React, { useState, useCallback, useEffect } from "react";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import { Box, Typography, CircularProgress, Alert } from "@mui/material";
import { TipsAndUpdates } from "@mui/icons-material";
import { tokens } from "../../theme/tokens";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix for default marker icon
import icon from "leaflet/dist/images/marker-icon.png";
import iconShadow from "leaflet/dist/images/marker-shadow.png";

let DefaultIcon = L.icon({
	iconUrl: icon,
	shadowUrl: iconShadow,
	iconSize: [25, 41],
	iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

interface MapPickerProps {
	onLocationSelect: (lat: number, lng: number, address?: AddressComponents) => void;
	initialLat?: number;
	initialLng?: number;
	initialCenter?: [number, number];
	height?: string | number;
}

export interface AddressComponents {
	province?: string;
	district?: string;
	ward?: string;
	street?: string;
	fullAddress?: string;
}

// Component để xử lý click event trên map
function LocationMarker({ onLocationSelect }: { onLocationSelect: (lat: number, lng: number) => void }) {
	const [position, setPosition] = useState<L.LatLng | null>(null);

	const map = useMapEvents({
		click(e) {
			setPosition(e.latlng);
			onLocationSelect(e.latlng.lat, e.latlng.lng);
		},
	});

	// Fix map size khi container thay đổi (ví dụ: dialog mở)
	useEffect(() => {
		const handleResize = () => {
			setTimeout(() => {
				map.invalidateSize();
			}, 100);
		};

		window.addEventListener("resize", handleResize);
		// Gọi ngay lập tức khi component mount
		handleResize();

		return () => {
			window.removeEventListener("resize", handleResize);
		};
	}, [map]);

	return position === null ? null : <Marker position={position} />;
}

const MapPicker: React.FC<MapPickerProps> = ({
	onLocationSelect,
	initialLat = 10.8231, // Tọa độ mặc định: TP.HCM
	initialLng = 106.6297,
	initialCenter,
	height = "400px",
}) => {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Sử dụng initialCenter nếu được cung cấp, nếu không dùng initialLat/initialLng
	const centerLat = initialCenter ? initialCenter[0] : initialLat;
	const centerLng = initialCenter ? initialCenter[1] : initialLng;

	// Hàm reverse geocoding sử dụng Nominatim (OpenStreetMap)
	const reverseGeocode = async (lat: number, lng: number): Promise<AddressComponents | undefined> => {
		try {
			setLoading(true);
			setError(null);

			const response = await fetch(
				`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&accept-language=vi`,
			);

			if (!response.ok) {
				throw new Error("Không thể lấy thông tin địa chỉ");
			}

			const data = await response.json();

			if (!data || !data.address) {
				throw new Error("Không tìm thấy địa chỉ");
			}

			const address = data.address;

			// Extract các thành phần địa chỉ
			const addressComponents: AddressComponents = {
				province:
					address.province ||
					address.state ||
					address.city ||
					address.municipality ||
					address.county ||
					"",
				district:
					address.city_district ||
					address.district ||
					address.town ||
					address.suburb ||
					address.neighbourhood ||
					"",
				ward: address.quarter || address.suburb || address.hamlet || address.neighbourhood || "",
				street:
					(address.house_number ? address.house_number + " " : "") +
					(address.road || address.street || ""),
				fullAddress: data.display_name || "",
			};

			return addressComponents;
		} catch (err: any) {
			console.error("Reverse geocoding error:", err);
			setError(err.message || "Không thể lấy thông tin địa chỉ");
			return undefined;
		} finally {
			setLoading(false);
		}
	};

	const handleLocationSelect = useCallback(
		async (lat: number, lng: number) => {
			const addressComponents = await reverseGeocode(lat, lng);
			onLocationSelect(lat, lng, addressComponents);
		},
		[onLocationSelect],
	);

	// Get user's current location on mount
	useEffect(() => {
		if (navigator.geolocation) {
			navigator.geolocation.getCurrentPosition(
				(position) => {
					handleLocationSelect(position.coords.latitude, position.coords.longitude);
				},
				(error) => {
					console.log("Could not get user location:", error);
					// Fallback to default location
				},
			);
		}
	}, []);

	return (
		<Box sx={{ position: "relative", width: "100%", height }}>
			{loading && (
				<Box
					sx={{
						position: "absolute",
						top: 10,
						left: "50%",
						transform: "translateX(-50%)",
						zIndex: 1000,
						bgcolor: "background.paper",
						p: 2,
						borderRadius: 2,
						display: "flex",
						alignItems: "center",
						gap: 2,
						boxShadow: 2,
					}}
				>
					<CircularProgress size={20} />
					<Typography variant="body2">Đang lấy thông tin địa chỉ...</Typography>
				</Box>
			)}

			{error && (
				<Alert
					severity="warning"
					sx={{
						position: "absolute",
						top: 10,
						left: "50%",
						transform: "translateX(-50%)",
						zIndex: 1000,
						maxWidth: "90%",
					}}
					onClose={() => setError(null)}
				>
					{error}
				</Alert>
			)}

			<Box
				sx={{
					position: "absolute",
					top: 10,
					right: 10,
					zIndex: 1000,
					bgcolor: "background.paper",
					p: 1.5,
					borderRadius: 2,
					boxShadow: 2,
					maxWidth: "250px",
				}}
			>
				<Typography
					variant="caption"
					color="text.secondary"
					sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
				>
					<TipsAndUpdates sx={{ fontSize: 14 }} /> <strong>Hướng dẫn:</strong>
				</Typography>
				<Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
					Click vào bản đồ để chọn vị trí giao hàng
				</Typography>
			</Box>

			<MapContainer
				center={[centerLat, centerLng]}
				zoom={13}
				style={{ height: "100%", width: "100%", borderRadius: tokens.radius.md }}
				key={`${centerLat}-${centerLng}`}
			>
				<TileLayer
					attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
					url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
				/>
				<LocationMarker onLocationSelect={handleLocationSelect} />
			</MapContainer>
		</Box>
	);
};

export default MapPicker;
