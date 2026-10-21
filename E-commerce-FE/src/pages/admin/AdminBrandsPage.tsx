import React, { useState, useEffect } from "react";
import {
	Box,
	Typography,
	Button,
	Card,
	CardContent,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	Paper,
	IconButton,
	Chip,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	TextField,
	FormControlLabel,
	Switch,
	CircularProgress,
	Alert,
	Avatar,
} from "@mui/material";
import {
	Add as AddIcon,
	Edit as EditIcon,
	Delete as DeleteIcon,
	Visibility as VisibilityIcon,
	VisibilityOff as VisibilityOffIcon,
	CloudUpload as CloudUploadIcon,
	Business as BusinessIcon,
} from "@mui/icons-material";
import AdminLayout from "../../components/admin/AdminLayout";
import { brandService, Brand } from "../../services/categoryService";

interface BrandFormData {
	name: string;
	slug: string;
	description: string;
	country: string;
	sortOrder: number;
	isActive: boolean;
	file?: File;
}

const AdminBrandsPage: React.FC = () => {
	const [brands, setBrands] = useState<Brand[]>([]);
	const [loading, setLoading] = useState(true);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
	const [formData, setFormData] = useState<BrandFormData>({
		name: "",
		slug: "",
		description: "",
		country: "",
		sortOrder: 0,
		isActive: true,
	});
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [success, setSuccess] = useState<string | null>(null);
	const [previewImage, setPreviewImage] = useState<string | null>(null);

	useEffect(() => {
		fetchBrands();
	}, []);

	const fetchBrands = async () => {
		try {
			setLoading(true);
			const response = await brandService.getAllBrands();
			console.log("Brands response:", response);
			// Handle the correct API response structure
			if (response?.data?.brands && Array.isArray(response.data.brands)) {
				setBrands(response.data.brands);
			} else if (Array.isArray(response)) {
				setBrands(response);
			} else if (response?.brands && Array.isArray(response.brands)) {
				setBrands(response.brands);
			} else {
				console.warn("Unexpected brands response structure:", response);
				setBrands([]);
			}
		} catch (error: any) {
			console.error("Error fetching brands:", error);
			const errorMessage = error.response?.data?.message || "Không thể tải danh sách thương hiệu";
			setError(errorMessage);
		} finally {
			setLoading(false);
		}
	};

	const handleOpenDialog = (brand?: Brand) => {
		if (brand) {
			setEditingBrand(brand);
			setFormData({
				name: brand.name,
				slug: brand.slug || "",
				description: brand.description || "",
				country: brand.country || "",
				sortOrder: brand.sortOrder || 0,
				isActive: brand.isActive,
			});
			setPreviewImage(brand.logo || null);
		} else {
			setEditingBrand(null);
			setFormData({
				name: "",
				slug: "",
				description: "",
				country: "",
				sortOrder: 0,
				isActive: true,
			});
			setPreviewImage(null);
		}
		setDialogOpen(true);
		setError(null);
		setSuccess(null);
	};

	const handleCloseDialog = () => {
		setDialogOpen(false);
		setEditingBrand(null);
		setFormData({
			name: "",
			slug: "",
			description: "",
			country: "",
			sortOrder: 0,
			isActive: true,
		});
		setPreviewImage(null);
		setError(null);
		setSuccess(null);
	};

	const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		if (file) {
			setFormData({ ...formData, file });

			// Create preview
			const reader = new FileReader();
			reader.onload = (e) => {
				setPreviewImage(e.target?.result as string);
			};
			reader.readAsDataURL(file);
		}
	};

	const handleSubmit = async (event: React.FormEvent) => {
		event.preventDefault();
		setSubmitting(true);
		setError(null);

		try {
			const submitFormData = new FormData();
			submitFormData.append("name", formData.name);
			submitFormData.append("slug", formData.slug);
			submitFormData.append("description", formData.description);
			submitFormData.append("country", formData.country);
			submitFormData.append("sortOrder", formData.sortOrder.toString());
			submitFormData.append("isActive", formData.isActive.toString());

			if (formData.file) {
				submitFormData.append("logo", formData.file);
			}

			if (editingBrand) {
				await brandService.updateBrand(editingBrand.id, submitFormData);
				setSuccess("Cập nhật thương hiệu thành công!");
			} else {
				await brandService.createBrand(submitFormData);
				setSuccess("Thêm thương hiệu thành công!");
			}

			await fetchBrands();
			handleCloseDialog();
		} catch (error: any) {
			console.error("Error submitting brand:", error);
			setError(error.response?.data?.message || "Có lỗi xảy ra khi lưu thương hiệu");
		} finally {
			setSubmitting(false);
		}
	};

	const handleToggleActive = async (brand: Brand) => {
		try {
			const formData = new FormData();
			formData.append("name", brand.name);
			formData.append("slug", brand.slug || "");
			formData.append("description", brand.description || "");
			formData.append("country", brand.country || "");
			formData.append("sortOrder", (brand.sortOrder || 0).toString());
			formData.append("isActive", (!brand.isActive).toString());

			await brandService.updateBrand(brand.id, formData);
			setSuccess(`Thương hiệu đã ${brand.isActive ? "ẩn" : "hiển thị"}`);
			await fetchBrands();
		} catch (error: any) {
			console.error("Error toggling brand status:", error);
			const errorMessage =
				error.response?.data?.message || "Có lỗi xảy ra khi cập nhật trạng thái thương hiệu";
			setError(errorMessage);
		}
	};

	const handleDelete = async (brandId: string) => {
		if (!window.confirm("Bạn có chắc chắn muốn xóa thương hiệu này?")) {
			return;
		}

		try {
			await brandService.deleteBrand(brandId);
			setSuccess("Xóa thương hiệu thành công!");
			await fetchBrands();
		} catch (error: any) {
			console.error("Error deleting brand:", error);
			const errorMessage = error.response?.data?.message || "Có lỗi xảy ra khi xóa thương hiệu";
			setError(errorMessage);
		}
	};

	const formatDate = (dateString: string) => {
		return new Date(dateString).toLocaleString("vi-VN");
	};

	if (loading) {
		return (
			<AdminLayout>
				<Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh" }}>
					<CircularProgress size={60} />
				</Box>
			</AdminLayout>
		);
	}

	return (
		<AdminLayout>
			<Box sx={{ p: 3 }}>
				{/* Header */}
				<Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
					<Typography
						variant="h4"
						component="h1"
						sx={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 1 }}
					>
						<BusinessIcon sx={{ color: "primary.main" }} />
						Quản lý Thương hiệu
					</Typography>
					<Button
						variant="contained"
						startIcon={<AddIcon />}
						onClick={() => handleOpenDialog()}
						sx={{ borderRadius: 2 }}
					>
						Thêm Thương hiệu
					</Button>
				</Box>

				{/* Success/Error Messages */}
				{success && (
					<Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
						{success}
					</Alert>
				)}
				{error && (
					<Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
						{error}
					</Alert>
				)}

				{/* Brands Table */}
				<Card elevation={3}>
					<CardContent>
						<TableContainer component={Paper}>
							<Table>
								<TableHead>
									<TableRow>
										<TableCell>Logo</TableCell>
										<TableCell>Tên thương hiệu</TableCell>
										<TableCell>Slug</TableCell>
										<TableCell>Mô tả</TableCell>
										<TableCell>Trạng thái</TableCell>
										<TableCell>Ngày tạo</TableCell>
										<TableCell>Hành động</TableCell>
									</TableRow>
								</TableHead>
								<TableBody>
									{brands.map((brand) => (
										<TableRow key={brand.id} hover>
											<TableCell>
												<Avatar
													src={brand.logo}
													variant="rounded"
													sx={{ width: 60, height: 40 }}
												>
													<BusinessIcon />
												</Avatar>
											</TableCell>
											<TableCell>
												<Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
													{brand.name}
												</Typography>
											</TableCell>
											<TableCell>
												<Chip
													label={brand.slug}
													size="small"
													color="primary"
													variant="outlined"
												/>
											</TableCell>
											<TableCell>
												<Typography
													variant="body2"
													color="text.secondary"
													sx={{ maxWidth: 200 }}
												>
													{brand.description || "Không có mô tả"}
												</Typography>
											</TableCell>
											<TableCell>
												<Chip
													label={
														brand.isActive ? "Hoạt động" : "Không hoạt động"
													}
													color={brand.isActive ? "success" : "error"}
													size="small"
												/>
											</TableCell>
											<TableCell>
												<Typography variant="body2" color="text.secondary">
													{formatDate(brand.createdAt)}
												</Typography>
											</TableCell>
											<TableCell>
												<Box sx={{ display: "flex", gap: 1 }}>
													<IconButton
														size="small"
														onClick={() => handleToggleActive(brand)}
														color={brand.isActive ? "warning" : "success"}
													>
														{brand.isActive ? (
															<VisibilityOffIcon />
														) : (
															<VisibilityIcon />
														)}
													</IconButton>
													<IconButton
														size="small"
														onClick={() => handleOpenDialog(brand)}
														color="primary"
													>
														<EditIcon />
													</IconButton>
													<IconButton
														size="small"
														onClick={() => handleDelete(brand.id)}
														color="error"
													>
														<DeleteIcon />
													</IconButton>
												</Box>
											</TableCell>
										</TableRow>
									))}
									{brands.length === 0 && (
										<TableRow>
											<TableCell colSpan={7} align="center" sx={{ py: 4 }}>
												<Typography variant="body1" color="text.secondary">
													Chưa có thương hiệu nào
												</Typography>
											</TableCell>
										</TableRow>
									)}
								</TableBody>
							</Table>
						</TableContainer>
					</CardContent>
				</Card>

				{/* Add/Edit Dialog */}
				<Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
					<form onSubmit={handleSubmit}>
						<DialogTitle>
							{editingBrand ? "Chỉnh sửa Thương hiệu" : "Thêm Thương hiệu mới"}
						</DialogTitle>
						<DialogContent>
							<Box sx={{ display: "flex", flexDirection: "column", gap: 3, pt: 2 }}>
								<TextField
									label="Tên thương hiệu"
									value={formData.name}
									onChange={(e) => setFormData({ ...formData, name: e.target.value })}
									required
									fullWidth
								/>

								<TextField
									label="Slug (đường dẫn)"
									value={formData.slug}
									onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
									placeholder="vd: apple, samsung, dell"
									fullWidth
									helperText="Để trống để tự động tạo từ tên thương hiệu"
								/>

								<TextField
									label="Mô tả"
									value={formData.description}
									onChange={(e) => setFormData({ ...formData, description: e.target.value })}
									multiline
									rows={3}
									fullWidth
								/>

								<TextField
									label="Quốc gia"
									value={formData.country}
									onChange={(e) => setFormData({ ...formData, country: e.target.value })}
									placeholder="vd: USA, Korea, China"
									fullWidth
								/>

								<TextField
									label="Thứ tự sắp xếp"
									type="number"
									value={formData.sortOrder}
									onChange={(e) =>
										setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })
									}
									fullWidth
									helperText="Số nhỏ hơn sẽ hiển thị trước"
								/>

								<FormControlLabel
									control={
										<Switch
											checked={formData.isActive}
											onChange={(e) =>
												setFormData({ ...formData, isActive: e.target.checked })
											}
										/>
									}
									label="Trạng thái hoạt động"
								/>

								{/* File Upload */}
								<Box>
									<Button
										component="label"
										variant="outlined"
										startIcon={<CloudUploadIcon />}
										sx={{ mb: 2 }}
									>
										Chọn logo
										<input
											type="file"
											accept="image/*"
											onChange={handleFileChange}
											style={{ display: "none" }}
										/>
									</Button>

									{previewImage && (
										<Box sx={{ mt: 2 }}>
											<Typography
												variant="body2"
												color="text.secondary"
												sx={{ mb: 1 }}
											>
												Xem trước:
											</Typography>
											<img
												src={previewImage}
												alt="Preview"
												style={{
													width: "100%",
													maxHeight: "200px",
													objectFit: "contain",
													border: "1px solid var(--border)",
													borderRadius: "4px",
												}}
											/>
										</Box>
									)}
								</Box>

								{error && <Alert severity="error">{error}</Alert>}
							</Box>
						</DialogContent>
						<DialogActions>
							<Button onClick={handleCloseDialog}>Hủy</Button>
							<Button
								type="submit"
								variant="contained"
								disabled={submitting || !formData.name}
								startIcon={submitting ? <CircularProgress size={16} /> : null}
							>
								{editingBrand ? "Cập nhật" : "Thêm mới"}
							</Button>
						</DialogActions>
					</form>
				</Dialog>
			</Box>
		</AdminLayout>
	);
};

export default AdminBrandsPage;
