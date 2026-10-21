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
	Avatar,
	Fade,
	Slide,
	Divider,
	Stack,
} from "@mui/material";
import {
	Add as AddIcon,
	Edit as EditIcon,
	Delete as DeleteIcon,
	Home as HomeIcon,
	LocationOn as LocationIcon,
	Phone as PhoneIcon,
	Person as PersonIcon,
	Star as StarIcon,
	LocalShipping as LocalShippingIcon,
	EditNote as EditNoteIcon,
	StickyNote2 as StickyNoteIcon,
} from "@mui/icons-material";
import { alpha } from "@mui/material/styles";
import { tokens } from "../../theme/tokens";
import { TransitionProps } from "@mui/material/transitions";
import { useForm } from "react-hook-form";
import Layout from "../../components/layout/Layout";
import { addressService, Address, CreateAddressRequest } from "../../services/addressService";
import toast from "react-hot-toast";
import MapPicker, { AddressComponents } from "../../components/user/MapPicker";
import AddressAutocomplete, { AddressSuggestion } from "../../components/user/AddressAutocomplete";
import { shippingService, ShippingCalculation } from "../../services/shippingService";

interface AddressFormData extends CreateAddressRequest {}

const Transition = React.forwardRef(function Transition(
	props: TransitionProps & {
		children: React.ReactElement<any, any>;
	},
	ref: React.Ref<unknown>,
) {
	return <Slide direction="up" ref={ref} {...props} />;
});

const AddressPage: React.FC = () => {
	const [addresses, setAddresses] = useState<Address[]>([]);
	const [loading, setLoading] = useState(true);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editingAddress, setEditingAddress] = useState<Address | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [selectedCoordinates, setSelectedCoordinates] = useState<{ lat: number; lng: number } | null>(null);
	const [searchValue, setSearchValue] = useState("");
	const [shippingInfo, setShippingInfo] = useState<ShippingCalculation | null>(null);
	const [calculatingShipping, setCalculatingShipping] = useState(false);

	const {
		register,
		handleSubmit,
		reset,
		setValue,
		watch,
		formState: { errors },
	} = useForm<AddressFormData>();

	useEffect(() => {
		loadAddresses();
	}, []);

	const loadAddresses = async () => {
		try {
			setLoading(true);
			const data = await addressService.getAddresses();
			setAddresses(data);
		} catch (error: any) {
			toast.error("Không thể tải danh sách địa chỉ");
			console.error("Error loading addresses:", error);
		} finally {
			setLoading(false);
		}
	};

	const handleOpenDialog = (address?: Address) => {
		if (address) {
			setEditingAddress(address);
			setValue("fullName", address.fullName);
			setValue("phoneNumber", address.phoneNumber);
			setValue("province", address.province);
			setValue("district", address.district);
			setValue("ward", address.ward);
			setValue("street", address.street);
			setValue("isDefault", address.isDefault);
			setValue("notes", address.notes || "");
		} else {
			setEditingAddress(null);
			reset();
		}
		setDialogOpen(true);
	};

	const handleCloseDialog = () => {
		setDialogOpen(false);
		setEditingAddress(null);
		setSelectedCoordinates(null);
		setShippingInfo(null);
		setSearchValue("");
		reset();
	};

	const handleMapLocationSelect = async (lat: number, lng: number, addressComponents?: AddressComponents) => {
		setSelectedCoordinates({ lat, lng });

		// Auto-fill form với thông tin từ reverse geocoding
		if (addressComponents) {
			if (addressComponents.province) {
				setValue("province", addressComponents.province);
			}
			if (addressComponents.district) {
				setValue("district", addressComponents.district);
			}
			if (addressComponents.ward) {
				setValue("ward", addressComponents.ward);
			}
			if (addressComponents.street) {
				setValue("street", addressComponents.street);
			}

			toast.success(
				`Đã chọn vị trí: ${
					addressComponents.fullAddress?.substring(0, 100) ||
					"Tọa độ " + lat.toFixed(4) + ", " + lng.toFixed(4)
				}`,
			);
		}

		// Tính phí ship
		await calculateShipping(lat, lng);
	};

	const calculateShipping = async (lat: number, lng: number) => {
		try {
			setCalculatingShipping(true);
			const result = await shippingService.calculateShippingByCoordinates(lat, lng, 0);
			setShippingInfo(result);
			toast.success(
				`📦 Phí ship: ${new Intl.NumberFormat("vi-VN", {
					style: "currency",
					currency: "VND",
				}).format(result.shippingFee)} • Khoảng cách: ${result.distance.toFixed(1)}km`,
			);
		} catch (error: any) {
			console.error("Error calculating shipping:", error);
			toast.error("Không thể tính phí ship");
			setShippingInfo(null);
		} finally {
			setCalculatingShipping(false);
		}
	};

	const handleAddressSelect = async (suggestion: AddressSuggestion) => {
		const lat = parseFloat(suggestion.lat);
		const lng = parseFloat(suggestion.lon);

		setSelectedCoordinates({ lat, lng });

		// Parse address components từ Nominatim
		const addr = suggestion.address;

		// Tỉnh/Thành phố
		const province = addr.city || addr.state || addr.town || addr.village || "";
		// Quận/Huyện
		const district = addr.county || addr.city_district || addr.state_district || addr.suburb || "";
		// Phường/Xã
		const ward = addr.suburb || addr.village || "";
		// Đường
		const street = addr.road || "";

		// Auto-fill form
		if (province) setValue("province", province);
		if (district) setValue("district", district);
		if (ward) setValue("ward", ward);
		if (street) setValue("street", street);

		toast.success(`Đã chọn địa chỉ: ${suggestion.display_name.substring(0, 80)}...`);

		// Tính phí ship
		await calculateShipping(lat, lng);
	};

	const onSubmit = async (data: AddressFormData) => {
		try {
			setSubmitting(true);

			if (editingAddress) {
				await addressService.updateAddress(editingAddress.id, data);
				toast.success("Cập nhật địa chỉ thành công");
			} else {
				await addressService.addAddress(data);
				toast.success("Thêm địa chỉ thành công");
			}

			// Đóng dialog trước
			handleCloseDialog();
			// Sau đó reload lại danh sách
			await loadAddresses();
		} catch (error: any) {
			toast.error(error.message || "Có lỗi xảy ra");
		} finally {
			setSubmitting(false);
		}
	};

	const handleDeleteAddress = async (id: string) => {
		if (window.confirm("Bạn có chắc chắn muốn xóa địa chỉ này?")) {
			try {
				await addressService.deleteAddress(id);
				toast.success("Xóa địa chỉ thành công");
				await loadAddresses();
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
				<Box
					sx={{
						background: tokens.gradients.primary,
						minHeight: "100vh",
						pt: 3,
					}}
				>
					<Container maxWidth="lg" sx={{ py: 4 }}>
						{/* Header Section */}
						<Fade in timeout={800}>
							<Box
								sx={{
									background: "rgba(255, 255, 255, 0.95)",
									backdropFilter: "blur(10px)",
									borderRadius: 3,
									p: 4,
									mb: 4,
									boxShadow: tokens.shadows.lg,
									border: "1px solid rgba(255, 255, 255, 0.2)",
								}}
							>
								<Box display="flex" justifyContent="space-between" alignItems="center">
									<Box display="flex" alignItems="center" gap={2}>
										<Avatar
											sx={{
												bgcolor: "primary.main",
												width: 60,
												height: 60,
												background:
													tokens.gradients.primary,
											}}
										>
											<LocationIcon sx={{ fontSize: 30 }} />
										</Avatar>
										<Box>
											<Typography
												variant="h4"
												component="h1"
												sx={{
													fontWeight: 700,
													background:
														tokens.gradients.primary,
													backgroundClip: "text",
													WebkitBackgroundClip: "text",
													WebkitTextFillColor: "transparent",
													mb: 1,
												}}
											>
												Địa chỉ của tôi
											</Typography>
											<Typography variant="body1" color="text.secondary">
												Quản lý địa chỉ giao hàng của bạn
											</Typography>
										</Box>
									</Box>
									<Button
										variant="contained"
										startIcon={<AddIcon />}
										onClick={() => handleOpenDialog()}
										sx={{
											borderRadius: 3,
											px: 3,
											py: 1.5,
											background: tokens.gradients.primary,
											boxShadow: tokens.shadows.md,
											"&:hover": {
												background:
													tokens.colors.primary.dark,
												boxShadow: tokens.shadows.lg,
												transform: "translateY(-2px)",
											},
											transition: `all ${tokens.transitions.css.normal}`,
										}}
									>
										Thêm địa chỉ mới
									</Button>
								</Box>
							</Box>
						</Fade>

						{/* Content Section */}
						{addresses.length === 0 ? (
							<Fade in timeout={1000}>
								<Box
									sx={{
										background: "rgba(255, 255, 255, 0.95)",
										backdropFilter: "blur(10px)",
										borderRadius: 3,
										p: 6,
										textAlign: "center",
										boxShadow: tokens.shadows.lg,
										border: "1px solid rgba(255, 255, 255, 0.2)",
									}}
								>
									<LocationIcon sx={{ fontSize: 80, color: "primary.main", mb: 2 }} />
									<Typography variant="h5" sx={{ mb: 2, fontWeight: 600 }}>
										Chưa có địa chỉ nào
									</Typography>
									<Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
										Bạn chưa có địa chỉ giao hàng nào. Hãy thêm địa chỉ đầu tiên để thuận
										tiện cho việc mua hàng!
									</Typography>
									<Button
										variant="contained"
										startIcon={<AddIcon />}
										onClick={() => handleOpenDialog()}
										size="large"
										sx={{
											borderRadius: 3,
											px: 4,
											py: 2,
											background: tokens.gradients.primary,
										}}
									>
										Thêm địa chỉ đầu tiên
									</Button>
								</Box>
							</Fade>
						) : (
							<Grid container spacing={3}>
								{addresses.map((address, index) => (
									<Grid item xs={12} lg={6} key={address.id}>
										<Fade in timeout={600 + index * 200}>
											<Card
												sx={{
													background: "rgba(255, 255, 255, 0.95)",
													backdropFilter: "blur(10px)",
													borderRadius: 3,
													boxShadow: tokens.shadows.lg,
													border: "1px solid rgba(255, 255, 255, 0.2)",
													transition: `all ${tokens.transitions.css.normal}`,
													"&:hover": {
														transform: "translateY(-5px)",
														boxShadow: tokens.shadows.xl,
													},
													position: "relative",
													overflow: "hidden",
												}}
											>
												{address.isDefault && (
													<Box
														sx={{
															position: "absolute",
															top: 0,
															right: 0,
															background:
																tokens.colors.warning.main,
															color: tokens.colors.common.white,
															px: 2,
															py: 0.5,
															borderBottomLeftRadius: 12,
															fontWeight: 600,
															fontSize: "0.75rem",
															display: "flex",
															alignItems: "center",
															gap: 0.5,
														}}
													>
														<StarIcon sx={{ fontSize: 16 }} />
														MẶC ĐỊNH
													</Box>
												)}
												<CardContent sx={{ p: 3 }}>
													<Box
														display="flex"
														justifyContent="space-between"
														alignItems="start"
														mb={3}
													>
														<Box display="flex" alignItems="center" gap={2}>
															<Avatar
																sx={{
																	bgcolor: "primary.main",
																	width: 48,
																	height: 48,
																	background: address.isDefault
																		? tokens.colors.warning.main
																		: tokens.gradients.primary,
																}}
															>
																<PersonIcon />
															</Avatar>
															<Box>
																<Typography
																	variant="h6"
																	sx={{ fontWeight: 600, mb: 0.5 }}
																>
																	{address.fullName}
																</Typography>
																<Box
																	display="flex"
																	alignItems="center"
																	gap={1}
																>
																	<PhoneIcon
																		sx={{
																			fontSize: 16,
																			color: "text.secondary",
																		}}
																	/>
																	<Typography
																		variant="body2"
																		color="text.secondary"
																	>
																		{address.phoneNumber}
																	</Typography>
																</Box>
															</Box>
														</Box>
														<Box display="flex" gap={1}>
															<IconButton
																size="small"
																onClick={() =>
																	handleOpenDialog(address)
																}
																sx={{
																	bgcolor: alpha(tokens.colors.primary.main, 0.1),
																	width: 44,
																	height: 44,
																	"&:hover": {
																		bgcolor: alpha(tokens.colors.primary.main, 0.2),
																		transform: "scale(1.1)",
																	},
																	transition: `all ${tokens.transitions.css.fast}`,
																}}
															>
																<EditIcon
																	sx={{
																		fontSize: 18,
																		color: "primary.main",
																	}}
																/>
															</IconButton>
															<IconButton
																size="small"
																onClick={() =>
																	handleDeleteAddress(address.id)
																}
																sx={{
																	bgcolor: alpha(tokens.colors.error.main, 0.1),
																	width: 44,
																	height: 44,
																	"&:hover": {
																		bgcolor: alpha(tokens.colors.error.main, 0.2),
																		transform: "scale(1.1)",
																	},
																	transition: `all ${tokens.transitions.css.fast}`,
																}}
															>
																<DeleteIcon
																	sx={{
																		fontSize: 18,
																		color: "error.main",
																	}}
																/>
															</IconButton>
														</Box>
													</Box>

													<Divider sx={{ mb: 2 }} />

													<Box display="flex" alignItems="start" gap={2} mb={2}>
														<LocationIcon
															sx={{
																fontSize: 20,
																color: "primary.main",
																mt: 0.5,
															}}
														/>
														<Box>
															<Typography
																variant="body1"
																sx={{ fontWeight: 500, mb: 1 }}
															>
																Địa chỉ giao hàng
															</Typography>
															<Typography
																variant="body2"
																color="text.secondary"
																sx={{ lineHeight: 1.6 }}
															>
																{address.street}
																{address.ward && `, ${address.ward}`}
																{address.district &&
																	`, ${address.district}`}
																{address.province &&
																	`, ${address.province}`}
																{address.postalCode &&
																	` - ${address.postalCode}`}
															</Typography>
														</Box>
													</Box>

													{address.notes && (
														<Box
															display="flex"
															alignItems="start"
															gap={2}
															mb={2}
														>
															<Box
																sx={{
																	width: 20,
																	height: 20,
																	borderRadius: "50%",
																	bgcolor: "warning.light",
																	display: "flex",
																	alignItems: "center",
																	justifyContent: "center",
																	mt: 0.5,
																}}
															>
																<StickyNoteIcon sx={{ fontSize: 12, color: "warning.dark" }} />
															</Box>
															<Box>
																<Typography
																	variant="body2"
																	sx={{ fontWeight: 500, mb: 0.5 }}
																>
																	Ghi chú
																</Typography>
																<Typography
																	variant="body2"
																	color="text.secondary"
																>
																	{address.notes}
																</Typography>
															</Box>
														</Box>
													)}

													<Box
														display="flex"
														alignItems="center"
														justifyContent="space-between"
														mt={2}
													>
														<Box display="flex" alignItems="center" gap={1}>
															<HomeIcon
																sx={{
																	fontSize: 18,
																	color: "text.secondary",
																}}
															/>
															<Chip
																label={address.type || "HOME"}
																size="small"
																variant="outlined"
																sx={{
																	borderRadius: 2,
																	fontWeight: 500,
																	textTransform: "uppercase",
																	fontSize: "0.7rem",
																}}
															/>
														</Box>
														<Typography
															variant="caption"
															color="text.secondary"
														>
															{new Date(
																address.createdAt,
															).toLocaleDateString("vi-VN")}
														</Typography>
													</Box>
												</CardContent>
											</Card>
										</Fade>
									</Grid>
								))}
							</Grid>
						)}
					</Container>
				</Box>
			</Layout>

			{/* Add/Edit Dialog */}
			<Dialog
				open={dialogOpen}
				onClose={handleCloseDialog}
				maxWidth="md"
				fullWidth
				TransitionComponent={Transition}
				PaperProps={{
					sx: {
						borderRadius: 3,
						background: "rgba(255, 255, 255, 0.95)",
						backdropFilter: "blur(10px)",
					},
				}}
			>
				<form onSubmit={handleSubmit(onSubmit)}>
					<DialogTitle
						sx={{
							pb: 2,
							background: tokens.gradients.primary,
							color: tokens.colors.common.white,
							borderRadius: "12px 12px 0 0",
							display: "flex",
							alignItems: "center",
							gap: 2,
						}}
					>
						<Avatar sx={{ bgcolor: "rgba(255, 255, 255, 0.2)" }}>
							{editingAddress ? <EditIcon /> : <AddIcon />}
						</Avatar>
						<Box>
							<Typography variant="h6" sx={{ fontWeight: 600 }}>
								{editingAddress ? "Chỉnh sửa địa chỉ" : "Thêm địa chỉ mới"}
							</Typography>
							<Typography variant="body2" sx={{ opacity: 0.9 }}>
								{editingAddress
									? "Cập nhật thông tin địa chỉ của bạn"
									: "Thêm địa chỉ giao hàng mới"}
							</Typography>
						</Box>
					</DialogTitle>
					<DialogContent sx={{ p: 3, mt: 1 }}>
						<Grid container spacing={3}>
							<Grid item xs={12}>
								<Box
									sx={{
										p: 2,
										bgcolor: tokens.colors.primary.bg,
										borderRadius: 2,
										border: `1px solid ${tokens.colors.divider}`,
									}}
								>
									<Typography
										variant="subtitle2"
										sx={{ mb: 1, fontWeight: 600, color: "primary.main", display: "flex", alignItems: "center", gap: 1 }}
									>
										<PersonIcon sx={{ fontSize: 18 }} /> Thông tin cá nhân
									</Typography>
									<Grid container spacing={2}>
										<Grid item xs={12} md={6}>
											<TextField
												{...register("fullName", {
													required: "Họ tên là bắt buộc",
												})}
												fullWidth
												label="Họ và tên"
												error={!!errors.fullName}
												helperText={errors.fullName?.message}
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
										<Grid item xs={12} md={6}>
											<TextField
												{...register("phoneNumber", {
													required: "Số điện thoại là bắt buộc",
													pattern: {
														value: /^[0-9]+$/,
														message: "Số điện thoại không hợp lệ",
													},
												})}
												fullWidth
												label="Số điện thoại"
												error={!!errors.phoneNumber}
												helperText={errors.phoneNumber?.message}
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

							<Grid item xs={12}>
								<Box
									sx={{
										p: 2,
										bgcolor: tokens.colors.success.bg,
										borderRadius: 2,
										border: `1px solid ${tokens.colors.divider}`,
									}}
								>
									<Typography
										variant="subtitle2"
										sx={{ mb: 2, fontWeight: 600, color: "success.main", display: "flex", alignItems: "center", gap: 1 }}
									>
										<HomeIcon sx={{ fontSize: 18 }} /> Thông tin địa chỉ
									</Typography>

									{/* Autocomplete tìm kiếm địa chỉ */}
									<Box sx={{ mb: 3 }}>
										<AddressAutocomplete
											value={searchValue}
											onChange={setSearchValue}
											onSelectAddress={handleAddressSelect}
											label="Tìm kiếm địa chỉ nhanh"
											placeholder="Nhập địa chỉ để tìm kiếm (VD: 123 Nguyễn Huệ, Quận 1, TP.HCM)"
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

									{/* Shipping Info */}
									{shippingInfo && (
										<Box
											sx={{
												mb: 3,
												p: 2,
												bgcolor: tokens.colors.primary.bg,
												borderRadius: 2,
												border: `2px solid ${tokens.colors.primary.light}`,
											}}
										>
											<Typography
												variant="subtitle2"
												sx={{
													fontWeight: 600,
													color: "primary.main",
													mb: 1.5,
													display: "flex",
													alignItems: "center",
													gap: 1,
												}}
											>
												<LocalShippingIcon sx={{ fontSize: 18 }} /> Thông tin vận chuyển
											</Typography>
											<Grid container spacing={2}>
												<Grid item xs={6} md={3}>
													<Box
														sx={{
															textAlign: "center",
															p: 1.5,
															bgcolor: "background.paper",
															borderRadius: 1.5,
														}}
													>
														<Typography
															variant="h6"
															sx={{
																color: "primary.main",
																fontWeight: 700,
															}}
														>
															{shippingInfo.distance.toFixed(1)} km
														</Typography>
														<Typography
															variant="caption"
															color="text.secondary"
														>
															Khoảng cách
														</Typography>
													</Box>
												</Grid>
												<Grid item xs={6} md={3}>
													<Box
														sx={{
															textAlign: "center",
															p: 1.5,
															bgcolor: "background.paper",
															borderRadius: 1.5,
														}}
													>
														<Typography
															variant="h6"
															sx={{
																color: "success.main",
																fontWeight: 700,
															}}
														>
															{shippingInfo.estimatedTime} phút
														</Typography>
														<Typography
															variant="caption"
															color="text.secondary"
														>
															Thời gian dự kiến
														</Typography>
													</Box>
												</Grid>
												<Grid item xs={12} md={6}>
													<Box
														sx={{
															textAlign: "center",
															p: 1.5,
															bgcolor: shippingInfo.freeShipping
																? "success.light"
																: "background.paper",
															borderRadius: 1.5,
														}}
													>
														<Typography
															variant="h6"
															sx={{
																color: shippingInfo.freeShipping
																	? "success.dark"
																	: "error.main",
																fontWeight: 700,
															}}
														>
															{shippingInfo.freeShipping
																? "MIỄN PHÍ SHIP"
																: new Intl.NumberFormat("vi-VN", {
																		style: "currency",
																		currency: "VND",
																  }).format(shippingInfo.shippingFee)}
														</Typography>
														<Typography
															variant="caption"
															color="text.secondary"
														>
															Phí vận chuyển
														</Typography>
													</Box>
												</Grid>
											</Grid>
											{calculatingShipping && (
												<Box
													sx={{
														display: "flex",
														alignItems: "center",
														gap: 1,
														mt: 1,
														justifyContent: "center",
													}}
												>
													<CircularProgress size={16} />
													<Typography variant="caption">
														Đang tính phí ship...
													</Typography>
												</Box>
											)}
										</Box>
									)}
									<Grid container spacing={2}>
										<Grid item xs={12} md={4}>
											<TextField
												{...register("province", {
													required: "Tỉnh/Thành phố là bắt buộc",
												})}
												fullWidth
												label="Tỉnh/Thành phố"
												error={!!errors.province}
												helperText={errors.province?.message}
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
												{...register("street", {
													required: "Địa chỉ cụ thể là bắt buộc",
												})}
												fullWidth
												label="Số nhà, tên đường"
												error={!!errors.street}
												helperText={errors.street?.message}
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

							<Grid item xs={12}>
								<Box
									sx={{
										p: 2,
										bgcolor: tokens.colors.secondary.bg,
										borderRadius: 2,
										border: `1px solid ${tokens.colors.divider}`,
									}}
								>
									<Typography
										variant="subtitle2"
										sx={{ mb: 2, fontWeight: 600, color: "secondary.main", display: "flex", alignItems: "center", gap: 1 }}
									>
										<EditNoteIcon sx={{ fontSize: 18 }} /> Thông tin bổ sung
									</Typography>
									<Grid container spacing={2}>
										<Grid item xs={12}>
											<TextField
												{...register("notes")}
												fullWidth
												label="Ghi chú (Ví dụ: Giao hàng sau 18h00)"
												error={!!errors.notes}
												helperText={errors.notes?.message}
												multiline
												rows={3}
												sx={{
													"& .MuiOutlinedInput-root": {
														borderRadius: 2,
													},
												}}
											/>
										</Grid>
										<Grid item xs={12}>
											<FormControlLabel
												control={
													<Checkbox
														{...register("isDefault")}
														sx={{
															"&.Mui-checked": {
																color: "primary.main",
															},
														}}
													/>
												}
												label={
													<Box display="flex" alignItems="center" gap={1}>
														<StarIcon
															sx={{ fontSize: 18, color: "warning.main" }}
														/>
														<Typography
															variant="body2"
															sx={{ fontWeight: 500 }}
														>
															Đặt làm địa chỉ mặc định
														</Typography>
													</Box>
												}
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
								background: tokens.gradients.primary,
								boxShadow: tokens.shadows.md,
								"&:hover": {
									background: tokens.colors.primary.dark,
									boxShadow: tokens.shadows.lg,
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
							) : editingAddress ? (
								"Cập nhật địa chỉ"
							) : (
								"Thêm địa chỉ"
							)}
						</Button>
					</DialogActions>
				</form>
			</Dialog>
		</>
	);
};

export default AddressPage;
