import React from "react";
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
import { FilterList, Search, Sort, InfoOutlined } from "@mui/icons-material";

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

			{/* Search */}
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

			{/* Sort Options */}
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

			{/* Categories - Temporarily simplified */}
			<Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.75 }}>
				<InfoOutlined
					fontSize="small"
					aria-hidden="true"
					sx={{ color: "text.secondary", mt: 0.25, flexShrink: 0 }}
				/>
				<Typography variant="body2" color="text.secondary">
					Lọc theo danh mục và thương hiệu sẽ được bổ sung sau
				</Typography>
			</Box>
		</Paper>
	);
};

export default LaptopFilters;
