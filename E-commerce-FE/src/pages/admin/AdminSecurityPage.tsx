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
	TablePagination,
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

const S1_EXPLAIN =
	"Điểm bất thường Tier-1 (Isolation Forest) trên 8 đặc trưng tổng hợp của cửa sổ, thang 0–1, càng gần 1 càng bất thường.";
const S2_EXPLAIN =
	"Sai số tái cấu trúc Tier-2 (LSTM-AE) trên chuỗi endpoint của cửa sổ, càng lớn càng khác hành vi bình thường; được so với ngưỡng WARN/BLOCK ở dòng tham chiếu.";

const decisionLabel = (d: DecisionRow): string => {
	const raw =
		typeof d.level === "string" && d.level.trim() !== "" ? d.level : d.decision;
	return (raw || "").toUpperCase();
};

const SCORED_LEVELS = ["SAFE", "WARN", "BLOCK"] as const;
const ALL_LEVELS = ["SAFE", "WARN", "BLOCK", "SKIPPED"] as const;

const isErrorDecision = (d: DecisionRow): boolean =>
	!(ALL_LEVELS as readonly string[]).includes(decisionLabel(d));

const levelDotColor = (level: string): string => {
	switch (level) {
		case "SAFE":
			return tokens.colors.success.main;
		case "WARN":
			return tokens.colors.warning.main;
		case "BLOCK":
			return tokens.colors.error.main;
		default:
			return tokens.colors.text.tertiary;
	}
};

const LEVEL_DESCRIPTIONS: { level: string; text: string }[] = [
	{ level: "SAFE", text: "Cửa sổ bình thường, điểm dưới dải cảnh báo, không hành động." },
	{ level: "WARN", text: "Cửa sổ lệch ở mức cảnh báo, chưa chặn nhưng được tính vào chuỗi streak." },
	{
		level: "BLOCK",
		text: "Vượt ngưỡng chặn hoặc đủ chuỗi WARN liên tiếp: phiên bị gắn cờ step-up, thao tác nhạy cảm phải xác thực lại.",
	},
	{ level: "SKIPPED", text: "Không thuộc tập chấm điểm, chỉ ghi log." },
];

const COLUMN_DESCRIPTIONS: { term: string; text: string }[] = [
	{ term: "s1", text: S1_EXPLAIN },
	{ term: "s2", text: S2_EXPLAIN },
	{ term: "Mức", text: "Nhãn quyết định cuối cùng của cửa sổ." },
	{ term: "Phiên", text: "Mã phiên hành vi do engine theo dõi, gắn với một người dùng sau đăng nhập." },
	{ term: "Endpoint", text: "API mà request kích hoạt quyết định đã gọi tới." },
	{ term: "Thời gian", text: "Thời điểm hệ thống ghi lại quyết định." },
];

const AdminSecurityPage: React.FC = () => {
	const [flagged, setFlagged] = useState<FlaggedSession[]>([]);
	const [thresholds, setThresholds] = useState<CascadeThresholds | null>(null);
	const [latestDecision, setLatestDecision] = useState<DecisionRow | null>(null);
	const [recentDecisions, setRecentDecisions] = useState<DecisionRow[]>([]);
	const [flaggedPage, setFlaggedPage] = useState(0);
	const [flaggedRowsPerPage, setFlaggedRowsPerPage] = useState(10);
	const [decisionFilter, setDecisionFilter] = useState<string>("ALL");
	const [decisionPage, setDecisionPage] = useState(0);
	const [decisionRowsPerPage, setDecisionRowsPerPage] = useState(10);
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
				api.get("/admin/security/decisions", { params: { limit: 500 } }),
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
			setRecentDecisions(decisions);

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

	const levelCounts: Record<string, number> = { SAFE: 0, WARN: 0, BLOCK: 0, SKIPPED: 0 };
	for (const d of recentDecisions) {
		const label = decisionLabel(d);
		if (label in levelCounts) levelCounts[label] += 1;
	}
	const totalDecisions = recentDecisions.length;
	const scoredTotal = SCORED_LEVELS.reduce((sum, l) => sum + (levelCounts[l] || 0), 0);
	const skippedTotal = levelCounts.SKIPPED || 0;
	const scoredPct = totalDecisions > 0 ? (scoredTotal / totalDecisions) * 100 : 0;
	const skippedPct = totalDecisions > 0 ? (skippedTotal / totalDecisions) * 100 : 0;
	const errorTotal = totalDecisions - scoredTotal - skippedTotal;
	const errorPct = totalDecisions > 0 ? (errorTotal / totalDecisions) * 100 : 0;

	const DONUT_R = 54;
	const DONUT_C = 2 * Math.PI * DONUT_R;
	const donutSegments: { level: string; len: number; start: number }[] = [];
	{
		let acc = 0;
		for (const l of SCORED_LEVELS) {
			const count = levelCounts[l] || 0;
			if (count <= 0 || scoredTotal <= 0) continue;
			const len = (count / scoredTotal) * DONUT_C;
			donutSegments.push({ level: l, len, start: acc });
			acc += len;
		}
	}

	const filteredDecisions =
		decisionFilter === "ALL"
			? recentDecisions
			: decisionFilter === "ERROR"
				? recentDecisions.filter(isErrorDecision)
				: recentDecisions.filter((d) => decisionLabel(d) === decisionFilter);

	const pagedFlagged = flagged.slice(
		flaggedPage * flaggedRowsPerPage,
		flaggedPage * flaggedRowsPerPage + flaggedRowsPerPage,
	);
	const pagedDecisions = filteredDecisions.slice(
		decisionPage * decisionRowsPerPage,
		decisionPage * decisionRowsPerPage + decisionRowsPerPage,
	);

	useEffect(() => {
		const maxPage = Math.max(0, Math.ceil(flagged.length / flaggedRowsPerPage) - 1);
		if (flaggedPage > maxPage) setFlaggedPage(maxPage);
	}, [flagged, flaggedPage, flaggedRowsPerPage]);

	useEffect(() => {
		const maxPage = Math.max(0, Math.ceil(filteredDecisions.length / decisionRowsPerPage) - 1);
		if (decisionPage > maxPage) setDecisionPage(maxPage);
	}, [filteredDecisions.length, decisionPage, decisionRowsPerPage]);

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

				<Card sx={{ mb: 2 }}>
					<CardContent>
						<Box sx={{ display: "flex", alignItems: "baseline", gap: 1.5, flexWrap: "wrap", mb: 1.5 }}>
							<Typography variant="subtitle1" sx={{ fontWeight: tokens.typography.fontWeight.semiBold, color: tokens.colors.text.primary }}>
								Thống kê quyết định
							</Typography>
							<Typography variant="caption" sx={{ color: tokens.colors.text.tertiary }}>
								trên {totalDecisions} quyết định gần nhất
							</Typography>
						</Box>
						{loading ? (
							<Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
								<CircularProgress />
							</Box>
						) : totalDecisions === 0 ? (
							<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
								Chưa có quyết định nào trong mẫu.
							</Typography>
						) : (
							<Grid container spacing={3}>
								<Grid item xs={12} md={6}>
									{scoredTotal === 0 ? (
										<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
											Chưa có quyết định được chấm trong mẫu
										</Typography>
									) : (
										<Box sx={{ display: "flex", alignItems: "center", gap: 2.5, flexWrap: "wrap" }}>
											<svg
												width={150}
												height={150}
												viewBox="0 0 150 150"
												role="img"
												aria-label={`Phân bố ${scoredTotal} quyết định đã chấm: ${SCORED_LEVELS.map(
													(l) => `${l} ${levelCounts[l] || 0}`,
												).join(", ")}`}
											>
												<circle cx={75} cy={75} r={DONUT_R} fill="none" stroke={tokens.colors.divider} strokeWidth={16} />
												{donutSegments.map((seg) => (
													<circle
														key={seg.level}
														cx={75}
														cy={75}
														r={DONUT_R}
														fill="none"
														stroke={levelDotColor(seg.level)}
														strokeWidth={16}
														strokeDasharray={`${seg.len} ${DONUT_C - seg.len}`}
														strokeDashoffset={-seg.start}
														transform="rotate(-90 75 75)"
													/>
												))}
												<text x={75} y={72} textAnchor="middle" fontSize={26} fontWeight={tokens.typography.fontWeight.bold} fill={tokens.colors.text.primary}>
													{scoredTotal}
												</text>
												<text x={75} y={92} textAnchor="middle" fontSize={11} fill={tokens.colors.text.secondary}>
													đã chấm
												</text>
											</svg>
											<Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
												{SCORED_LEVELS.map((l) => (
													<Box key={l} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
														<Chip label={l} color={levelChipColor(l)} size="small" />
														<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
															{levelCounts[l] || 0} · {((levelCounts[l] / scoredTotal) * 100).toFixed(1)}%
														</Typography>
													</Box>
												))}
											</Box>
										</Box>
									)}
								</Grid>
								<Grid item xs={12} md={6}>
									<Box sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
										<Box sx={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
											<Box>
												<Typography variant="h5" sx={{ fontWeight: tokens.typography.fontWeight.bold, color: tokens.colors.text.primary }}>
													{totalDecisions}
												</Typography>
												<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>tổng quyết định trong mẫu</Typography>
											</Box>
											<Box>
												<Typography variant="h5" sx={{ fontWeight: tokens.typography.fontWeight.bold, color: tokens.colors.primary.main }}>
													{scoredTotal}
												</Typography>
												<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>đã chấm điểm</Typography>
											</Box>
											<Box>
												<Typography variant="h5" sx={{ fontWeight: tokens.typography.fontWeight.bold, color: tokens.colors.text.tertiary }}>
													{skippedTotal}
												</Typography>
												<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>SKIPPED</Typography>
											</Box>
											{errorTotal > 0 && (
												<Box>
													<Typography variant="h5" sx={{ fontWeight: tokens.typography.fontWeight.bold, color: tokens.colors.text.secondary }}>
														{errorTotal}
													</Typography>
													<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>Lỗi (ERROR)</Typography>
												</Box>
											)}
										</Box>
										<Box
											sx={{ display: "flex", height: 14, width: "100%", backgroundColor: tokens.colors.divider }}
											role="img"
											aria-label={`Tỉ lệ bao phủ: đã chấm ${scoredPct.toFixed(1)}%, SKIPPED ${skippedPct.toFixed(1)}%${errorTotal > 0 ? `, ERROR ${errorPct.toFixed(1)}%` : ""}`}
										>
											<Box sx={{ width: `${scoredPct}%`, backgroundColor: tokens.colors.primary.main }} />
											<Box sx={{ width: `${skippedPct}%`, backgroundColor: tokens.colors.text.tertiary }} />
											{errorTotal > 0 && (
												<Box sx={{ width: `${errorPct}%`, backgroundColor: tokens.colors.text.secondary }} />
											)}
										</Box>
										<Box sx={{ display: "flex", gap: 2.5, flexWrap: "wrap" }}>
											<Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
												<Box sx={{ width: 12, height: 12, backgroundColor: tokens.colors.primary.main }} aria-hidden />
												<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
													Đã chấm · {scoredPct.toFixed(1)}%
												</Typography>
											</Box>
											<Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
												<Box sx={{ width: 12, height: 12, backgroundColor: tokens.colors.text.tertiary }} aria-hidden />
												<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
													SKIPPED · {skippedPct.toFixed(1)}%
												</Typography>
											</Box>
											{errorTotal > 0 && (
												<Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
													<Box sx={{ width: 12, height: 12, backgroundColor: tokens.colors.text.secondary }} aria-hidden />
													<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
														Lỗi (ERROR) · {errorPct.toFixed(1)}%
													</Typography>
												</Box>
											)}
										</Box>
										<Typography variant="caption" sx={{ color: tokens.colors.text.tertiary }}>
											SKIPPED = không thuộc tập chấm điểm (endpoint ngữ cảnh, khu admin, phiên ẩn danh, chưa đủ dữ liệu) — chỉ ghi log theo nguyên tắc: ghi tất cả, chấm một tập con.
										</Typography>
										{errorTotal > 0 && (
											<Typography variant="caption" sx={{ color: tokens.colors.text.tertiary }}>
												ERROR = không lấy được quyết định từ sidecar tại thời điểm đó — hệ thống chỉ ghi log, không chặn.
											</Typography>
										)}
									</Box>
								</Grid>
							</Grid>
						)}
					</CardContent>
				</Card>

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
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>
												<Tooltip title={S1_EXPLAIN}>
													<span>s1 (Tier-1)</span>
												</Tooltip>
											</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>
												<Tooltip title={S2_EXPLAIN}>
													<span>s2 (Tier-2)</span>
												</Tooltip>
											</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Mức</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Endpoint</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Thời gian</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }} align="right">Thao tác</TableCell>
										</TableRow>
									</TableHead>
									<TableBody>
										{pagedFlagged.map((s) => (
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
						{!loading && !error && flagged.length > 0 && (
							<TablePagination
								component="div"
								count={flagged.length}
								page={flaggedPage}
								onPageChange={(_e, p) => setFlaggedPage(p)}
								rowsPerPage={flaggedRowsPerPage}
								onRowsPerPageChange={(e) => {
									setFlaggedRowsPerPage(parseInt(e.target.value, 10));
									setFlaggedPage(0);
								}}
								rowsPerPageOptions={[10, 25]}
								labelRowsPerPage="Số dòng mỗi trang:"
								labelDisplayedRows={({ from, to, count }) => `${from}–${to} / ${count}`}
							/>
						)}
					</CardContent>
				</Card>

				<Card sx={{ mt: 2, mb: 2 }}>
					<CardContent>
						<Typography variant="subtitle1" sx={{ fontWeight: tokens.typography.fontWeight.semiBold, color: tokens.colors.text.primary, mb: 1.5 }}>
							Chú giải
						</Typography>
						<Typography variant="body2" sx={{ fontWeight: tokens.typography.fontWeight.semiBold, color: tokens.colors.text.primary, mb: 0.75 }}>
							Các chỉ số & cột
						</Typography>
						<Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, mb: 2 }}>
							{COLUMN_DESCRIPTIONS.map((c) => (
								<Typography key={c.term} variant="body2" sx={{ color: tokens.colors.text.secondary }}>
									<strong>{c.term}</strong> — {c.text}
								</Typography>
							))}
						</Box>
						<Typography variant="body2" sx={{ fontWeight: tokens.typography.fontWeight.semiBold, color: tokens.colors.text.primary, mb: 0.75 }}>
							Nhãn quyết định
						</Typography>
						<Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
							{LEVEL_DESCRIPTIONS.map((l) => (
								<Box key={l.level} sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
									<Chip label={l.level} color={levelChipColor(l.level)} size="small" />
									<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
										{l.text}
									</Typography>
								</Box>
							))}
						</Box>
						<Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, mt: 1.5 }}>
							<Chip
								label="ERROR"
								size="small"
								sx={{ backgroundColor: tokens.colors.text.secondary, color: tokens.colors.common.white }}
							/>
							<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
								ERROR — trạng thái hệ thống, không phải phán quyết của mô hình: sidecar không phản hồi tại thời điểm đó, hệ thống chỉ ghi log và cho request đi qua.
							</Typography>
						</Box>
					</CardContent>
				</Card>

				<Card>
					<CardContent>
						<Typography variant="subtitle1" sx={{ fontWeight: tokens.typography.fontWeight.semiBold, color: tokens.colors.text.primary, mb: 1.5 }}>
							Quyết định gần đây
						</Typography>
						<Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 1.5 }}>
							<Chip
								label={`Tất cả (${totalDecisions})`}
								color={decisionFilter === "ALL" ? "primary" : "default"}
								variant={decisionFilter === "ALL" ? "filled" : "outlined"}
								onClick={() => {
									setDecisionFilter("ALL");
									setDecisionPage(0);
								}}
								aria-label="Hiện tất cả quyết định"
							/>
							{ALL_LEVELS.map((l) => (
								<Chip
									key={l}
									label={`${l} (${levelCounts[l] || 0})`}
									color={levelChipColor(l)}
									variant={decisionFilter === l ? "filled" : "outlined"}
									onClick={() => {
										setDecisionFilter(l);
										setDecisionPage(0);
									}}
									aria-label={`Lọc quyết định mức ${l}`}
								/>
							))}
							{errorTotal > 0 && (
								<Chip
									label={`ERROR (${errorTotal})`}
									color="error"
									variant={decisionFilter === "ERROR" ? "filled" : "outlined"}
									onClick={() => {
										setDecisionFilter("ERROR");
										setDecisionPage(0);
									}}
									aria-label="Lọc quyết định lỗi ERROR"
								/>
							)}
						</Box>
						{loading ? (
							<Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
								<CircularProgress />
							</Box>
						) : error ? (
							<Alert severity="error">Không tải được danh sách quyết định: {error}</Alert>
						) : recentDecisions.length === 0 ? (
							<EmptyState
								title="Chưa có quyết định nào được ghi"
								description="Khi có phiên hoạt động, các quyết định SAFE / WARN / BLOCK / SKIPPED sẽ hiện tại đây."
							/>
						) : filteredDecisions.length === 0 ? (
							<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
								Không có quyết định mức {decisionFilter} trong mẫu.
							</Typography>
						) : (
							<>
								<TableContainer component={Paper} elevation={0} sx={{ overflowX: "auto", border: `1px solid ${tokens.colors.divider}` }}>
									<Table aria-label="Bảng quyết định gần đây">
										<TableHead>
											<TableRow sx={{ backgroundColor: tokens.colors.surface.variant }}>
												<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Thời gian</TableCell>
												<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Phiên</TableCell>
												<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Người dùng</TableCell>
												<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Endpoint</TableCell>
												<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>
													<Tooltip title={S1_EXPLAIN}>
														<span>s1</span>
													</Tooltip>
												</TableCell>
												<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>
													<Tooltip title={S2_EXPLAIN}>
														<span>s2</span>
													</Tooltip>
												</TableCell>
												<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Mức</TableCell>
											</TableRow>
										</TableHead>
										<TableBody>
											{pagedDecisions.map((d, idx) => {
												const label = decisionLabel(d);
												return (
													<TableRow key={`${d.session_id || "na"}-${d.ts || "na"}-${idx}`} hover>
														<TableCell sx={{ whiteSpace: "nowrap" }}>{formatTime(d.ts)}</TableCell>
														<TableCell>
															<Tooltip title={d.session_id || ""}>
																<Typography variant="body2" sx={{ fontFamily: tokens.typography.fontFamilyMono, fontSize: 13 }}>
																	{truncateId(d.session_id || "")}
																</Typography>
															</Tooltip>
														</TableCell>
														<TableCell>
															<Tooltip title={d.user_id || ""}>
																<Typography variant="body2" sx={{ fontFamily: tokens.typography.fontFamilyMono, fontSize: 13 }}>
																	{truncateId(d.user_id || "")}
																</Typography>
															</Tooltip>
														</TableCell>
														<TableCell>
															<Typography variant="body2" sx={{ fontFamily: tokens.typography.fontFamilyMono, fontSize: 13, wordBreak: "break-all" }}>
																{d.endpoint || "—"}
															</Typography>
														</TableCell>
														<TableCell>{formatScore(d.s1)}</TableCell>
														<TableCell>{formatScore(d.s2)}</TableCell>
														<TableCell>
															{isErrorDecision(d) ? (
															<Chip label="ERROR" color="error" variant="outlined" size="small" />
														) : (
															<Chip label={label || "—"} color={levelChipColor(label)} size="small" />
														)}
														</TableCell>
													</TableRow>
												);
											})}
										</TableBody>
									</Table>
								</TableContainer>
								<TablePagination
									component="div"
									count={filteredDecisions.length}
									page={decisionPage}
									onPageChange={(_e, p) => setDecisionPage(p)}
									rowsPerPage={decisionRowsPerPage}
									onRowsPerPageChange={(e) => {
										setDecisionRowsPerPage(parseInt(e.target.value, 10));
										setDecisionPage(0);
									}}
									rowsPerPageOptions={[10, 25]}
									labelRowsPerPage="Số dòng mỗi trang:"
									labelDisplayedRows={({ from, to, count }) => `${from}–${to} / ${count}`}
								/>
							</>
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
