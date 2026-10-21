import React, { useState, useEffect } from "react";
import {
	Box,
	Button,
	Card,
	CardContent,
	Chip,
	Container,
	Dialog,
	DialogActions,
	DialogContent,
	DialogTitle,
	IconButton,
	Paper,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	TextField,
	Typography,
	Alert,
	CircularProgress,
} from "@mui/material";
import { Add, Edit, Delete, Visibility } from "@mui/icons-material";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/AdminLayout";
import CouponForm from "../../components/admin/CouponForm";
import api from "../../services/api";

interface Coupon {
	id: string;
	code: string;
	name: string;
	description?: string;
	type: "PERCENTAGE" | "FIXED_AMOUNT";
	value: number;
	minOrderAmount?: number;
	maxDiscountAmount?: number;
	usageLimit?: number;
	usedCount: number;
	startDate: string;
	endDate: string;
	status: "ACTIVE" | "INACTIVE" | "EXPIRED";
	isFirstOrderOnly: boolean;
}

const AdminCouponsPage: React.FC = () => {
	const [coupons, setCoupons] = useState<Coupon[]>([]);
	const [loading, setLoading] = useState(true);
	const [openDialog, setOpenDialog] = useState(false);
	const [selectedCoupon, setSelectedCoupon] = useState<Coupon | null>(null);
	const [searchTerm, setSearchTerm] = useState("");

	useEffect(() => {
		loadCoupons();
	}, []);

	const loadCoupons = async () => {
		try {
			setLoading(true);
			const response = await api.get("/coupons");
			setCoupons(response.data.data.coupons || response.data.data);
		} catch (error) {
			console.error("Error loading coupons:", error);
			toast.error("Không thể tải danh sách coupon");
		} finally {
			setLoading(false);
		}
	};

	const handleCreateCoupon = () => {
		setSelectedCoupon(null);
		setOpenDialog(true);
	};

	const handleEditCoupon = (coupon: Coupon) => {
		setSelectedCoupon(coupon);
		setOpenDialog(true);
	};

	const handleDeleteCoupon = async (couponId: string) => {
		if (!window.confirm("Bạn có chắc chắn muốn xóa coupon này?")) return;

		try {
			await api.delete(`/coupons/${couponId}`);
			toast.success("Xóa coupon thành công");
			loadCoupons();
		} catch (error) {
			console.error("Error deleting coupon:", error);
			toast.error("Không thể xóa coupon");
		}
	};

	const handleCloseDialog = () => {
		setOpenDialog(false);
		setSelectedCoupon(null);
	};

	const handleSaveCoupon = async (couponData: any) => {
		try {
			if (selectedCoupon) {
				await api.put(`/coupons/${selectedCoupon.id}`, couponData);
				toast.success("Cập nhật coupon thành công");
			} else {
				await api.post("/coupons", couponData);
				toast.success("Tạo coupon thành công");
			}
			loadCoupons();
			handleCloseDialog();
		} catch (error: any) {
			console.error("Error saving coupon:", error);
			toast.error(error.response?.data?.message || "Có lỗi xảy ra");
		}
	};

	const getStatusColor = (status: string) => {
		switch (status) {
			case "ACTIVE":
				return "success";
			case "INACTIVE":
				return "default";
			case "EXPIRED":
				return "error";
			default:
				return "default";
		}
	};

	const formatDate = (dateString: string) => {
		return new Date(dateString).toLocaleDateString("vi-VN");
	};

	const formatValue = (coupon: Coupon) => {
		if (coupon.type === "PERCENTAGE") {
			return `${coupon.value}%`;
		}
		return `${coupon.value.toLocaleString()} VND`;
	};

	const filteredCoupons = coupons.filter(
		(coupon) =>
			coupon.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
			coupon.name.toLowerCase().includes(searchTerm.toLowerCase()),
	);

	return (
		<AdminLayout>
			<Container maxWidth="xl" sx={{ py: 4 }}>
				<Box sx={{ mb: 4, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
					<Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
						Quản lý Coupon
					</Typography>
					<Button variant="contained" startIcon={<Add />} onClick={handleCreateCoupon}>
						Tạo Coupon Mới
					</Button>
				</Box>

				<Card sx={{ mb: 3 }}>
					<CardContent>
						<TextField
							fullWidth
							placeholder="Tìm kiếm theo mã hoặc tên coupon..."
							value={searchTerm}
							onChange={(e) => setSearchTerm(e.target.value)}
						/>
					</CardContent>
				</Card>

				{loading ? (
					<Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
						<CircularProgress />
					</Box>
				) : filteredCoupons.length === 0 ? (
					<Alert severity="info">Chưa có coupon nào</Alert>
				) : (
					<TableContainer component={Paper}>
						<Table>
							<TableHead>
								<TableRow>
									<TableCell>Mã Coupon</TableCell>
									<TableCell>Tên</TableCell>
									<TableCell>Giá trị</TableCell>
									<TableCell>Đơn tối thiểu</TableCell>
									<TableCell>Sử dụng</TableCell>
									<TableCell>Ngày bắt đầu</TableCell>
									<TableCell>Ngày kết thúc</TableCell>
									<TableCell>Trạng thái</TableCell>
									<TableCell align="right">Thao tác</TableCell>
								</TableRow>
							</TableHead>
							<TableBody>
								{filteredCoupons.map((coupon) => (
									<TableRow key={coupon.id}>
										<TableCell>
											<Typography variant="body2" fontWeight="bold">
												{coupon.code}
											</Typography>
										</TableCell>
										<TableCell>{coupon.name}</TableCell>
										<TableCell>{formatValue(coupon)}</TableCell>
										<TableCell>
											{coupon.minOrderAmount
												? `${coupon.minOrderAmount.toLocaleString()} VND`
												: "-"}
										</TableCell>
										<TableCell>
											{coupon.usedCount} / {coupon.usageLimit || "∞"}
										</TableCell>
										<TableCell>{formatDate(coupon.startDate)}</TableCell>
										<TableCell>{formatDate(coupon.endDate)}</TableCell>
										<TableCell>
											<Chip
												label={coupon.status}
												color={getStatusColor(coupon.status)}
												size="small"
											/>
										</TableCell>
										<TableCell align="right">
											<IconButton
												size="small"
												onClick={() => handleEditCoupon(coupon)}
											>
												<Edit fontSize="small" />
											</IconButton>
											<IconButton
												size="small"
												onClick={() => handleDeleteCoupon(coupon.id)}
											>
												<Delete fontSize="small" />
											</IconButton>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</TableContainer>
				)}

				<Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="md" fullWidth>
					<DialogTitle>{selectedCoupon ? "Chỉnh sửa Coupon" : "Tạo Coupon Mới"}</DialogTitle>
					<DialogContent>
						<CouponForm
							coupon={selectedCoupon}
							onSave={handleSaveCoupon}
							onCancel={handleCloseDialog}
						/>
					</DialogContent>
				</Dialog>
			</Container>
		</AdminLayout>
	);
};

export default AdminCouponsPage;
