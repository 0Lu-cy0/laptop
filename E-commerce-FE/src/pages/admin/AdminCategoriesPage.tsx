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
	Category as CategoryIcon,
} from "@mui/icons-material";
import AdminLayout from "../../components/admin/AdminLayout";
import { categoryService, Category } from "../../services/categoryService";

interface CategoryFormData {
	name: string;
	slug: string;
	description: string;
	sortOrder: number;
	isActive: boolean;
	file?: File;
}

const AdminCategoriesPage: React.FC = () => {
	const [categories, setCategories] = useState<Category[]>([]);
	const [loading, setLoading] = useState(true);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editingCategory, setEditingCategory] = useState<Category | null>(null);
	const [formData, setFormData] = useState<CategoryFormData>({
		name: "",
		slug: "",
		description: "",
		sortOrder: 0,
		isActive: true,
	});
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [success, setSuccess] = useState<string | null>(null);
	const [previewImage, setPreviewImage] = useState<string | null>(null);

	useEffect(() => {
		fetchCategories();
	}, []);

	const fetchCategories = async () => {
		try {
			setLoading(true);
			const response = await categoryService.getAllCategories();
			console.log("Categories response:", response);
			setCategories(response || []);
		} catch (error: any) {
			console.error("Error fetching categories:", error);
			const errorMessage = error.response?.data?.message || "Không thể tải danh sách danh mục";
			setError(errorMessage);
		} finally {
			setLoading(false);
		}
	};

	const handleOpenDialog = (category?: Category) => {
		if (category) {
			setEditingCategory(category);
			setFormData({
				name: category.name,
				slug: category.slug || "",
				description: category.description || "",
				sortOrder: category.sortOrder || 0,
				isActive: category.isActive,
			});
			setPreviewImage(category.image || null);
		} else {
			setEditingCategory(null);
			setFormData({
				name: "",
				slug: "",
				description: "",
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
		setEditingCategory(null);
		setFormData({ name: "", slug: "", description: "", sortOrder: 0, isActive: true });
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
			submitFormData.append("sortOrder", formData.sortOrder.toString());
			submitFormData.append("isActive", formData.isActive.toString());

			if (formData.file) {
				submitFormData.append("image", formData.file);
			}

			if (editingCategory) {
				await categoryService.updateCategory(editingCategory.id, submitFormData);
				setSuccess("Cập nhật danh mục thành công!");
			} else {
				await categoryService.createCategory(submitFormData);
				setSuccess("Thêm danh mục thành công!");
			}

			await fetchCategories();
			handleCloseDialog();
		} catch (error: any) {
			console.error("Error submitting category:", error);
			setError(error.response?.data?.message || "Có lỗi xảy ra khi lưu danh mục");
		} finally {
			setSubmitting(false);
		}
	};

	const handleToggleActive = async (category: Category) => {
		try {
			const formData = new FormData();
			formData.append("name", category.name);
			formData.append("slug", category.slug || "");
			formData.append("description", category.description || "");
			formData.append("sortOrder", (category.sortOrder || 0).toString());
			formData.append("isActive", (!category.isActive).toString());

			await categoryService.updateCategory(category.id, formData);
			setSuccess(`Danh mục đã ${category.isActive ? "ẩn" : "hiển thị"}`);
			await fetchCategories();
		} catch (error: any) {
			console.error("Error toggling category status:", error);
			const errorMessage = error.response?.data?.message || "Có lỗi xảy ra khi cập nhật trạng thái danh mục";
			setError(errorMessage);
		}
	};

	const handleDelete = async (categoryId: string) => {
		if (!window.confirm("Bạn có chắc chắn muốn xóa danh mục này?")) {
			return;
		}

		try {
			await categoryService.deleteCategory(categoryId);
			setSuccess("Xóa danh mục thành công!");
			await fetchCategories();
		} catch (error: any) {
			console.error("Error deleting category:", error);
			const errorMessage = error.response?.data?.message || "Có lỗi xảy ra khi xóa danh mục";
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
						<CategoryIcon sx={{ color: "primary.main" }} />
						Quản lý Danh mục
					</Typography>
					<Button
						variant="contained"
						startIcon={<AddIcon />}
						onClick={() => handleOpenDialog()}
						sx={{ borderRadius: 2 }}
					>
						Thêm Danh mục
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

				{/* Categories Table */}
				<Card elevation={3}>
					<CardContent>
						<TableContainer component={Paper}>
							<Table>
								<TableHead>
									<TableRow>
										<TableCell>Hình ảnh</TableCell>
										<TableCell>Tên danh mục</TableCell>
										<TableCell>Slug</TableCell>
										<TableCell>Mô tả</TableCell>
										<TableCell>Thứ tự</TableCell>
										<TableCell>Trạng thái</TableCell>
										<TableCell>Ngày tạo</TableCell>
										<TableCell>Hành động</TableCell>
									</TableRow>
								</TableHead>
								<TableBody>
									{categories.map((category) => (
										<TableRow key={category.id} hover>
											<TableCell>
												<Avatar
													src={category.image}
													variant="rounded"
													sx={{ width: 60, height: 40 }}
												>
													<CategoryIcon />
												</Avatar>
											</TableCell>
											<TableCell>
												<Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
													{category.name}
												</Typography>
											</TableCell>
											<TableCell>
												<Chip
													label={category.slug}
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
													{category.description || "Không có mô tả"}
												</Typography>
											</TableCell>
											<TableCell>
												<Chip
													label={category.sortOrder || 0}
													size="small"
													color="info"
													variant="outlined"
												/>
											</TableCell>
											<TableCell>
												<Chip
													label={
														category.isActive
															? "Hoạt động"
															: "Không hoạt động"
													}
													color={category.isActive ? "success" : "error"}
													size="small"
												/>
											</TableCell>
											<TableCell>
												<Typography variant="body2" color="text.secondary">
													{formatDate(category.createdAt)}
												</Typography>
											</TableCell>
											<TableCell>
												<Box sx={{ display: "flex", gap: 1 }}>
													<IconButton
														size="small"
														onClick={() => handleToggleActive(category)}
														color={category.isActive ? "warning" : "success"}
													>
														{category.isActive ? (
															<VisibilityOffIcon />
														) : (
															<VisibilityIcon />
														)}
													</IconButton>
													<IconButton
														size="small"
														onClick={() => handleOpenDialog(category)}
														color="primary"
													>
														<EditIcon />
													</IconButton>
													<IconButton
														size="small"
														onClick={() => handleDelete(category.id)}
														color="error"
													>
														<DeleteIcon />
													</IconButton>
												</Box>
											</TableCell>
										</TableRow>
									))}
									{categories.length === 0 && (
										<TableRow>
											<TableCell colSpan={8} align="center" sx={{ py: 4 }}>
												<Typography variant="body1" color="text.secondary">
													Chưa có danh mục nào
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
						<DialogTitle>{editingCategory ? "Chỉnh sửa Danh mục" : "Thêm Danh mục mới"}</DialogTitle>
						<DialogContent>
							<Box sx={{ display: "flex", flexDirection: "column", gap: 3, pt: 2 }}>
								<TextField
									label="Tên danh mục"
									value={formData.name}
									onChange={(e) => setFormData({ ...formData, name: e.target.value })}
									required
									fullWidth
								/>

								<TextField
									label="Slug"
									value={formData.slug}
									onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
									required
									fullWidth
									helperText="Slug duy nhất cho danh mục (ví dụ: laptop-gaming)"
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
									label="Thứ tự sắp xếp"
									type="number"
									value={formData.sortOrder}
									onChange={(e) =>
										setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })
									}
									fullWidth
									inputProps={{ min: 0 }}
									helperText="Số thứ tự để sắp xếp danh mục"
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
										Chọn hình ảnh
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
								disabled={submitting || !formData.name || !formData.slug}
								startIcon={submitting ? <CircularProgress size={16} /> : null}
							>
								{editingCategory ? "Cập nhật" : "Thêm mới"}
							</Button>
						</DialogActions>
					</form>
				</Dialog>
			</Box>
		</AdminLayout>
	);
};

export default AdminCategoriesPage;
