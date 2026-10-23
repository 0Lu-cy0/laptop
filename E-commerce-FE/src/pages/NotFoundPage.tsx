import React from "react";
import { Container, Typography, Box, Button, Paper } from "@mui/material";
import {
	Home as HomeIcon,
	ArrowBack as ArrowBackIcon,
	SearchOff as SearchOffIcon,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import Layout from "../components/layout/Layout";
import { tokens } from "../theme/tokens";

const NotFoundPage: React.FC = () => {
	const navigate = useNavigate();

	return (
		<Layout>
			<Container maxWidth="md" sx={{ py: 8 }}>
				<Paper
					elevation={0}
					sx={{
						p: 6,
						textAlign: "center",
						borderRadius: 3,
						bgcolor: tokens.colors.background.default,
					}}
				>
					<SearchOffIcon sx={{ fontSize: 64, color: tokens.colors.primary.main, mb: 2 }} />
					<Typography
						variant="h1"
						sx={{ fontWeight: 800, color: tokens.colors.primary.main, lineHeight: 1, mb: 1 }}
					>
						404
					</Typography>
					<Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
						Không tìm thấy trang
					</Typography>
					<Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
						Trang bạn đang tìm không tồn tại hoặc đã bị di chuyển. Vui lòng kiểm tra lại
						đường dẫn hoặc quay về trang chủ.
					</Typography>
					<Box sx={{ display: "flex", gap: 2, justifyContent: "center", flexWrap: "wrap" }}>
						<Button
							variant="contained"
							size="large"
							startIcon={<HomeIcon />}
							onClick={() => navigate("/")}
						>
							Về trang chủ
						</Button>
						<Button
							variant="outlined"
							size="large"
							startIcon={<ArrowBackIcon />}
							onClick={() => navigate(-1)}
						>
							Quay lại
						</Button>
					</Box>
				</Paper>
			</Container>
		</Layout>
	);
};

export default NotFoundPage;
