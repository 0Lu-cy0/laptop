import React, { useState, useEffect } from "react";
import {
	Container,
	Typography,
	Box,
	Button,
	Card,
	CardContent,
	IconButton,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	TextField,
	FormControlLabel,
	Checkbox,
	Grid,
	Chip,
	CircularProgress,
	Stack,
	Avatar,
} from "@mui/material";
import {
	Add as AddIcon,
	Edit as EditIcon,
	Delete as DeleteIcon,
	Store as StoreIcon,
	LocationOn as LocationIcon,
	Phone as PhoneIcon,
	Email as EmailIcon,
	Schedule as ScheduleIcon,
	Star as StarIcon,
	Business as BusinessIcon,
} from "@mui/icons-material";
import { alpha } from "@mui/material/styles";
import { useForm } from "react-hook-form";
import Layout from "../../components/admin/AdminLayout";
import { storeLocationService, StoreLocation, CreateStoreLocationRequest } from "../../services/storeLocationService";
import toast from "react-hot-toast";
import MapPicker, { AddressComponents } from "../../components/user/MapPicker";
import AddressAutocomplete, { AddressSuggestion } from "../../components/user/AddressAutocomplete";

interface StoreLocationFormData extends Omit<CreateStoreLocationRequest, "latitude" | "longitude"> {
	latitude: string | number;
	longitude: string | number;
}

const AdminStoreLocationsPage: React.FC = () => {
	const [locations, setLocations] = useState<StoreLocation[]>([]);
	const [loading, setLoading] = useState(true);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editingLocation, setEditingLocation] = useState<StoreLocation | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [selectedCoordinates, setSelectedCoordinates] = useState<{ lat: number; lng: number } | null>(null);
	const [searchValue, setSearchValue] = useState("");

	const {
		register,
		handleSubmit,
		reset,
		setValue,
		formState: { errors },
	} = useForm<StoreLocationFormData>();

	useEffect(() => {
		loadLocations();
	}, []);

	// Fix Leaflet map rendering issue when dialog opens
	useEffect(() => {
		if (dialogOpen) {
			// Delay để đảm bảo dialog đã render xong
			const timer = setTimeout(() => {
				window.dispatchEvent(new Event("resize"));
			}, 100);
			return () => clearTimeout(timer);
		}
	}, [dialogOpen]);

	const loadLocations = async () => {
		try {
			setLoading(true);
			const data = await storeLocationService.getAllStoreLocationsAdmin();
			setLocations(data);
		} catch (error: any) {
			toast.error("Không thể tải danh sách địa chỉ cửa hàng");
			console.error("Error loading store locations:", error);
		} finally {
			setLoading(false);
		}
	};

	const handleOpenDialog = (location?: StoreLocation) => {
		if (location) {
			setEditingLocation(location);
			setValue("name", location.name);
			setValue("address", location.address);
			setValue("ward", location.ward);
			setValue("district", location.district);
			setValue("city", location.city);
			setValue("latitude", location.latitude.toString());
			setValue("longitude", location.longitude.toString());
			setValue("phone", location.phone);
			setValue("email", location.email || "");
			setValue("description", location.description || "");
			setValue("openingHours", location.openingHours || "");
			setValue("isActive", location.isActive);
			setValue("isMain", location.isMain);
			setSelectedCoordinates({ lat: location.latitude, lng: location.longitude });
		} else {
			setEditingLocation(null);
			reset();
			setSelectedCoordinates(null);
		}
		setDialogOpen(true);
	};

	const handleCloseDialog = () => {
		setDialogOpen(false);
		setEditingLocation(null);
		setSelectedCoordinates(null);
		setSearchValue("");
		reset();
	};

	const handleMapLocationSelect = async (lat: number, lng: number, addressComponents?: AddressComponents) => {
		setSelectedCoordinates({ lat, lng });
		setValue("latitude", lat.toString());
		setValue("longitude", lng.toString());

		if (addressComponents) {
			if (addressComponents.province) setValue("city", addressComponents.province);
			if (addressComponents.district) setValue("district", addressComponents.district);
			if (addressComponents.ward) setValue("ward", addressComponents.ward);
			if (addressComponents.street) setValue("address", addressComponents.street);
		}
	};

	const handleAddressSelect = async (suggestion: AddressSuggestion) => {
		const lat = parseFloat(suggestion.lat);
		const lng = parseFloat(suggestion.lon);

		setSelectedCoordinates({ lat, lng });
		setValue("latitude", lat.toString());
		setValue("longitude", lng.toString());

		const addr = suggestion.address;
		const city = addr.city || addr.state || addr.town || addr.village || "";
		const district = addr.county || addr.city_district || addr.state_district || addr.suburb || "";
		const ward = addr.suburb || addr.village || "";
		const street = addr.road || "";

		if (city) setValue("city", city);
		if (district) setValue("district", district);
		if (ward) setValue("ward", ward);
		if (street) setValue("address", street);

		toast.success(`Đã chọn địa chỉ: ${suggestion.display_name.substring(0, 80)}...`);
	};

	const onSubmit = async (data: StoreLocationFormData) => {
		try {
			setSubmitting(true);

			// Parse latitude/longitude từ string sang number
			const payload = {
				...data,
				latitude: typeof data.latitude === "string" ? parseFloat(data.latitude) : data.latitude,
				longitude: typeof data.longitude === "string" ? parseFloat(data.longitude) : data.longitude,
			};

			if (editingLocation) {
				await storeLocationService.updateStoreLocation(editingLocation.id, payload);
				toast.success("Cập nhật địa chỉ cửa hàng thành công");
			} else {
				await storeLocationService.createStoreLocation(payload);
				toast.success("Thêm địa chỉ cửa hàng thành công");
			}

			handleCloseDialog();
			await loadLocations();
		} catch (error: any) {
			toast.error(error.message || "Có lỗi xảy ra");
		} finally {
			setSubmitting(false);
		}
	};

	const handleDeleteLocation = async (id: string) => {
		if (window.confirm("Bạn có chắc chắn muốn xóa địa chỉ cửa hàng này?")) {
			try {
				await storeLocationService.deleteStoreLocation(id);
				toast.success("Xóa địa chỉ cửa hàng thành công");
				await loadLocations();
			} catch (error: any) {
				toast.error(error.message || "Không thể xóa địa chỉ");
			}
		}
	};

	if (loading) {
		return (
			<Layout>
				<Container maxWidth="lg" sx={{ py: 4 }}>
					<Box display="flex" justifyContent="center">
						<CircularProgress />
					</Box>
				</Container>
			</Layout>
		);
	}

	return (
		<>
			<Layout>
				<Container maxWidth="lg" sx={{ py: 4 }}>
					{/* Header */}
					<Box
						sx={{
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							mb: 3,
							flexWrap: "wrap",
							gap: 2,
						}}
					>
						<Box>
							<Typography variant="h4" sx={{ fontWeight: 600, mb: 0.5, display: "flex", alignItems: "center", gap: 1 }}>
								<StoreIcon /> Quản lý địa chỉ cửa hàng
							</Typography>
							<Typography variant="body2" color="text.secondary">
								Quản lý các chi nhánh và địa chỉ cửa hàng của bạn
							</Typography>
						</Box>
						<Button
							variant="contained"
							startIcon={<AddIcon />}
							onClick={() => handleOpenDialog()}
							size="large"
						>
							Thêm địa chỉ mới
						</Button>
					</Box>

					{/* Empty State */}
					{locations.length === 0 ? (
						<Card sx={{ textAlign: "center", py: 6 }}>
							<CardContent>
								<StoreIcon sx={{ fontSize: 64, color: "text.secondary", mb: 2 }} />
								<Typography variant="h6" gutterBottom>
									Chưa có địa chỉ cửa hàng
								</Typography>
								<Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
									Thêm địa chỉ cửa hàng đầu tiên của bạn
								</Typography>
								<Button
									variant="contained"
									startIcon={<AddIcon />}
									onClick={() => handleOpenDialog()}
								>
									Thêm địa chỉ mới
								</Button>
							</CardContent>
						</Card>
					) : (
						<Grid container spacing={2}>
							{locations.map((location) => (
								<Grid item xs={12} key={location.id}>
									<Card>
										<CardContent>
											<Box
												sx={{
													display: "flex",
													justifyContent: "space-between",
													alignItems: "start",
												}}
											>
												<Box sx={{ flex: 1 }}>
													<Box
														sx={{
															display: "flex",
															alignItems: "center",
															gap: 1,
															mb: 1,
														}}
													>
														<Typography variant="h6">
															{location.name}
														</Typography>
														{location.isMain && (
															<Chip
																icon={<StarIcon />}
																label="Chính"
																color="warning"
																size="small"
															/>
														)}
														{!location.isActive && (
															<Chip
																label="Không hoạt động"
																color="error"
																size="small"
															/>
														)}
													</Box>

													{location.description && (
														<Typography
															variant="body2"
															color="text.secondary"
															sx={{ mb: 2 }}
														>
															{location.description}
														</Typography>
													)}

													<Grid container spacing={2}>
														<Grid item xs={12} md={6}>
															<Stack spacing={1}>
																<Box sx={{ display: "flex", gap: 1 }}>
																	<LocationIcon
																		fontSize="small"
																		color="primary"
																	/>
																	<Typography variant="body2">
																		{location.address},{" "}
																		{location.ward},{" "}
																		{location.district},{" "}
																		{location.city}
																	</Typography>
																</Box>
																<Typography
																	variant="caption"
																	color="text.secondary"
																>
																	Tọa độ: {location.latitude.toFixed(6)},{" "}
																	{location.longitude.toFixed(6)}
																</Typography>
															</Stack>
														</Grid>

														<Grid item xs={12} md={6}>
															<Stack spacing={1}>
																<Box
																	sx={{
																		display: "flex",
																		gap: 1,
																		alignItems: "center",
																	}}
																>
																	<PhoneIcon
																		fontSize="small"
																		color="success"
																	/>
																	<Typography variant="body2">
																		{location.phone}
																	</Typography>
																</Box>
																{location.email && (
																	<Box
																		sx={{
																			display: "flex",
																			gap: 1,
																			alignItems: "center",
																		}}
																	>
																		<EmailIcon
																			fontSize="small"
																			color="info"
																		/>
																		<Typography variant="body2">
																			{location.email}
																		</Typography>
																	</Box>
																)}
																{location.openingHours && (
																	<Box
																		sx={{
																			display: "flex",
																			gap: 1,
																			alignItems: "center",
																		}}
																	>
																		<ScheduleIcon
																			fontSize="small"
																			color="warning"
																		/>
																		<Typography variant="body2">
																			{location.openingHours}
																		</Typography>
																	</Box>
																)}
															</Stack>
														</Grid>
													</Grid>
												</Box>
												<Box display="flex" gap={1}>
													<IconButton
														size="small"
														color="primary"
														onClick={() => handleOpenDialog(location)}
													>
														<EditIcon fontSize="small" />
													</IconButton>
													<IconButton
														size="small"
														color="error"
														onClick={() => handleDeleteLocation(location.id)}
													>
														<DeleteIcon fontSize="small" />
													</IconButton>
												</Box>
											</Box>
										</CardContent>
									</Card>
								</Grid>
							))}
						</Grid>
					)}
				</Container>
			</Layout>{" "}
			{/* Add/Edit Dialog - TIẾP TỤC Ở ĐÂY */}
			<Dialog
				open={dialogOpen}
				onClose={handleCloseDialog}
				maxWidth="lg"
				fullWidth
				TransitionProps={{
					onEntered: () => {
						// Trigger resize event để map invalidate size
						setTimeout(() => {
							window.dispatchEvent(new Event("resize"));
						}, 50);
					},
				}}
			>
				<form onSubmit={handleSubmit(onSubmit)}>
					<DialogTitle
						sx={{
							pb: 2,
							background: "var(--primary-gradient)",
							color: "primary.contrastText",
							borderRadius: "12px 12px 0 0",
							display: "flex",
							alignItems: "center",
							gap: 2,
						}}
					>
						<Avatar sx={{ bgcolor: (theme) => alpha(theme.palette.common.white, 0.2) }}>
							{editingLocation ? <EditIcon /> : <AddIcon />}
						</Avatar>
						<Box>
							<Typography variant="h6" sx={{ fontWeight: 600 }}>
								{editingLocation ? "Chỉnh sửa địa chỉ cửa hàng" : "Thêm địa chỉ cửa hàng mới"}
							</Typography>
							<Typography variant="body2" sx={{ opacity: 0.9 }}>
								{editingLocation
									? "Cập nhật thông tin địa chỉ cửa hàng"
									: "Thêm chi nhánh hoặc địa chỉ cửa hàng mới"}
							</Typography>
						</Box>
					</DialogTitle>
					<DialogContent sx={{ p: 3, mt: 1 }}>
						<Grid container spacing={3}>
							{/* Basic Info */}
							<Grid item xs={12}>
								<Box
									sx={{
										p: 2,
										bgcolor: (theme) => alpha(theme.palette.primary.main, 0.05),
										borderRadius: 2,
										border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.1)}`,
									}}
								>
									<Typography
										variant="subtitle2"
										sx={{ mb: 2, fontWeight: 600, color: "primary.main", display: "flex", alignItems: "center", gap: 1 }}
									>
										<BusinessIcon fontSize="small" /> Thông tin cơ bản
									</Typography>
									<Grid container spacing={2}>
										<Grid item xs={12}>
											<TextField
												{...register("name", {
													required: "Tên cửa hàng là bắt buộc",
												})}
												fullWidth
												label="Tên cửa hàng / Chi nhánh"
												error={!!errors.name}
												helperText={errors.name?.message}
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
										<Grid item xs={12} md={6}>
											<TextField
												{...register("phone", {
													required: "Số điện thoại là bắt buộc",
													pattern: {
														value: /^[0-9]+$/,
														message: "Số điện thoại không hợp lệ",
													},
												})}
												fullWidth
												label="Số điện thoại"
												error={!!errors.phone}
												helperText={errors.phone?.message}
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
										<Grid item xs={12} md={6}>
											<TextField
												{...register("email", {
													pattern: {
														value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
														message: "Email không hợp lệ",
													},
												})}
												fullWidth
												label="Email"
												error={!!errors.email}
												helperText={errors.email?.message}
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
										<Grid item xs={12} md={6}>
											<TextField
												{...register("openingHours")}
												fullWidth
												label="Giờ mở cửa"
												placeholder="VD: 8:00 - 22:00"
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
										<Grid item xs={12} md={6}>
											<Box display="flex" gap={2} alignItems="center" height="100%">
												<FormControlLabel
													control={
														<Checkbox
															{...register("isActive")}
															defaultChecked
														/>
													}
													label="Đang hoạt động"
												/>
												<FormControlLabel
													control={<Checkbox {...register("isMain")} />}
													label={
														<Box display="flex" alignItems="center" gap={1}>
															<StarIcon
																sx={{
																	fontSize: 18,
																	color: "warning.main",
																}}
															/>
															Chi nhánh chính
														</Box>
													}
												/>
											</Box>
										</Grid>
										<Grid item xs={12}>
											<TextField
												{...register("description")}
												fullWidth
												label="Mô tả"
												multiline
												rows={2}
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
									</Grid>
								</Box>
							</Grid>

							{/* Location Info */}
							<Grid item xs={12}>
								<Box
									sx={{
										p: 2,
										bgcolor: (theme) => alpha(theme.palette.success.main, 0.05),
										borderRadius: 2,
										border: (theme) => `1px solid ${alpha(theme.palette.success.main, 0.1)}`,
									}}
								>
									<Typography
										variant="subtitle2"
										sx={{ mb: 2, fontWeight: 600, color: "success.main", display: "flex", alignItems: "center", gap: 1 }}
									>
										<LocationIcon fontSize="small" /> Thông tin địa chỉ
									</Typography>

									{/* Autocomplete tìm kiếm địa chỉ */}
									<Box sx={{ mb: 3 }}>
										<AddressAutocomplete
											value={searchValue}
											onChange={setSearchValue}
											onSelectAddress={handleAddressSelect}
											label="Tìm kiếm địa chỉ nhanh"
											placeholder="Nhập địa chỉ để tìm kiếm"
										/>
										<Typography
											variant="caption"
											color="text.secondary"
											sx={{ display: "block", mt: 1 }}
										>
											Gợi ý: Gõ địa chỉ để tìm kiếm hoặc click vào bản đồ bên dưới
										</Typography>
									</Box>

									{/* Map picker */}
									<Box sx={{ mb: 3 }}>
										<MapPicker
											onLocationSelect={handleMapLocationSelect}
											height="350px"
											initialCenter={
												selectedCoordinates
													? [selectedCoordinates.lat, selectedCoordinates.lng]
													: undefined
											}
										/>
										{selectedCoordinates && (
											<Typography
												variant="caption"
												color="text.secondary"
												sx={{ display: "block", mt: 1, textAlign: "center" }}
											>
												Tọa độ đã chọn: {selectedCoordinates.lat.toFixed(6)},{" "}
												{selectedCoordinates.lng.toFixed(6)}
											</Typography>
										)}
									</Box>

									<Grid container spacing={2}>
										<Grid item xs={12} md={4}>
											<TextField
												{...register("city", {
													required: "Tỉnh/Thành phố là bắt buộc",
												})}
												fullWidth
												label="Tỉnh/Thành phố"
												error={!!errors.city}
												helperText={errors.city?.message}
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
										<Grid item xs={12} md={4}>
											<TextField
												{...register("district", {
													required: "Quận/Huyện là bắt buộc",
												})}
												fullWidth
												label="Quận/Huyện"
												error={!!errors.district}
												helperText={errors.district?.message}
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
										<Grid item xs={12} md={4}>
											<TextField
												{...register("ward", {
													required: "Phường/Xã là bắt buộc",
												})}
												fullWidth
												label="Phường/Xã"
												error={!!errors.ward}
												helperText={errors.ward?.message}
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
										<Grid item xs={12}>
											<TextField
												{...register("address", {
													required: "Địa chỉ cụ thể là bắt buộc",
												})}
												fullWidth
												label="Số nhà, tên đường"
												error={!!errors.address}
												helperText={errors.address?.message}
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
										<Grid item xs={12} md={6}>
											<TextField
												{...register("latitude", {
													required: "Vĩ độ là bắt buộc",
													pattern: {
														value: /^-?\d+\.?\d*$/,
														message: "Vĩ độ phải là số hợp lệ",
													},
												})}
												fullWidth
												label="Vĩ độ (Latitude)"
												error={!!errors.latitude}
												helperText={errors.latitude?.message}
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
										<Grid item xs={12} md={6}>
											<TextField
												{...register("longitude", {
													required: "Kinh độ là bắt buộc",
													pattern: {
														value: /^-?\d+\.?\d*$/,
														message: "Kinh độ phải là số hợp lệ",
													},
												})}
												fullWidth
												label="Kinh độ (Longitude)"
												error={!!errors.longitude}
												helperText={errors.longitude?.message}
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
									</Grid>
								</Box>
							</Grid>
						</Grid>
					</DialogContent>
					<DialogActions sx={{ p: 3, gap: 2 }}>
						<Button
							onClick={handleCloseDialog}
							variant="outlined"
							sx={{
								borderRadius: 2,
								px: 3,
								borderColor: "grey.300",
								color: "text.secondary",
								"&:hover": {
									borderColor: "grey.400",
									bgcolor: "grey.50",
								},
							}}
						>
							Hủy bỏ
						</Button>
						<Button
							type="submit"
							variant="contained"
							disabled={submitting}
							sx={{
								borderRadius: 2,
								px: 4,
								background: "var(--primary-gradient)",
								boxShadow: "var(--shadow-lg)",
								"&:hover": {
									background: "var(--primary-gradient)",
									filter: "brightness(0.92)",
									boxShadow: "var(--shadow-xl)",
								},
								"&:disabled": {
									background: "grey.300",
								},
							}}
						>
							{submitting ? (
								<Stack direction="row" alignItems="center" spacing={1}>
									<CircularProgress size={16} color="inherit" />
									<Typography variant="body2">Đang xử lý...</Typography>
								</Stack>
							) : editingLocation ? (
								"Cập nhật"
							) : (
								"Thêm mới"
							)}
						</Button>
					</DialogActions>
				</form>
			</Dialog>
		</>
	);
};

export default AdminStoreLocationsPage;
