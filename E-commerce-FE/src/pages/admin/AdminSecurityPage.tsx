import React, { useState, useEffect, useCallback } from "react";
import {
	Box,
	Typography,
	Card,
	CardContent,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	Paper,
	IconButton,
	Chip,
	CircularProgress,
	Alert,
	Button,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogContentText,
	DialogActions,
	Tooltip,
	Grid,
	Divider,
} from "@mui/material";
import {
	Security as SecurityIcon,
	Refresh as RefreshIcon,
	FlagOutlined as UnflagIcon,
	Block as BanIcon,
	ShieldOutlined as ShieldIcon,
	InfoOutlined as InfoIcon,
	Timeline as TimelineIcon,
} from "@mui/icons-material";
import AdminLayout from "../../components/admin/AdminLayout";
import { EmptyState } from "../../components/ui/EmptyState";
import api from "../../services/api";
import {
	parseFlaggedPayload,
	parseDecisionsPayload,
	FlaggedSession,
	DecisionRow,
} from "./securityPayload";
import { tokens } from "../../theme/tokens";
import toast from "react-hot-toast";


const levelChipColor = (level?: string): "success" | "warning" | "error" | "default" => {
	switch ((level || "").toUpperCase()) {
		case "SAFE":
			return "success";
		case "WARN":
			return "warning";
		case "BLOCK":
			return "error";
		default:
			return "default";
	}
};

const formatScore = (v: number | null | undefined): string =>
	typeof v === "number" && Number.isFinite(v) ? v.toFixed(4) : "—";

interface CascadeThresholds {
	mode: string;
	t2_low: number | null;
	t2_high: number | null;
	t2_high_first: number | null;
	streak_m: number | null;
}

const formatThreshold = (v: number | null | undefined): string =>
	typeof v === "number" && Number.isFinite(v) ? v.toFixed(2) : "—";

const formatTime = (ts?: string): string => {
	if (!ts) return "—";
	const d = new Date(ts);
	return Number.isNaN(d.getTime()) ? ts : d.toLocaleString("vi-VN");
};

const truncateId = (id: string, n = 12): string =>
	id && id.length > n ? `${id.slice(0, n)}…` : id || "—";

const AdminSecurityPage: React.FC = () => {
	const [flagged, setFlagged] = useState<FlaggedSession[]>([]);
	const [thresholds, setThresholds] = useState<CascadeThresholds | null>(null);
	const [latestDecision, setLatestDecision] = useState<DecisionRow | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [sidecarDown, setSidecarDown] = useState(false);
	const [fallbackFromLog, setFallbackFromLog] = useState(false);
	const [refreshing, setRefreshing] = useState(false);
	const [banDialogOpen, setBanDialogOpen] = useState(false);
	const [targetUser, setTargetUser] = useState<FlaggedSession | null>(null);
	const [acting, setActing] = useState(false);

	const fetchData = useCallback(async (silent = false) => {
		try {
			if (!silent) setLoading(true);
			else setRefreshing(true);
			setError(null);

			const [flaggedRes, decisionsRes, healthRes] = await Promise.all([
				api.get("/admin/security/flagged"),
				api.get("/admin/security/decisions", { params: { limit: 1 } }),
				api.get("/admin/security/health"),
			]);

			const flaggedPayload = flaggedRes.data?.data ?? flaggedRes.data;
			const { sessions, fallback } = parseFlaggedPayload(flaggedPayload);
			setFlagged(sessions);
			setFallbackFromLog(fallback);
			const rawThresholds = (flaggedPayload as Record<string, unknown>)?.thresholds;
			setThresholds(
				rawThresholds && typeof rawThresholds === "object"
					? (rawThresholds as CascadeThresholds)
					: null,
			);

			const decisionsPayload = decisionsRes.data?.data ?? decisionsRes.data;
			const decisions = parseDecisionsPayload(decisionsPayload);
			setLatestDecision(decisions.length > 0 ? decisions[0] : null);

			const healthPayload = healthRes.data?.data ?? healthRes.data;
			setSidecarDown(healthPayload?.sidecar?.ok !== true);
		} catch (err: any) {
			console.error("Error fetching security data:", err);
			setError(
				err.response?.data?.message || err.message || "Không thể tải dữ liệu giám sát an ninh",
			);
			setSidecarDown(true);
		} finally {
			setLoading(false);
			setRefreshing(false);
		}
	}, []);

	useEffect(() => {
		fetchData();
		const timer = setInterval(() => fetchData(true), 20000);
		return () => clearInterval(timer);
	}, [fetchData]);

	const handleUnflag = async (session: FlaggedSession) => {
		try {
			setActing(true);
			await api.post("/admin/security/unflag", { user_id: session.user_id });
			setFlagged((prev) => prev.filter((s) => s.user_id !== session.user_id));
			toast.success(`Đã gỡ cờ phiên của người dùng ${session.user_id}`);
		} catch (err: any) {
			console.error("Error unflagging session:", err);
			toast.error(err.response?.data?.message || "Gỡ cờ thất bại, vui lòng thử lại");
		} finally {
			setActing(false);
		}
	};

	const openBanDialog = (session: FlaggedSession) => {
		setTargetUser(session);
		setBanDialogOpen(true);
	};

	const handleBanConfirm = async () => {
		if (!targetUser) return;
		try {
			setActing(true);
			await api.post("/admin/security/ban", { user_id: targetUser.user_id });
			setFlagged((prev) => prev.filter((s) => s.user_id !== targetUser.user_id));
			toast.success(`Đã ban thủ công người dùng ${targetUser.user_id}. Hệ thống không tự ban — thao tác này do admin thực hiện.`);
			setBanDialogOpen(false);
			setTargetUser(null);
		} catch (err: any) {
			console.error("Error banning user:", err);
			toast.error(err.response?.data?.message || "Ban thất bại, vui lòng thử lại");
		} finally {
			setActing(false);
		}
	};

	const latestLevel = (latestDecision?.level || latestDecision?.decision || "").toUpperCase();

	const thresholdsText = thresholds
		? `Tham chiếu ngưỡng (mode ${thresholds.mode}): s2 ≥ ${formatThreshold(thresholds.t2_high)} → BLOCK · ${formatThreshold(thresholds.t2_low)} ≤ s2 < ${formatThreshold(thresholds.t2_high)} → WARN · ${thresholds.streak_m ?? "—"} cửa sổ WARN liên tiếp → BLOCK` +
			(thresholds.t2_high_first !== null && thresholds.t2_high_first !== undefined
				? ` · cửa sổ đầu: BLOCK khi s2 ≥ ${formatThreshold(thresholds.t2_high_first)}`
				: "")
		: null;

	return (
		<AdminLayout>
			<Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280, mx: "auto" }}>
				<Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2, flexWrap: "wrap", gap: 1 }}>
					<Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
						<SecurityIcon sx={{ fontSize: 32, color: tokens.colors.primary.main }} aria-hidden />
						<Box>
							<Typography variant="h5" component="h1" sx={{ fontWeight: tokens.typography.fontWeight.bold, color: tokens.colors.text.primary }}>
								Giám sát an ninh — Cascade
							</Typography>
							<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
								Quyết định SAFE / WARN / BLOCK đến từ mô hình cascade duy nhất (Isolation Forest + LSTM-AE).
							</Typography>
						</Box>
					</Box>
					<Button
						variant="outlined"
						startIcon={refreshing ? <CircularProgress size={18} /> : <RefreshIcon />}
						onClick={() => fetchData(true)}
						disabled={refreshing || loading}
						aria-label="Làm mới dữ liệu giám sát"
					>
						Làm mới
					</Button>
				</Box>

				{loading ? null : error ? (
					<Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => fetchData()}>Thử lại</Button>}>
						<Typography sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>
							Không lấy được trạng thái cascade (sidecar hoặc API giám sát không phản hồi).
						</Typography>
						<Typography variant="body2">{error}</Typography>
					</Alert>
				) : sidecarDown ? (
					<Alert severity="warning" sx={{ mb: 2 }}>
						<Typography sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>
							Sidecar cascade chưa chạy
						</Typography>
						<Typography variant="body2">
							BE đang ở chế độ log-only (chỉ ghi log, chưa chấm điểm thật) nên các quyết định hiển thị có thể là ERROR. Hãy khởi động sidecar cascade (cổng 8123) để trang giám sát nhận quyết định SAFE / WARN / BLOCK thật.
						</Typography>
					</Alert>
				) : fallbackFromLog ? (
					<Alert severity="warning" sx={{ mb: 2 }}>
						<Typography sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>
							Đang đọc từ log dự phòng
						</Typography>
						<Typography variant="body2">
							Redis trống/không khả dụng nên danh sách phiên đọc từ file log quyết định — có thể trễ hơn thời gian thực.
						</Typography>
					</Alert>
				) : (
					<Alert severity="success" icon={<ShieldIcon />} sx={{ mb: 2 }}>
						<Typography sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>
							Sidecar cascade hoạt động bình thường
						</Typography>
						<Typography variant="body2">
							Quyết định chấm điểm đang được ghi nhận. Bảng dưới liệt kê các phiên bị gắn cờ <code>stepup_required</code>.
						</Typography>
					</Alert>
				)}

				<Grid container spacing={2} sx={{ mb: 2 }}>
					<Grid item xs={12} md={4}>
						<Card sx={{ height: "100%" }}>
							<CardContent>
								<Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
									<TimelineIcon sx={{ color: tokens.colors.info.main }} aria-hidden />
									<Typography variant="subtitle1" sx={{ fontWeight: tokens.typography.fontWeight.semiBold, color: tokens.colors.text.primary }}>
										Quyết định mới nhất
									</Typography>
								</Box>
								{loading ? (
									<Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
										<CircularProgress size={28} />
									</Box>
								) : latestDecision ? (
									<Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
										<Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
											<Chip label={latestLevel || "—"} color={levelChipColor(latestLevel)} size="small" />
											{latestDecision.mode && (
												<Typography variant="caption" sx={{ color: tokens.colors.text.secondary }}>
													mode: {latestDecision.mode}
												</Typography>
											)}
										</Box>
										<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
											s1: <strong>{formatScore(latestDecision.s1)}</strong>
											{" · "}s2: <strong>{formatScore(latestDecision.s2)}</strong>
										</Typography>
										<Typography variant="body2" sx={{ color: tokens.colors.text.secondary, wordBreak: "break-all" }}>
											endpoint: {latestDecision.endpoint || "—"}
										</Typography>
										<Typography variant="caption" sx={{ color: tokens.colors.text.tertiary }}>
											{formatTime(latestDecision.ts)}
											{latestDecision.model_version ? ` · ${latestDecision.model_version}` : ""}
										</Typography>
									</Box>
								) : (
									<Box sx={{ display: "flex", alignItems: "center", gap: 1, color: tokens.colors.text.tertiary }}>
										<InfoIcon fontSize="small" />
										<Typography variant="body2">Chưa có quyết định nào được ghi.</Typography>
									</Box>
								)}
							</CardContent>
						</Card>
					</Grid>

					<Grid item xs={12} md={8}>
						<Card sx={{ height: "100%" }}>
							<CardContent>
								<Typography variant="subtitle1" sx={{ fontWeight: tokens.typography.fontWeight.semiBold, color: tokens.colors.text.primary, mb: 1.5 }}>
									Tổng quan phiên bị gắn cờ
								</Typography>
								{loading ? (
									<Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
										<CircularProgress size={28} />
									</Box>
								) : (
									<Box sx={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
										<Box>
											<Typography variant="h4" sx={{ fontWeight: tokens.typography.fontWeight.bold, color: tokens.colors.text.primary }}>
												{flagged.length}
											</Typography>
											<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>phiên bị gắn cờ</Typography>
										</Box>
										<Divider orientation="vertical" flexItem />
										<Box>
											<Typography variant="h4" sx={{ fontWeight: tokens.typography.fontWeight.bold, color: tokens.colors.error.main }}>
												{flagged.filter((s) => s.level === "BLOCK").length}
											</Typography>
											<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>mức BLOCK</Typography>
										</Box>
										<Divider orientation="vertical" flexItem />
										<Box>
											<Typography variant="h4" sx={{ fontWeight: tokens.typography.fontWeight.bold, color: tokens.colors.warning.main }}>
												{flagged.filter((s) => s.level === "WARN").length}
											</Typography>
											<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>mức WARN</Typography>
										</Box>
									</Box>
								)}
								<Typography variant="caption" sx={{ color: tokens.colors.text.tertiary, display: "block", mt: 1.5 }}>
									Cờ <code>stepup_required</code> gắn theo người dùng (TTL 24 giờ), chỉ bị xoá khi xác thực lại thành công, admin gỡ cờ hoặc admin ban.
								</Typography>
							</CardContent>
						</Card>
					</Grid>
				</Grid>

				<Card>
					<CardContent>
						<Typography variant="subtitle1" sx={{ fontWeight: tokens.typography.fontWeight.semiBold, color: tokens.colors.text.primary, mb: 1.5 }}>
							Phiên bị gắn cờ step-up
						</Typography>
						{thresholdsText && (
							<Typography variant="body2" sx={{ color: tokens.colors.text.secondary, mb: 1.5 }}>
								{thresholdsText}
							</Typography>
						)}
						{loading ? (
							<Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
								<CircularProgress />
							</Box>
						) : error ? (
							<Alert severity="error">
								Không tải được dữ liệu phiên bị gắn cờ: {error}
							</Alert>
						) : flagged.length === 0 ? (
							<EmptyState
								title="Không có phiên nào bị gắn cờ"
								description="Mọi phiên khách hàng đang hoạt động bình thường, hoặc chưa có quyết định BLOCK nào từ cascade."
							/>
						) : (
							<TableContainer component={Paper} elevation={0} sx={{ overflowX: "auto", border: `1px solid ${tokens.colors.divider}` }}>
								<Table aria-label="Bảng phiên bị gắn cờ">
									<TableHead>
										<TableRow sx={{ backgroundColor: tokens.colors.surface.variant }}>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Phiên</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Người dùng</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>s1 (Tier-1)</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>s2 (Tier-2)</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Mức</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Endpoint</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Thời gian</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }} align="right">Thao tác</TableCell>
										</TableRow>
									</TableHead>
									<TableBody>
										{flagged.map((s) => (
											<TableRow key={s.session_id} hover>
												<TableCell>
													<Tooltip title={s.session_id}>
														<Typography variant="body2" sx={{ fontFamily: tokens.typography.fontFamilyMono, fontSize: 13 }}>
															{truncateId(s.session_id)}
														</Typography>
													</Tooltip>
												</TableCell>
												<TableCell>
													<Tooltip title={s.user_id}>
														<Typography variant="body2" sx={{ fontFamily: tokens.typography.fontFamilyMono, fontSize: 13 }}>
															{truncateId(s.user_id)}
														</Typography>
													</Tooltip>
												</TableCell>
												<TableCell>{formatScore(s.s1)}</TableCell>
												<TableCell>{formatScore(s.s2)}</TableCell>
												<TableCell>
													<Chip label={s.level} color={levelChipColor(s.level)} size="small" />
												</TableCell>
												<TableCell>
													<Typography variant="body2" sx={{ fontFamily: tokens.typography.fontFamilyMono, fontSize: 13, wordBreak: "break-all" }}>
														{s.endpoint}
													</Typography>
												</TableCell>
												<TableCell sx={{ whiteSpace: "nowrap" }}>{formatTime(s.ts)}</TableCell>
												<TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
													<Tooltip title="Gỡ cờ step-up khỏi phiên này">
														<IconButton
															size="small"
															onClick={() => handleUnflag(s)}
															disabled={acting}
															aria-label={`Gỡ cờ phiên của ${s.user_id}`}
															sx={{ color: tokens.colors.primary.main }}
														>
															<UnflagIcon fontSize="small" />
														</IconButton>
													</Tooltip>
													<Tooltip title="Ban thủ công người dùng này (thao tác của admin, hệ thống không tự ban)">
														<IconButton
															size="small"
															onClick={() => openBanDialog(s)}
															disabled={acting}
															aria-label={`Ban thủ công người dùng ${s.user_id}`}
															sx={{ color: tokens.colors.error.main }}
														>
															<BanIcon fontSize="small" />
														</IconButton>
													</Tooltip>
												</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
							</TableContainer>
						)}
					</CardContent>
				</Card>

				<Dialog open={banDialogOpen} onClose={() => !acting && setBanDialogOpen(false)}>
					<DialogTitle sx={{ color: tokens.colors.error.main, fontWeight: tokens.typography.fontWeight.semiBold }}>
						Xác nhận ban thủ công
					</DialogTitle>
					<DialogContent>
						<DialogContentText>
							Bạn sắp <strong>ban thủ công</strong> người dùng <strong>{targetUser?.user_id}</strong>.
							Tài khoản sẽ chuyển trạng thái <code>blocked</code> và không thể đăng nhập nữa.
							Lưu ý giới hạn đã biết: thao tác này <strong>không thu hồi token đang sống</strong> của người dùng.
							Hệ thống cascade không tự ban — đây là quyết định của admin.
						</DialogContentText>
					</DialogContent>
					<DialogActions>
						<Button onClick={() => setBanDialogOpen(false)} disabled={acting}>
							Huỷ
						</Button>
						<Button
							onClick={handleBanConfirm}
							color="error"
							variant="contained"
							disabled={acting}
							startIcon={acting ? <CircularProgress size={18} /> : <BanIcon />}
						>
							Ban thủ công
						</Button>
					</DialogActions>
				</Dialog>
			</Box>
		</AdminLayout>
	);
};

export default AdminSecurityPage;
