import React, { useEffect, useState } from "react";
import {
	Paper,
	Typography,
	TextField,
	MenuItem,
	FormControl,
	InputLabel,
	InputAdornment,
	Select,
	Box,
	Divider,
} from "@mui/material";
import { FilterList, Search, Sort, FilterAlt } from "@mui/icons-material";
import { categoryService } from "../../services/categoryService";
import { Category, Brand } from "../../types";

interface LaptopFiltersProps {
	filters: {
		search: string;
		categoryId: string;
		brandId: string;
		sortBy: string;
		sortOrder: string;
	};
	onFiltersChange: (filters: any) => void;
}

const LaptopFilters: React.FC<LaptopFiltersProps> = ({ filters, onFiltersChange }) => {
	const [categories, setCategories] = useState<Category[]>([]);
	const [brands, setBrands] = useState<Brand[]>([]);
	const [facetsLoading, setFacetsLoading] = useState(true);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				const [cats, brs] = await Promise.all([
					categoryService.getAllCategories(),
					categoryService.getAllBrands(),
				]);
				if (!cancelled) {
					setCategories(Array.isArray(cats) ? cats : []);
					// /brands trả { brands, pagination } thay vì mảng thuần.
					setBrands(Array.isArray(brs) ? brs : ((brs as any)?.brands ?? []));
				}
			} catch {
				// Không tải được danh mục/thương hiệu thì vẫn giữ lựa chọn
				// "Tất cả" — các bộ lọc còn lại hoạt động bình thường.
			} finally {
				if (!cancelled) {
					setFacetsLoading(false);
				}
			}
		})();
		return () => {
			cancelled = true;
		};
	}, []);

	const handleFacetChange = (field: "categoryId" | "brandId", value: string) => {
		onFiltersChange({
			...filters,
			[field]: value,
		});
	};

	const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		onFiltersChange({
			...filters,
			search: event.target.value,
		});
	};

	const handleSortChange = (field: string, value: string) => {
		onFiltersChange({
			...filters,
			[field]: value,
		});
	};

	return (
		<Paper sx={{ p: 3, mb: 3, borderRadius: "var(--radius-lg)" }}>
			<Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
				<FilterList color="primary" aria-hidden="true" />
				<Typography variant="h6" component="h2">
					Bộ lọc tìm kiếm
				</Typography>
			</Box>

			<TextField
				fullWidth
				label="Tìm kiếm laptop"
				value={filters.search}
				onChange={handleSearchChange}
				variant="outlined"
				sx={{ mb: 3 }}
				placeholder="Nhập tên laptop, thương hiệu..."
				InputProps={{
					startAdornment: (
						<InputAdornment position="start">
							<Search sx={{ color: "text.secondary" }} />
						</InputAdornment>
					),
				}}
			/>

			<Divider sx={{ my: 2 }} />

			<Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
				<Sort color="primary" fontSize="small" aria-hidden="true" />
				<Typography variant="subtitle1" component="h3">
					Sắp xếp theo
				</Typography>
			</Box>
			<Box sx={{ display: "flex", gap: 2, mb: 2, flexWrap: "wrap" }}>
				<FormControl size="small" sx={{ minWidth: 120, flex: 1 }}>
					<InputLabel>Tiêu chí</InputLabel>
					<Select
						value={filters.sortBy}
						onChange={(e) => handleSortChange("sortBy", e.target.value)}
						label="Tiêu chí"
					>
						<MenuItem value="createdAt">Mới nhất</MenuItem>
						<MenuItem value="price">Giá</MenuItem>
						<MenuItem value="name">Tên</MenuItem>
						<MenuItem value="rating">Đánh giá</MenuItem>
					</Select>
				</FormControl>

				<FormControl size="small" sx={{ minWidth: 100, flex: 1 }}>
					<InputLabel>Thứ tự</InputLabel>
					<Select
						value={filters.sortOrder}
						onChange={(e) => handleSortChange("sortOrder", e.target.value)}
						label="Thứ tự"
					>
						<MenuItem value="ASC">Tăng dần</MenuItem>
						<MenuItem value="DESC">Giảm dần</MenuItem>
					</Select>
				</FormControl>
			</Box>

			<Divider sx={{ my: 2 }} />

			<Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
				<FilterAlt color="primary" fontSize="small" aria-hidden="true" />
				<Typography variant="subtitle1" component="h3">
					Danh mục & thương hiệu
				</Typography>
			</Box>
			<Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
				<FormControl size="small" fullWidth>
					<InputLabel>Danh mục</InputLabel>
					<Select
						value={filters.categoryId}
						onChange={(e) => handleFacetChange("categoryId", e.target.value)}
						label="Danh mục"
						disabled={facetsLoading}
					>
						<MenuItem value="">Tất cả danh mục</MenuItem>
						{categories.map((category) => (
							<MenuItem key={category.id} value={category.id}>
								{category.name}
							</MenuItem>
						))}
					</Select>
				</FormControl>

				<FormControl size="small" fullWidth>
					<InputLabel>Thương hiệu</InputLabel>
					<Select
						value={filters.brandId}
						onChange={(e) => handleFacetChange("brandId", e.target.value)}
						label="Thương hiệu"
						disabled={facetsLoading}
					>
						<MenuItem value="">Tất cả thương hiệu</MenuItem>
						{brands.map((brand) => (
							<MenuItem key={brand.id} value={brand.id}>
								{brand.name}
							</MenuItem>
						))}
					</Select>
				</FormControl>
			</Box>
		</Paper>
	);
};

export default LaptopFilters;
