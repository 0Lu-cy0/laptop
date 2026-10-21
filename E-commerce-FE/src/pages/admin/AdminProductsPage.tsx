import React, { useState, useEffect } from "react";
import {
	Box,
	Typography,
	Button,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	Paper,
	IconButton,
	Dialog,
	DialogTitle,
	DialogContent,
	Chip,
	Avatar,
	CircularProgress,
} from "@mui/material";
import { Add, Edit, Delete, Visibility, Star } from "@mui/icons-material";
import { productService } from "../../services/productService";
import ProductForm from "../../components/admin/ProductForm";
import toast from "react-hot-toast";

interface Product {
	id: string;
	name: string;
	sku: string;
	price: string;
	stock: number;
	thumbnailImage: string | null;
	category?: { name: string };
	brand?: { name: string };
}

const AdminProductsPage: React.FC = () => {
	const [products, setProducts] = useState<Product[]>([]);
	const [loading, setLoading] = useState(false);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editProduct, setEditProduct] = useState<any>(null);

	// Load products từ API mới
	const loadProducts = async () => {
		try {
			setLoading(true);
			const result = await productService.getProducts(0, 50);
			if (result.success && result.data?.data?.products) {
				setProducts(result.data.data.products);
			}
		} catch (error) {
			console.error("Error loading products:", error);
			toast.error("Có lỗi khi tải danh sách sản phẩm");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		loadProducts();
	}, []);

	// Handle create
	const handleCreate = () => {
		setEditProduct(null);
		setDialogOpen(true);
	};

	// Handle form submit
	const handleFormSubmit = async () => {
		setDialogOpen(false);
		setEditProduct(null);
		await loadProducts();
	};

	// Handle form cancel
	const handleFormCancel = () => {
		setDialogOpen(false);
		setEditProduct(null);
	};

	return (
		<Box>
			<Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
				<Typography variant="h4">Quản lý Sản phẩm</Typography>
				<Button variant="contained" startIcon={<Add />} onClick={handleCreate}>
					Thêm sản phẩm mới
				</Button>
			</Box>

			{loading ? (
				<Box display="flex" justifyContent="center" py={4}>
					<CircularProgress />
				</Box>
			) : (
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
							{products.map((product) => (
								<TableRow key={product.id} hover>
									<TableCell>
										<Avatar
											src={product.thumbnailImage || undefined}
											alt={product.name}
											sx={{ width: 56, height: 56 }}
										>
											{product.name.charAt(0)}
										</Avatar>
									</TableCell>
									<TableCell>{product.name}</TableCell>
									<TableCell>{product.brand?.name || "-"}</TableCell>
									<TableCell>
										{new Intl.NumberFormat("vi-VN").format(Number(product.price))} ₫
									</TableCell>
									<TableCell>{product.stock}</TableCell>
									<TableCell>
										<Box
											component="span"
											sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}
										>
											<Star color="warning" sx={{ fontSize: 16 }} /> 0.0 ()
										</Box>
									</TableCell>
									<TableCell>
										<Chip label="Còn hàng" color="success" size="small" />
									</TableCell>
									<TableCell>
										<IconButton size="small" color="primary">
											<Visibility />
										</IconButton>
										<IconButton size="small" color="primary">
											<Edit />
										</IconButton>
										<IconButton size="small" color="error">
											<Delete />
										</IconButton>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</TableContainer>
			)}

			{/* Create/Edit Dialog */}
			<Dialog open={dialogOpen} onClose={handleFormCancel} maxWidth="md" fullWidth>
				<DialogTitle>{"Thêm sản phẩm mới"}</DialogTitle>
				<DialogContent>
					<ProductForm laptop={editProduct} onSubmit={handleFormSubmit} onCancel={handleFormCancel} />
				</DialogContent>
			</Dialog>
		</Box>
	);
};

export default AdminProductsPage;
