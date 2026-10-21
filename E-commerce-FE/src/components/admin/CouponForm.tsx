import React, { useState, useEffect } from "react";
import {
	Box,
	Button,
	FormControl,
	FormControlLabel,
	Grid,
	InputLabel,
	MenuItem,
	Select,
	Switch,
	TextField,
	Typography,
	Chip,
	Stack,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { Dayjs } from "dayjs";

interface CouponFormProps {
	coupon?: any;
	onSave: (data: any) => void;
	onCancel: () => void;
}

const CouponForm: React.FC<CouponFormProps> = ({ coupon, onSave, onCancel }) => {
	const [formData, setFormData] = useState({
		code: "",
		name: "",
		description: "",
		type: "FIXED_AMOUNT",
		value: 0,
		minOrderAmount: 0,
		maxDiscountAmount: 0,
		usageLimit: 0,
		startDate: dayjs() as Dayjs,
		endDate: dayjs().add(30, "day") as Dayjs,
		status: "ACTIVE",
		isFirstOrderOnly: false,
	});

	useEffect(() => {
		if (coupon) {
			setFormData({
				code: coupon.code || "",
				name: coupon.name || "",
				description: coupon.description || "",
				type: coupon.type || "FIXED_AMOUNT",
				value: coupon.value || 0,
				minOrderAmount: coupon.minOrderAmount || 0,
				maxDiscountAmount: coupon.maxDiscountAmount || 0,
				usageLimit: coupon.usageLimit || 0,
				startDate: coupon.startDate ? dayjs(coupon.startDate) : dayjs(),
				endDate: coupon.endDate ? dayjs(coupon.endDate) : dayjs().add(30, "day"),
				status: coupon.status || "ACTIVE",
				isFirstOrderOnly: coupon.isFirstOrderOnly || false,
			});
		}
	}, [coupon]);

	const handleChange = (field: string, value: any) => {
		setFormData((prev) => ({ ...prev, [field]: value }));
	};

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();

		const submitData = {
			...formData,
			startDate: formData.startDate.toISOString(),
			endDate: formData.endDate.toISOString(),
			minOrderAmount: formData.minOrderAmount || undefined,
			maxDiscountAmount: formData.maxDiscountAmount || undefined,
			usageLimit: formData.usageLimit || undefined,
		};

		onSave(submitData);
	};

	return (
		<LocalizationProvider dateAdapter={AdapterDayjs}>
			<Box component="form" onSubmit={handleSubmit} sx={{ mt: 2 }}>
				<Grid container spacing={3}>
					{/* Mã coupon */}
					<Grid item xs={12} sm={6}>
						<TextField
							fullWidth
							required
							label="Mã Coupon"
							value={formData.code}
							onChange={(e) => handleChange("code", e.target.value.toUpperCase())}
							placeholder="VD: SUMMER2024"
							disabled={!!coupon}
						/>
					</Grid>

					{/* Tên coupon */}
					<Grid item xs={12} sm={6}>
						<TextField
							fullWidth
							required
							label="Tên Coupon"
							value={formData.name}
							onChange={(e) => handleChange("name", e.target.value)}
							placeholder="VD: Giảm giá mùa hè"
						/>
					</Grid>

					{/* Mô tả */}
					<Grid item xs={12}>
						<TextField
							fullWidth
							multiline
							rows={2}
							label="Mô tả"
							value={formData.description}
							onChange={(e) => handleChange("description", e.target.value)}
							placeholder="Mô tả chi tiết về coupon"
						/>
					</Grid>

					{/* Loại coupon */}
					<Grid item xs={12} sm={6}>
						<FormControl fullWidth required>
							<InputLabel>Loại giảm giá</InputLabel>
							<Select
								value={formData.type}
								label="Loại giảm giá"
								onChange={(e) => handleChange("type", e.target.value)}
							>
								<MenuItem value="FIXED_AMOUNT">Giảm cố định (VND)</MenuItem>
								<MenuItem value="PERCENTAGE">Giảm theo % (%)</MenuItem>
							</Select>
						</FormControl>
					</Grid>

					{/* Giá trị */}
					<Grid item xs={12} sm={6}>
						<TextField
							fullWidth
							required
							type="number"
							label={formData.type === "PERCENTAGE" ? "Giá trị (%)" : "Giá trị (VND)"}
							value={formData.value}
							onChange={(e) => handleChange("value", parseFloat(e.target.value))}
							inputProps={{
								min: 0,
								max: formData.type === "PERCENTAGE" ? 100 : undefined,
							}}
						/>
					</Grid>

					{/* Đơn hàng tối thiểu */}
					<Grid item xs={12} sm={6}>
						<TextField
							fullWidth
							type="number"
							label="Đơn hàng tối thiểu (VND)"
							value={formData.minOrderAmount}
							onChange={(e) => handleChange("minOrderAmount", parseFloat(e.target.value))}
							inputProps={{ min: 0 }}
							helperText="Để trống nếu không giới hạn"
						/>
					</Grid>

					{/* Giảm tối đa (chỉ với %) */}
					{formData.type === "PERCENTAGE" && (
						<Grid item xs={12} sm={6}>
							<TextField
								fullWidth
								type="number"
								label="Giảm tối đa (VND)"
								value={formData.maxDiscountAmount}
								onChange={(e) => handleChange("maxDiscountAmount", parseFloat(e.target.value))}
								inputProps={{ min: 0 }}
								helperText="Để trống nếu không giới hạn"
							/>
						</Grid>
					)}

					{/* Giới hạn sử dụng */}
					<Grid item xs={12} sm={6}>
						<TextField
							fullWidth
							type="number"
							label="Giới hạn số lần sử dụng"
							value={formData.usageLimit}
							onChange={(e) => handleChange("usageLimit", parseInt(e.target.value))}
							inputProps={{ min: 0 }}
							helperText="Để trống hoặc 0 nếu không giới hạn"
						/>
					</Grid>

					{/* Ngày bắt đầu */}
					<Grid item xs={12} sm={6}>
						<DatePicker
							label="Ngày bắt đầu"
							value={formData.startDate}
							onChange={(value) => handleChange("startDate", value)}
							slotProps={{ textField: { fullWidth: true, required: true } }}
						/>
					</Grid>

					{/* Ngày kết thúc */}
					<Grid item xs={12} sm={6}>
						<DatePicker
							label="Ngày kết thúc"
							value={formData.endDate}
							onChange={(value) => handleChange("endDate", value)}
							slotProps={{ textField: { fullWidth: true, required: true } }}
							minDate={formData.startDate}
						/>
					</Grid>

					{/* Trạng thái */}
					<Grid item xs={12} sm={6}>
						<FormControl fullWidth>
							<InputLabel>Trạng thái</InputLabel>
							<Select
								value={formData.status}
								label="Trạng thái"
								onChange={(e) => handleChange("status", e.target.value)}
							>
								<MenuItem value="ACTIVE">Kích hoạt</MenuItem>
								<MenuItem value="INACTIVE">Tạm ngưng</MenuItem>
							</Select>
						</FormControl>
					</Grid>

					{/* Chỉ dành cho đơn đầu */}
					<Grid item xs={12} sm={6}>
						<FormControlLabel
							control={
								<Switch
									checked={formData.isFirstOrderOnly}
									onChange={(e) => handleChange("isFirstOrderOnly", e.target.checked)}
								/>
							}
							label="Chỉ dành cho đơn hàng đầu tiên"
						/>
					</Grid>

					{/* Preview */}
					<Grid item xs={12}>
						<Box
							sx={{ p: 2, bgcolor: "background.paper", borderRadius: 1, border: 1, borderColor: "divider" }}
						>
							<Typography variant="subtitle2" gutterBottom>
								Preview Coupon:
							</Typography>
							<Stack direction="row" spacing={1} alignItems="center">
								<Chip label={formData.code} color="primary" />
								<Typography variant="body2">
									{formData.name} -{" "}
									{formData.type === "PERCENTAGE"
										? `Giảm ${formData.value}%`
										: `Giảm ${formData.value.toLocaleString()} VND`}
								</Typography>
							</Stack>
							{formData.minOrderAmount > 0 && (
								<Typography variant="caption" display="block" sx={{ mt: 1 }}>
									Áp dụng cho đơn từ {formData.minOrderAmount.toLocaleString()} VND
								</Typography>
							)}
						</Box>
					</Grid>

					{/* Buttons */}
					<Grid item xs={12}>
						<Box sx={{ display: "flex", gap: 2, justifyContent: "flex-end" }}>
							<Button onClick={onCancel} variant="outlined">
								Hủy
							</Button>
							<Button type="submit" variant="contained">
								{coupon ? "Cập nhật" : "Tạo mới"}
							</Button>
						</Box>
					</Grid>
				</Grid>
			</Box>
		</LocalizationProvider>
	);
};

export default CouponForm;
