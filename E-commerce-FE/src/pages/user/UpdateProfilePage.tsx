import React, { useState } from "react";
import {
	Container,
	Typography,
	Paper,
	TextField,
	Button,
	Grid,
	Box,
	Avatar,
	FormControl,
	InputLabel,
	Select,
	MenuItem,
	IconButton,
} from "@mui/material";
import { PhotoCamera } from "@mui/icons-material";
import { useAuth } from "../../contexts/AuthContext";
import { userService } from "../../services/userService";
import Layout from "../../components/layout/Layout";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";

interface ProfileFormData {
	fullName: string;
	phoneNumber: string;
	dateOfBirth: string;
	gender: string;
	avatar?: FileList;
}

const ProfilePage: React.FC = () => {
	const { user, refreshUser } = useAuth();
	const [loading, setLoading] = useState(false);
	const [previewImage, setPreviewImage] = useState<string | null>(null);

	const {
		register,
		handleSubmit,
		formState: { errors },
		watch,
	} = useForm<ProfileFormData>({
		defaultValues: {
			fullName: user?.fullName || "",
			phoneNumber: user?.phoneNumber || "",
			dateOfBirth: user?.dateOfBirth || "",
			gender: user?.gender || "",
		},
	});

	const avatarFiles = watch("avatar");

	React.useEffect(() => {
		if (avatarFiles && avatarFiles.length > 0) {
			const file = avatarFiles[0];
			const reader = new FileReader();
			reader.onloadend = () => {
				setPreviewImage(reader.result as string);
			};
			reader.readAsDataURL(file);
		}
	}, [avatarFiles]);

	const onSubmit = async (data: ProfileFormData) => {
		try {
			setLoading(true);

			const formData = new FormData();
			formData.append("fullName", data.fullName);
			formData.append("phoneNumber", data.phoneNumber);
			if (data.dateOfBirth) {
				formData.append("dateOfBirth", data.dateOfBirth);
			}
			if (data.gender) {
				formData.append("gender", data.gender);
			}
			if (data.avatar && data.avatar.length > 0) {
				formData.append("avatar", data.avatar[0]);
			}

			await userService.updateProfile(formData);
			await refreshUser();
			toast.success("Cập nhật thông tin thành công!");
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Có lỗi xảy ra");
		} finally {
			setLoading(false);
		}
	};

	if (!user) {
		return (
			<Layout>
				<Container maxWidth="md" sx={{ py: 4 }}>
					<Typography>Bạn cần đăng nhập để xem trang này</Typography>
				</Container>
			</Layout>
		);
	}

	return (
		<Layout>
			<Container maxWidth="md" sx={{ py: 4 }}>
				<Typography variant="h4" component="h1" gutterBottom>
					Thông tin cá nhân
				</Typography>

				<Paper sx={{ p: 4, borderRadius: 2 }}>
					<Box component="form" onSubmit={handleSubmit(onSubmit)}>
						{/* Avatar Section */}
						<Box sx={{ display: "flex", alignItems: "center", mb: 4 }}>
							<Box sx={{ position: "relative", mr: 3 }}>
								<Avatar
									sx={{ width: 80, height: 80 }}
									src={previewImage || user.avatar || undefined}
								>
									{!previewImage && !user.avatar && user.fullName?.charAt(0)?.toUpperCase()}
								</Avatar>
								<IconButton
									color="primary"
									aria-label="upload picture"
									component="label"
									sx={{
										position: "absolute",
										bottom: -5,
										right: -5,
										width: 44,
										height: 44,
										backgroundColor: "background.paper",
									}}
								>
									<input hidden accept="image/*" type="file" {...register("avatar")} />
									<PhotoCamera />
								</IconButton>
							</Box>
							<Box>
								<Typography variant="h5">{user.fullName}</Typography>
								<Typography variant="body1" color="text.secondary">
									{user.email}
								</Typography>
								<Typography variant="body2" color="text.secondary">
									Vai trò:{" "}
									{user.role === "admin"
										? "Quản trị viên"
										: user.role === "user"
										? "Khách hàng"
										: "Chưa xác định"}
								</Typography>
							</Box>
						</Box>

						{/* Form Fields */}
						<Grid container spacing={3}>
							<Grid item xs={12} sm={6}>
								<TextField
									{...register("fullName", {
										required: "Họ và tên là bắt buộc",
									})}
									fullWidth
									label="Họ và tên"
									error={!!errors.fullName}
									helperText={errors.fullName?.message}
								/>
							</Grid>
							<Grid item xs={12} sm={6}>
								<TextField
									{...register("phoneNumber", {
										required: "Số điện thoại là bắt buộc",
										pattern: {
											value: /^[0-9]+$/,
											message: "Số điện thoại không hợp lệ",
										},
									})}
									fullWidth
									label="Số điện thoại"
									error={!!errors.phoneNumber}
									helperText={errors.phoneNumber?.message}
								/>
							</Grid>
							<Grid item xs={12} sm={6}>
								<TextField
									fullWidth
									label="Email"
									value={user.email}
									disabled
									helperText="Email không thể thay đổi"
								/>
							</Grid>
							<Grid item xs={12} sm={6}>
								<TextField
									{...register("dateOfBirth")}
									fullWidth
									label="Ngày sinh"
									type="date"
									InputLabelProps={{
										shrink: true,
									}}
								/>
							</Grid>
							<Grid item xs={12} sm={6}>
								<FormControl fullWidth>
									<InputLabel>Giới tính</InputLabel>
									<Select
										{...register("gender")}
										label="Giới tính"
										defaultValue={user.gender || ""}
									>
										<MenuItem value="">
											<em>Chọn giới tính</em>
										</MenuItem>
										<MenuItem value="MALE">Nam</MenuItem>
										<MenuItem value="FEMALE">Nữ</MenuItem>
										<MenuItem value="OTHER">Khác</MenuItem>
									</Select>
								</FormControl>
							</Grid>
						</Grid>

						<Box sx={{ mt: 4, display: "flex", justifyContent: "flex-end" }}>
							<Button
								type="submit"
								variant="contained"
								size="large"
								disabled={loading}
								sx={{ minHeight: 48 }}
							>
								{loading ? "Đang cập nhật..." : "Cập nhật thông tin"}
							</Button>
						</Box>
					</Box>
				</Paper>
			</Container>
		</Layout>
	);
};

export default ProfilePage;
