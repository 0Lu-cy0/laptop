import React, { useCallback, useEffect, useState } from "react";
import {
	Alert,
	Avatar,
	Box,
	Button,
	Card,
	CardActions,
	CardContent,
	Chip,
	CircularProgress,
	Container,
	Grid,
	Typography,
} from "@mui/material";
import StorefrontIcon from "@mui/icons-material/Storefront";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import PhoneIcon from "@mui/icons-material/Phone";
import MailIcon from "@mui/icons-material/Mail";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import MapIcon from "@mui/icons-material/Map";
import Layout from "../../components/layout/Layout";
import { storeLocationService, StoreLocation } from "../../services/storeLocationService";
import { getApiErrorMessage } from "../../utils/apiError";
import { gradients } from "../../theme/tokens";

const fullAddress = (store: StoreLocation): string =>
	[store.address, store.ward, store.district, store.city]
		.map((part) => (part || "").trim())
		.filter(Boolean)
		.join(", ");

const mapsUrl = (store: StoreLocation): string => {
	const lat = store.latitude as unknown as string | number | null;
	const lng = store.longitude as unknown as string | number | null;
	const hasCoords =
		lat !== null && lat !== undefined && lat !== "" && lng !== null && lng !== undefined && lng !== "";
	const query = hasCoords ? `${lat},${lng}` : encodeURIComponent(fullAddress(store));
	return `https://www.google.com/maps/search/?api=1&query=${query}`;
};

const InfoRow: React.FC<{ icon: React.ReactNode; children: React.ReactNode }> = ({ icon, children }) => (
	<Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.25 }}>
		<Box sx={{ color: "primary.main", display: "flex", mt: "1px" }} aria-hidden>
			{icon}
		</Box>
		<Box sx={{ minWidth: 0 }}>{children}</Box>
	</Box>
);

const StoresPage: React.FC = () => {
	const [stores, setStores] = useState<StoreLocation[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const loadStores = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const data = await storeLocationService.getStoreLocations();
			setStores(Array.isArray(data) ? data : []);
		} catch (err: any) {
			setError(getApiErrorMessage(err, "Không thể tải danh sách cửa hàng. Vui lòng thử lại."));
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		loadStores();
	}, [loadStores]);

	return (
		<Layout>
			<Container maxWidth="lg" sx={{ py: 4 }}>
				<Box display="flex" alignItems="center" gap={2} sx={{ mb: 1 }}>
					<Avatar
						sx={{
							bgcolor: "primary.main",
							width: 60,
							height: 60,
							background: gradients.primary,
						}}
					>
						<StorefrontIcon sx={{ fontSize: 30 }} />
					</Avatar>
					<Box>
						<Typography variant="h4" component="h1" fontWeight="bold">
							Hệ thống cửa hàng
						</Typography>
						<Typography variant="body1" color="text.secondary">
							{loading
								? "Đang tải danh sách cửa hàng…"
								: error
									? "Danh sách cửa hàng"
									: `TechStore hiện có ${stores.length} cửa hàng — ghé thăm để trải nghiệm sản phẩm trực tiếp.`}
						</Typography>
					</Box>
				</Box>

				{loading ? (
					<Box display="flex" justifyContent="center" sx={{ py: 10 }} aria-busy="true">
						<CircularProgress />
					</Box>
				) : error ? (
					<Alert
						severity="error"
						sx={{ mt: 3 }}
						action={
							<Button color="inherit" size="small" onClick={loadStores} sx={{ minHeight: 36 }}>
								Thử lại
							</Button>
						}
					>
						{error}
					</Alert>
				) : stores.length === 0 ? (
					<Box
						sx={{
							mt: 3,
							py: 8,
							textAlign: "center",
							border: "1px dashed",
							borderColor: "divider",
							borderRadius: 3,
						}}
					>
						<StorefrontIcon sx={{ fontSize: 56, color: "text.disabled", mb: 1 }} />
						<Typography variant="h6" gutterBottom>
							Hiện chưa có cửa hàng nào đang hoạt động
						</Typography>
						<Typography variant="body2" color="text.secondary">
							Vui lòng quay lại sau hoặc liên hệ hotline để được hỗ trợ mua hàng trực tuyến.
						</Typography>
					</Box>
				) : (
					<Grid container spacing={3} sx={{ mt: 1 }}>
						{stores.map((store) => (
							<Grid item xs={12} sm={6} lg={4} key={store.id}>
								<Card
									sx={{
										height: "100%",
										display: "flex",
										flexDirection: "column",
										borderRadius: 3,
									}}
									variant="outlined"
								>
									<CardContent sx={{ flexGrow: 1 }}>
										<Box display="flex" alignItems="center" gap={1} sx={{ mb: 2 }}>
											<StorefrontIcon color="primary" />
											<Typography variant="h6" component="h2" sx={{ flexGrow: 1 }}>
												{store.name}
											</Typography>
											{store.isMain && (
												<Chip label="Cửa hàng chính" color="primary" size="small" />
											)}
										</Box>

										<Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
											<InfoRow icon={<LocationOnIcon fontSize="small" />}>
												<Typography variant="body2">{fullAddress(store)}</Typography>
											</InfoRow>

											<InfoRow icon={<PhoneIcon fontSize="small" />}>
												<Typography
													variant="body2"
													component="a"
													href={`tel:${store.phone}`}
													sx={{ color: "inherit", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}
												>
													{store.phone}
												</Typography>
											</InfoRow>

											{store.email && (
												<InfoRow icon={<MailIcon fontSize="small" />}>
													<Typography
														variant="body2"
														component="a"
														href={`mailto:${store.email}`}
														sx={{ color: "inherit", textDecoration: "none", "&:hover": { textDecoration: "underline" }, wordBreak: "break-all" }}
													>
														{store.email}
													</Typography>
												</InfoRow>
											)}

											{store.openingHours && (
												<InfoRow icon={<AccessTimeIcon fontSize="small" />}>
													<Typography variant="body2">{store.openingHours}</Typography>
												</InfoRow>
											)}

											{store.description && (
												<Typography variant="body2" color="text.secondary">
													{store.description}
												</Typography>
											)}
										</Box>
									</CardContent>
									<CardActions sx={{ px: 2, pb: 2 }}>
										<Button
											component="a"
											href={mapsUrl(store)}
											target="_blank"
											rel="noopener noreferrer"
											variant="outlined"
											startIcon={<MapIcon />}
											aria-label={`Xem vị trí ${store.name} trên Google Maps`}
											sx={{ minHeight: 44 }}
										>
											Xem trên Google Maps
										</Button>
									</CardActions>
								</Card>
							</Grid>
						))}
					</Grid>
				)}
			</Container>
		</Layout>
	);
};

export default StoresPage;
