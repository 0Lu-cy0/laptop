import React, { useState } from "react";
import {
	Paper,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	Button,
	IconButton,
	Box,
	Typography,
	Chip,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogActions,
	Alert,
	CircularProgress,
} from "@mui/material";
import { Edit, Delete, Visibility, Star } from "@mui/icons-material";
import { Laptop } from "../../types";
import { laptopService } from "../../services/laptopService";
import toast from "react-hot-toast";

interface LaptopTableProps {
	laptops: Laptop[];
	onEdit: (laptop: Laptop) => void;
	onDelete: (id: string) => void;
	onRefresh: () => void;
}

const LaptopTable: React.FC<LaptopTableProps> = ({ laptops, onEdit, onDelete, onRefresh }) => {
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [selectedLaptop, setSelectedLaptop] = useState<Laptop | null>(null);
	const [loading, setLoading] = useState(false);

	const formatPrice = (price: number) => {
		return new Intl.NumberFormat("vi-VN", {
			style: "currency",
			currency: "VND",
		}).format(price);
	};

	const handleDeleteClick = (laptop: Laptop) => {
		setSelectedLaptop(laptop);
		setDeleteDialogOpen(true);
	};

	const handleDeleteConfirm = async () => {
		if (!selectedLaptop) return;

		try {
			setLoading(true);
			await laptopService.deleteLaptop(selectedLaptop.id);
			toast.success("Xóa laptop thành công");
			onDelete(selectedLaptop.id);
			onRefresh();
		} catch (error) {
			toast.error("Có lỗi xảy ra khi xóa laptop");
			console.error("Error deleting laptop:", error);
		} finally {
			setLoading(false);
			setDeleteDialogOpen(false);
			setSelectedLaptop(null);
		}
	};

	const getStockStatus = (stock: number) => {
		if (stock === 0) {
			return <Chip label="Hết hàng" color="error" size="small" />;
		} else if (stock <= 5) {
			return <Chip label="Sắp hết" color="warning" size="small" />;
		} else {
			return <Chip label="Còn hàng" color="success" size="small" />;
		}
	};

	return (
		<>
			<TableContainer component={Paper}>
				<Table>
					<TableHead>
						<TableRow>
							<TableCell>Hình ảnh</TableCell>
							<TableCell>Tên sản phẩm</TableCell>
							<TableCell>Thương hiệu</TableCell>
							<TableCell>Giá</TableCell>
							<TableCell>Tồn kho</TableCell>
							<TableCell>Đánh giá</TableCell>
							<TableCell>Trạng thái</TableCell>
							<TableCell>Thao tác</TableCell>
						</TableRow>
					</TableHead>
					<TableBody>
						{laptops.map((laptop) => (
							<TableRow key={laptop.id} hover>
								<TableCell>
									<img
										src={laptop.images?.[0] || "/images/laptop-placeholder.jpg"}
										alt={laptop.name}
										style={{
											width: 60,
											height: 60,
											objectFit: "cover",
											borderRadius: 4,
										}}
									/>
								</TableCell>
								<TableCell>
									<Typography variant="body2" fontWeight="medium">
										{laptop.name}
									</Typography>
									<Typography variant="caption" color="text.secondary">
										{laptop.model}
									</Typography>
								</TableCell>
								<TableCell>{laptop.brand?.name || laptop.brand}</TableCell>
								<TableCell>
									<Typography variant="body2" fontWeight="medium">
										{formatPrice(laptop.price)}
									</Typography>
									{laptop.originalPrice && (
										<Typography
											variant="caption"
											sx={{ textDecoration: "line-through" }}
											color="text.secondary"
										>
											{formatPrice(laptop.originalPrice)}
										</Typography>
									)}
								</TableCell>
								<TableCell>{laptop.stock}</TableCell>
								<TableCell>
									<Typography
										variant="body2"
										sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}
									>
										<Star color="warning" sx={{ fontSize: 16 }} /> {laptop.rating} ({laptop.reviews})
									</Typography>
								</TableCell>
								<TableCell>{getStockStatus(laptop.stock)}</TableCell>
								<TableCell>
									<Box sx={{ display: "flex", gap: 1 }}>
										<IconButton
											size="small"
											color="info"
											onClick={() => window.open(`/products/${laptop.id}`, "_blank")}
										>
											<Visibility />
										</IconButton>
										<IconButton
											size="small"
											color="primary"
											onClick={() => onEdit(laptop)}
										>
											<Edit />
										</IconButton>
										<IconButton
											size="small"
											color="error"
											onClick={() => handleDeleteClick(laptop)}
										>
											<Delete />
										</IconButton>
									</Box>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</TableContainer>

			{/* Delete Confirmation Dialog */}
			<Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)} maxWidth="sm" fullWidth>
				<DialogTitle>Xác nhận xóa laptop</DialogTitle>
				<DialogContent>
					<Alert severity="warning" sx={{ mb: 2 }}>
						Bạn có chắc chắn muốn xóa laptop "{selectedLaptop?.name}"? Hành động này không thể hoàn
						tác.
					</Alert>
				</DialogContent>
				<DialogActions>
					<Button onClick={() => setDeleteDialogOpen(false)} disabled={loading}>
						Hủy
					</Button>
					<Button onClick={handleDeleteConfirm} color="error" variant="contained" disabled={loading}>
						{loading ? <CircularProgress size={20} /> : "Xóa"}
					</Button>
				</DialogActions>
			</Dialog>
		</>
	);
};

export default LaptopTable;
