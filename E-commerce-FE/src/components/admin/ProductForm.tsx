import React, { useState, useEffect } from "react";
import {
	Box,
	TextField,
	Button,
	Grid,
	FormControl,
	InputLabel,
	Select,
	MenuItem,
	Typography,
	CircularProgress,
} from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import { Laptop } from "../../types";
import { productService } from "../../services/productService";
import { categoryService } from "../../services/categoryService";
import toast from "react-hot-toast";

interface ProductFormProps {
	laptop?: Laptop | null;
	onSubmit: () => void;
	onCancel: () => void;
}

interface ProductFormData {
	name: string;
	sku: string;
	slug: string;
	description: string;
	price: number;
	stock: number;
	categoryName: string;
	brandName: string;
	status: "ACTIVE" | "INACTIVE" | "OUT_OF_STOCK";
	images: FileList | null;
}

const ProductForm: React.FC<ProductFormProps> = ({ laptop, onSubmit, onCancel }) => {
	const [loading, setLoading] = useState(false);
	const [categories, setCategories] = useState<any[]>([]);
	const [brands, setBrands] = useState<any[]>([]);
	const {
		control,
		handleSubmit,
		reset,
		setValue,
		formState: { errors },
	} = useForm<ProductFormData>({
		defaultValues: {
			status: "ACTIVE",
		},
	});

	// Auto-generate slug from name
	const generateSlug = (name: string) => {
		return name
			.toLowerCase()
			.replace(/[^a-z0-9\s-]/g, "") // Remove special characters
			.replace(/\s+/g, "-") // Replace spaces with hyphens
			.replace(/-+/g, "-") // Replace multiple hyphens with single hyphen
			.trim();
	};

	useEffect(() => {
		// Fetch categories and brands
		const fetchData = async () => {
			try {
				const categoriesData = await categoryService.getAllCategories();
				const brandsData = await categoryService.getAllBrands();
				setCategories(categoriesData || []);
				setBrands(brandsData || []);
			} catch (error) {
				console.error("Error fetching categories and brands:", error);
			}
		};
		fetchData();
	}, []);

	useEffect(() => {
		if (laptop) {
			reset({
				name: laptop.name,
				sku: laptop.sku || "",
				slug: laptop.slug || generateSlug(laptop.name),
				description: laptop.description || "",
				price: Number(laptop.price) || 0,
				stock: laptop.stock || 0,
				categoryName: laptop.category?.name || "",
				brandName: laptop.brand?.name || "",
				status: "ACTIVE",
				images: null,
			});
		}
	}, [laptop, reset]);

	const onFormSubmit = async (data: ProductFormData) => {
		try {
			setLoading(true);

			// Create FormData for multipart/form-data request
			const formData = new FormData();
			formData.append("name", data.name);
			formData.append("sku", data.sku);
			formData.append("slug", data.slug || generateSlug(data.name));
			formData.append("description", data.description);
			formData.append("price", data.price.toString());
			formData.append("stock", data.stock.toString());
			formData.append("categoryName", data.categoryName);
			formData.append("brandName", data.brandName);
			formData.append("status", data.status);

			// Add images to FormData
			if (data.images) {
				for (let i = 0; i < data.images.length; i++) {
					formData.append("images", data.images[i]);
				}
			}

			// Debug FormData
			console.log("FormData contents:");
			for (let pair of formData.entries()) {
				console.log(pair[0] + ": ", pair[1]);
			}

			let result;
			if (laptop) {
				result = await productService.updateProduct(laptop.id, formData);
			} else {
				result = await productService.createProduct(formData);
			}

			if (result.success) {
				toast.success(laptop ? "Cập nhật sản phẩm thành công" : "Thêm sản phẩm thành công");
				onSubmit();
			} else {
				toast.error(result.message || "Có lỗi xảy ra");
			}
		} catch (error: any) {
			const errorMessage = error.message || "Có lỗi xảy ra";
			toast.error(errorMessage);
			console.error("Error saving product:", error);
		} finally {
			setLoading(false);
		}
	};

	return (
		<Box component="form" onSubmit={handleSubmit(onFormSubmit)}>
			<Grid container spacing={3}>
				{/* Basic Information */}
				<Grid item xs={12}>
					<Typography variant="h6" gutterBottom>
						Thông tin cơ bản
					</Typography>
				</Grid>

				<Grid item xs={12} md={6}>
					<Controller
						name="name"
						control={control}
						rules={{ required: "Tên sản phẩm là bắt buộc" }}
						render={({ field }) => (
							<TextField
								{...field}
								label="Tên sản phẩm"
								fullWidth
								error={!!errors.name}
								helperText={errors.name?.message}
								onChange={(e) => {
									field.onChange(e);
									// Auto-generate slug if slug is empty
									setValue("slug", generateSlug(e.target.value));
								}}
							/>
						)}
					/>
				</Grid>

				<Grid item xs={12} md={6}>
					<Controller
						name="sku"
						control={control}
						rules={{ required: "SKU là bắt buộc" }}
						render={({ field }) => (
							<TextField
								{...field}
								label="Mã SKU"
								fullWidth
								error={!!errors.sku}
								helperText={errors.sku?.message}
							/>
						)}
					/>
				</Grid>

				<Grid item xs={12}>
					<Controller
						name="slug"
						control={control}
						rules={{ required: "Slug là bắt buộc" }}
						render={({ field }) => (
							<TextField
								{...field}
								label="Slug URL"
								fullWidth
								error={!!errors.slug}
								helperText={errors.slug?.message}
							/>
						)}
					/>
				</Grid>

				<Grid item xs={12}>
					<Controller
						name="description"
						control={control}
						rules={{ required: "Mô tả là bắt buộc" }}
						render={({ field }) => (
							<TextField
								{...field}
								label="Mô tả sản phẩm"
								fullWidth
								multiline
								rows={4}
								error={!!errors.description}
								helperText={errors.description?.message}
							/>
						)}
					/>
				</Grid>

				<Grid item xs={12} md={4}>
					<Controller
						name="price"
						control={control}
						rules={{
							required: "Giá là bắt buộc",
							min: { value: 0, message: "Giá phải lớn hơn 0" },
						}}
						render={({ field }) => (
							<TextField
								{...field}
								label="Giá (VND)"
								type="number"
								fullWidth
								error={!!errors.price}
								helperText={errors.price?.message}
							/>
						)}
					/>
				</Grid>

				<Grid item xs={12} md={4}>
					<Controller
						name="stock"
						control={control}
						rules={{
							required: "Số lượng tồn kho là bắt buộc",
							min: { value: 0, message: "Số lượng phải lớn hơn hoặc bằng 0" },
						}}
						render={({ field }) => (
							<TextField
								{...field}
								label="Số lượng tồn kho"
								type="number"
								fullWidth
								error={!!errors.stock}
								helperText={errors.stock?.message}
							/>
						)}
					/>
				</Grid>

				<Grid item xs={12} md={4}>
					<Controller
						name="status"
						control={control}
						rules={{ required: "Trạng thái là bắt buộc" }}
						render={({ field }) => (
							<FormControl fullWidth error={!!errors.status}>
								<InputLabel>Trạng thái</InputLabel>
								<Select {...field} label="Trạng thái">
									<MenuItem value="ACTIVE">Hoạt động</MenuItem>
									<MenuItem value="INACTIVE">Không hoạt động</MenuItem>
									<MenuItem value="OUT_OF_STOCK">Hết hàng</MenuItem>
								</Select>
							</FormControl>
						)}
					/>
				</Grid>

				<Grid item xs={12} md={6}>
					<Controller
						name="categoryName"
						control={control}
						render={({ field }) => (
							<TextField
								{...field}
								label="Tên danh mục"
								fullWidth
								error={!!errors.categoryName}
								helperText={
									errors.categoryName?.message || "Sẽ tự tạo danh mục mới nếu chưa có"
								}
							/>
						)}
					/>
				</Grid>

				<Grid item xs={12} md={6}>
					<Controller
						name="brandName"
						control={control}
						render={({ field }) => (
							<TextField
								{...field}
								label="Tên thương hiệu"
								fullWidth
								error={!!errors.brandName}
								helperText={
									errors.brandName?.message || "Sẽ tự tạo thương hiệu mới nếu chưa có"
								}
							/>
						)}
					/>
				</Grid>

				<Grid item xs={12}>
					<Controller
						name="images"
						control={control}
						render={({ field: { onChange, value, ...field } }) => (
							<div>
								<Typography variant="subtitle2" gutterBottom>
									Hình ảnh sản phẩm
								</Typography>
								<input
									{...field}
									type="file"
									multiple
									accept="image/*"
									onChange={(e) => onChange(e.target.files)}
									style={{
										width: "100%",
										padding: "12px",
										border: "2px dashed var(--border)",
										borderRadius: "4px",
										backgroundColor: "var(--background)",
									}}
								/>
							</div>
						)}
					/>
				</Grid>

				{/* Form Actions */}
				<Grid item xs={12}>
					<Box sx={{ display: "flex", gap: 2, justifyContent: "flex-end" }}>
						<Button type="button" variant="outlined" onClick={onCancel} disabled={loading}>
							Hủy
						</Button>
						<Button
							type="submit"
							variant="contained"
							disabled={loading}
							startIcon={loading && <CircularProgress size={20} />}
						>
							{loading ? "Đang lưu..." : laptop ? "Cập nhật" : "Thêm mới"}
						</Button>
					</Box>
				</Grid>
			</Grid>
		</Box>
	);
};

export default ProductForm;
