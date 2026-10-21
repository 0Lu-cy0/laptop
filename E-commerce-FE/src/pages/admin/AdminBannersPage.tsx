import React from "react";
import { Box, Typography } from "@mui/material";
import { Image as ImageIcon } from "@mui/icons-material";
import BannerTable from "../../components/admin/BannerTable";
import AdminLayout from "../../components/admin/AdminLayout";

const AdminBannersPage: React.FC = () => {
	return (
		<AdminLayout>
			<Box sx={{ p: 3 }}>
				<Typography
					variant="h4"
					component="h1"
					sx={{
						mb: 3,
						display: "flex",
						alignItems: "center",
						gap: 1,
						fontWeight: 600,
						color: "primary.main",
					}}
				>
					<ImageIcon /> Quản lý Banner
				</Typography>
				<BannerTable />
			</Box>
		</AdminLayout>
	);
};

export default AdminBannersPage;
