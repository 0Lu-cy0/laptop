import React, { useState } from "react";
import {
	Paper,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	IconButton,
	Chip,
	Avatar,
	Box,
	Typography,
	Button,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	TextField,
	Switch,
	FormControlLabel,
	Alert,
	CircularProgress,
} from "@mui/material";
import {
	Edit as EditIcon,
	Delete as DeleteIcon,
	Add as AddIcon,
	CloudUpload as CloudUploadIcon,
} from "@mui/icons-material";
import { Banner } from "../../types";
import { useBanners } from "../../hooks/useBanners";
import { bannerService } from "../../services/bannerService";

const BannerTable: React.FC = () => {
	const { banners, loading, refetch } = useBanners();
	const [openDialog, setOpenDialog] = useState(false);
	const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
	const [formData, setFormData] = useState({
		title: "",
		isActive: true,
		sortOrder: 0,
	});
	const [selectedFile, setSelectedFile] = useState<File | null>(null);
	const [previewImage, setPreviewImage] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleOpenDialog = (banner?: Banner) => {
		if (banner) {
			setEditingBanner(banner);
			setFormData({
				title: banner.title,
				isActive: banner.isActive,
				sortOrder: banner.sortOrder,
			});
			setPreviewImage(banner.imageUrl || null);
		} else {
			setEditingBanner(null);
			setFormData({
				title: "",
				isActive: true,
				sortOrder: 0,
			});
			setPreviewImage(null);
		}
		setSelectedFile(null);
		setError(null);
		setOpenDialog(true);
	};

	const handleCloseDialog = () => {
		setOpenDialog(false);
		setEditingBanner(null);
		setFormData({
			title: "",
			isActive: true,
			sortOrder: 0,
		});
		setSelectedFile(null);
		setPreviewImage(null);
		setError(null);
	};

	const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		if (file) {
			setSelectedFile(file);

			// Create preview
			const reader = new FileReader();
			reader.onload = (e) => {
				setPreviewImage(e.target?.result as string);
			};
			reader.readAsDataURL(file);
		}
	};

	const handleSubmit = async () => {
		setSubmitting(true);
		setError(null);

		try {
			const submitFormData = new FormData();
			submitFormData.append("title", formData.title);
			submitFormData.append("sortOrder", formData.sortOrder.toString());
			submitFormData.append("isActive", formData.isActive.toString());

			if (selectedFile) {
				submitFormData.append("file", selectedFile);
			}

			if (editingBanner) {
				await bannerService.updateBanner(editingBanner.id, submitFormData);
			} else {
				await bannerService.createBanner(submitFormData);
			}
			handleCloseDialog();
			refetch();
		} catch (error: any) {
			console.error("Error saving banner:", error);
			setError(error.response?.data?.message || "Có lỗi xảy ra khi lưu banner");
		} finally {
			setSubmitting(false);
		}
	};

	const handleDelete = async (id: string) => {
		if (window.confirm("Bạn có chắc chắn muốn xóa banner này?")) {
			try {
				await bannerService.deleteBanner(id);
				refetch();
			} catch (error) {
				console.error("Error deleting banner:", error);
			}
		}
	};

	if (loading) {
		return (
			<Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
				<Typography>Đang tải...</Typography>
			</Box>
		);
	}

	return (
		<Paper sx={{ p: 3 }}>
			<Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
				<Typography variant="h5" component="h1">
					Quản lý Banner
				</Typography>
				<Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenDialog()}>
					Thêm Banner
				</Button>
			</Box>

			<TableContainer>
				<Table>
					<TableHead>
						<TableRow>
							<TableCell>Hình ảnh</TableCell>
							<TableCell>Tiêu đề</TableCell>
							<TableCell>Trạng thái</TableCell>
							<TableCell>Thứ tự</TableCell>
							<TableCell align="center">Thao tác</TableCell>
						</TableRow>
					</TableHead>
					<TableBody>
						{banners.map((banner) => (
							<TableRow key={banner.id} hover>
								<TableCell>
									<Avatar
										src={banner.imageUrl}
										alt={banner.title}
										variant="rounded"
										sx={{ width: 80, height: 50 }}
									/>
								</TableCell>
								<TableCell>
									<Typography variant="body1" fontWeight="medium">
										{banner.title}
									</Typography>
								</TableCell>
								<TableCell>
									<Chip
										label={banner.isActive ? "Hoạt động" : "Tạm dừng"}
										color={banner.isActive ? "success" : "default"}
										size="small"
									/>
								</TableCell>
								<TableCell>{banner.sortOrder}</TableCell>
								<TableCell align="center">
									<IconButton
										size="small"
										onClick={() => handleOpenDialog(banner)}
										sx={{ mr: 1 }}
									>
										<EditIcon />
									</IconButton>
									<IconButton
										size="small"
										onClick={() => handleDelete(banner.id)}
										color="error"
									>
										<DeleteIcon />
									</IconButton>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</TableContainer>

			{/* Add/Edit Dialog */}
			<Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
				<DialogTitle>{editingBanner ? "Chỉnh sửa Banner" : "Thêm Banner mới"}</DialogTitle>
				<DialogContent sx={{ pt: 2 }}>
					<TextField
						autoFocus
						margin="dense"
						label="Tiêu đề"
						fullWidth
						variant="outlined"
						value={formData.title}
						onChange={(e) => setFormData({ ...formData, title: e.target.value })}
						sx={{ mb: 2 }}
						required
					/>

					<Box sx={{ mb: 2 }}>
						<Button
							component="label"
							variant="outlined"
							startIcon={<CloudUploadIcon />}
							sx={{ mb: 2 }}
						>
							{selectedFile ? "Đổi hình ảnh" : "Chọn hình ảnh"}
							<input
								type="file"
								accept="image/*"
								onChange={handleFileChange}
								style={{ display: "none" }}
							/>
						</Button>

						{!editingBanner && !selectedFile && (
							<Typography variant="body2" color="error" sx={{ mt: 1 }}>
								* Hình ảnh là bắt buộc cho banner mới
							</Typography>
						)}

						{previewImage && (
							<Box sx={{ mt: 2 }}>
								<Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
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

					<TextField
						margin="dense"
						label="Thứ tự hiển thị"
						type="number"
						fullWidth
						variant="outlined"
						value={formData.sortOrder}
						onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })}
						sx={{ mb: 2 }}
					/>

					<FormControlLabel
						control={
							<Switch
								checked={formData.isActive}
								onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
							/>
						}
						label="Hoạt động"
					/>

					{error && (
						<Alert severity="error" sx={{ mt: 2 }}>
							{error}
						</Alert>
					)}
				</DialogContent>
				<DialogActions>
					<Button onClick={handleCloseDialog} disabled={submitting}>
						Hủy
					</Button>
					<Button
						onClick={handleSubmit}
						variant="contained"
						disabled={submitting || !formData.title || (!editingBanner && !selectedFile)}
						startIcon={submitting ? <CircularProgress size={16} /> : null}
					>
						{submitting ? "Đang lưu..." : editingBanner ? "Cập nhật" : "Thêm"}
					</Button>
				</DialogActions>
			</Dialog>
		</Paper>
	);
};

export default BannerTable;
