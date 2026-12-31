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
	SessionFeatures,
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

interface CascadeThresholds {
	mode: string;
	t2_low: number | null;
	t2_high: number | null;
	t2_high_first: number | null;
	streak_m: number | null;
}

const formatTime = (ts?: string): string => {
	if (!ts) return "—";
	const d = new Date(ts);
	return Number.isNaN(d.getTime()) ? ts : d.toLocaleString("vi-VN");
};

const truncateId = (id: string, n = 12): string =>
	id && id.length > n ? `${id.slice(0, n)}…` : id || "—";

const S1_EXPLAIN =
	"Tầng 1 Isolation Forest nhìn tổng thể hành vi trong cửa sổ gần nhất, điểm s1 từ 0 đến 1, càng gần 1 càng bất thường. Chỉ khi s1 gần như chạm 1 tầng này mới tự đẩy lên gắn cờ chặn.";
const S2_EXPLAIN =
	"Tầng 2 LSTM nhìn thứ tự các hành động, điểm bất thường s2 càng lớn càng khác hành vi mua hàng bình thường. Dưới 3,19 là được qua, từ 3,19 đến dưới 3,82 là cần chú ý, từ 3,82 là bị gắn cờ chặn.";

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
	{ level: "SAFE", text: "Được qua: hành vi giống khách mua hàng bình thường, không cần admin làm gì." },
	{ level: "WARN", text: "Cần chú ý: hành vi hơi lệch bình thường, chưa gắn cờ chặn, nhưng lặp lại nhiều lần liên tiếp sẽ thành gắn cờ chặn." },
	{
		level: "BLOCK",
		text: "Bị gắn cờ chặn: phiên được gắn cờ cho admin xem và xử lý thủ công. Hệ thống không tự khóa phiên, không tự đăng xuất, không tự ban.",
	},
	{ level: "SKIPPED", text: "Không chấm: hành động ngoài tập được chấm, phiên admin hoặc khách chưa đăng nhập, chỉ ghi log." },
];

const COLUMN_DESCRIPTIONS: { term: string; text: string }[] = [
	{ term: "Tầng 1 · Isolation Forest (s1)", text: S1_EXPLAIN },
	{ term: "Tầng 2 · LSTM (s2)", text: S2_EXPLAIN },
	{ term: "Cascade kết hợp", text: "Kết luận cuối sau khi kết hợp hai tầng: được qua, cần chú ý hoặc bị gắn cờ chặn cho admin xử lý thủ công." },
	{ term: "Phiên", text: "Mã phiên hành vi do engine theo dõi, gắn với một người dùng sau đăng nhập." },
	{ term: "Hành động", text: "Việc người dùng vừa làm trên shop, viết bằng tiếng Việt. Dòng nhỏ bên dưới là đường dẫn kỹ thuật để tra cứu khi cần." },
	{ term: "Thời gian", text: "Thời điểm hệ thống ghi lại quyết định." },
];


const ENDPOINT_LABELS: Record<string, string> = {
	"PUT /api/users/update-profile": "Sửa hồ sơ cá nhân",
	"PUT /api/users/change-password": "Đổi mật khẩu",
	"POST /api/users/addresses": "Thêm địa chỉ giao hàng",
	"PUT /api/users/addresses/:id": "Sửa địa chỉ giao hàng",
	"DELETE /api/users/addresses/:id": "Xóa địa chỉ giao hàng",
	"GET /api/users/:id": "Xem thông tin người dùng",
	"POST /api/cart/items": "Thêm vào giỏ hàng",
	"POST /api/cart/items/bulk": "Thêm nhiều sản phẩm vào giỏ",
	"POST /api/orders/buy-now": "Mua ngay",
	"POST /api/orders/from-selected-items": "Tạo đơn từ giỏ hàng",
	"GET /api/orders/:orderId": "Xem chi tiết đơn hàng",
	"PUT /api/orders/:orderId/cancel": "Hủy đơn hàng",
	"PUT /api/orders/:orderId/shipping-address": "Đổi địa chỉ giao của đơn",
	"POST /api/payment": "Thanh toán đơn hàng",
	"GET /api/payment/:orderNumber": "Xem thanh toán của đơn",
	"POST /api/payment/momo/create": "Tạo thanh toán MoMo",
	"GET /api/payment/confirm-from-return": "Xác nhận thanh toán khi quay lại",
	"POST /api/coupons/apply": "Áp mã giảm giá",
	"POST /api/coupons/remove": "Gỡ mã giảm giá",
	"POST /api/reviews": "Đánh giá sản phẩm",
	"PUT /api/reviews/:id": "Sửa đánh giá sản phẩm",
	"DELETE /api/reviews/:id": "Xóa đánh giá sản phẩm",
	"PUT /api/notifications/:notificationId/read": "Đánh dấu thông báo đã đọc",
	"DELETE /api/notifications/:notificationId": "Xóa thông báo",
	"GET /": "Vào trang chủ",
	"GET /favicon.ico": "Tải biểu tượng trang",
	"GET /api/products": "Xem danh sách sản phẩm",
	"GET /api/products/:id": "Xem chi tiết sản phẩm",
	"GET /api/categories": "Xem danh mục sản phẩm",
	"GET /api/notifications": "Xem thông báo",
	"GET /api/notifications/stats": "Đếm thông báo chưa đọc",
	"GET /api/store-locations/main": "Xem thông tin cửa hàng",
	"POST /api/auth/v1/login": "Đăng nhập",
	"POST /api/auth/v1/register": "Đăng ký tài khoản",
	"POST /api/auth/v1/logout": "Đăng xuất",
	"POST /api/auth/v1/refresh": "Làm mới phiên đăng nhập",
	"GET /api/users/myprofile": "Kiểm tra hồ sơ của tôi",
	"GET /api/orders/my-orders": "Xem đơn hàng của tôi",
	"GET /api/cart": "Xem giỏ hàng",
	"POST /api/shipping/calculate": "Tính phí giao hàng",
	"GET /api/admin/security/decisions": "Admin xem nhật ký quyết định",
	"GET /api/admin/security/health": "Admin kiểm tra trạng thái cascade",
	"GET /api/admin/security/flagged": "Admin xem phiên bị gắn cờ",
};

const endpointLabel = (method?: string, endpoint?: string): string => {
	if (!endpoint) return "Hành động không rõ";
	const key = `${(method || "").toUpperCase()} ${endpoint}`;
	if (ENDPOINT_LABELS[key]) return ENDPOINT_LABELS[key];
	if (endpoint.startsWith("/images/")) return "Tải ảnh sản phẩm";
	if (endpoint.startsWith("/api/admin/")) return "Thao tác quản trị";
	if (endpoint.startsWith("/api/products")) return "Xem sản phẩm";
	if (endpoint.startsWith("/api/orders")) return "Thao tác đơn hàng";
	if (endpoint.startsWith("/api/payment")) return "Thao tác thanh toán";
	if (endpoint.startsWith("/api/cart")) return "Thao tác giỏ hàng";
	if (endpoint.startsWith("/api/users")) return "Thao tác tài khoản";
	if (endpoint.startsWith("/api/notifications")) return "Thao tác thông báo";
	if (endpoint.startsWith("/api/reviews")) return "Thao tác đánh giá";
	if (endpoint.startsWith("/api/coupons")) return "Thao tác mã giảm giá";
	if (endpoint.startsWith("/api/auth")) return "Thao tác đăng nhập";
	return "Hành động khác trên shop";
};

const LEVEL_VI: Record<string, string> = {
	SAFE: "Được qua",
	WARN: "Cần chú ý",
	BLOCK: "Bị gắn cờ chặn",
	SKIPPED: "Không chấm",
	ERROR: "Lỗi hệ thống",
	LATCHED: "Đã gắn cờ trước đó, không chấm lại",
};

const levelVi = (level?: string): string => LEVEL_VI[(level || "").toUpperCase()] || "Không rõ";

const REASON_VI: Record<string, string> = {
	admin_excluded: "Phiên admin, chỉ ghi log, không chấm",
	anonymous: "Khách chưa đăng nhập",
	login: "Hành động đăng nhập, chưa chấm",
	not_in_scoring_set: "Ngoài tập hành động được chấm",
	insufficient_data: "Chưa đủ dữ liệu để chấm",
	warmup: "Phiên còn quá ngắn, chưa đủ dữ liệu",
};

const reasonVi = (reason?: string | null): string =>
	reason ? REASON_VI[reason] || "Ngoài tập hành động được chấm" : "";

const DEFAULT_T2_LOW = 3.1932811737060547;
const DEFAULT_T2_HIGH = 3.8150382041931152;
const TH_HI = 0.9999999403953552;

const fmtVi = (v: number | null | undefined, digits = 2): string =>
	typeof v === "number" && Number.isFinite(v)
		? v.toFixed(digits).replace(".", ",")
		: "—";

interface TierVerdict {
	tier1: string;
	tier2: string;
	explain: string;
}

const tierVerdict = (
	s1: number | null | undefined,
	s2: number | null | undefined,
	finalLevel: string,
	t2Low: number,
	t2High: number,
): TierVerdict => {
	// Phiên đã BLOCK ở hành động được chấm trước đó thì các hành động sau
	// trả BLOCK chốt cứng với điểm null, không chấm lại. Điểm null không
	// phải "Được qua".
	const latched = finalLevel === "BLOCK" && s1 == null && s2 == null;
	const t1Block = typeof s1 === "number" && s1 >= TH_HI;
	const tier1 = s1 == null && finalLevel === "BLOCK" ? "LATCHED" : t1Block ? "BLOCK" : "SAFE";
	let tier2 = "SAFE";
	if (s2 == null && finalLevel === "BLOCK") tier2 = "LATCHED";
	else if (typeof s2 === "number" && s2 >= t2High) tier2 = "BLOCK";
	else if (typeof s2 === "number" && s2 >= t2Low) tier2 = "WARN";
	let explain: string;
	if (latched)
		explain = "Phiên đã bị gắn cờ ở hành động trước, hành động này không chấm lại nên không có điểm mới. Cascade giữ nguyên cờ để admin xem và xử lý thủ công.";
	else if (finalLevel === "BLOCK" && t1Block && tier2 === "BLOCK")
		explain = "Cả hai tầng đều thấy bất thường rõ, cascade gắn cờ chặn cho admin xử lý thủ công.";
	else if (finalLevel === "BLOCK" && t1Block)
		explain = "Tầng 1 thấy bất thường cực cao nên đẩy kết quả lên gắn cờ chặn.";
	else if (finalLevel === "BLOCK" && tier2 === "BLOCK")
		explain = `Điểm bất thường ${fmtVi(s2)} vượt mức chặn ${fmtVi(t2High)}, tầng 2 đẩy kết quả lên gắn cờ chặn.`;
	else if (finalLevel === "BLOCK" && tier2 === "WARN")
		explain = "Nhiều cửa sổ cần chú ý liên tiếp, cascade cộng dồn thành gắn cờ chặn.";
	else if (finalLevel === "BLOCK")
		explain = "Cascade giữ cờ gắn chặn cho phiên này để admin xem và xử lý thủ công.";
	else if (finalLevel === "WARN")
		explain = `Điểm bất thường ${fmtVi(s2)} nằm trong vùng chú ý ${fmtVi(t2Low)} đến ${fmtVi(t2High)}, chưa gắn cờ chặn.`;
	else
		explain = `Điểm bất thường ${fmtVi(s2)} dưới mức chú ý ${fmtVi(t2Low)} nên hành động được qua.`;
	return { tier1, tier2, explain };
};


// Lý do gắn cờ suy từ 8 đặc trưng THẬT của cửa sổ phiên do sidecar trả về.
// Chỉ nêu dấu hiệu thật sự có trong dữ liệu; quyết định cũ chưa có đặc
// trưng thì nói rõ là suy luận từ điểm số, không bịa đặc trưng.
const parseFeatures = (raw?: SessionFeatures | string | null): SessionFeatures | null => {
	if (!raw) return null;
	if (typeof raw === "string") {
		try {
			const parsed = JSON.parse(raw) as SessionFeatures;
			return parsed && typeof parsed === "object" ? parsed : null;
		} catch {
			return null;
		}
	}
	return raw;
};

const pctVi = (v: number): string => `${Math.round(v * 100)}%`;

const flagReasons = (
	rawFeatures: SessionFeatures | string | null | undefined,
	level: string,
	latched = false,
): { title: string; items: string[] } => {
	if (latched)
		return {
			title: "Lý do gắn cờ",
			items: ["Cờ thuộc hành động đầu tiên bị gắn cờ trong phiên. Hành động này không chấm lại nên không có điểm hay đặc trưng mới; xem hành động gắn cờ đầu tiên cùng phiên để biết lý do."],
		};
	const f = parseFeatures(rawFeatures);
	if (!f) {
		if (level === "BLOCK" || level === "WARN")
			return {
				title: "Lý do gắn cờ",
				items: ["Quyết định này ghi trước khi hệ thống lưu đặc trưng phiên, lý do ở trên suy luận từ điểm số hai tầng."],
			};
		return { title: "Vì sao được qua", items: [] };
	}
	const n = f.request_count ?? 0;
	const items: string[] = [];
	if ((f.context_drift_score ?? 0) >= 1)
		items.push("Đổi mạng hoặc thiết bị giữa phiên, dấu hiệu phiên bị chiếm quyền");
	if ((f.sensitive_endpoint_ratio ?? 0) >= 0.3)
		items.push(`Dồn nhiều hành động nhạy cảm như giỏ hàng, đơn hàng, thanh toán, đổi mật khẩu (chiếm ${pctVi(f.sensitive_endpoint_ratio as number)} hành động trong phiên)`);
	if ((f.session_duration ?? 999) <= 60 && n >= 3)
		items.push(`Phiên rất ngắn, mới ${Math.max(1, Math.round(f.session_duration as number))} giây với ${Math.round(n)} hành động, ít duyệt xem như khách bình thường`);
	if ((f.requests_per_second ?? 0) >= 0.5)
		items.push("Thao tác dồn dập, nhanh hơn nhịp mua hàng thông thường");
	if ((f.error_4xx_ratio ?? 0) >= 0.2)
		items.push(`Nhiều lần truy cập lỗi hoặc bị từ chối (chiếm ${pctVi(f.error_4xx_ratio as number)} hành động)`);
	if ((f.endpoint_diversity ?? 1) <= 0.34 && n >= 6)
		items.push("Lặp lại cùng một ít hành động nhiều lần, ít đa dạng như người duyệt shop");
	if ((f.interval_cv ?? 1) <= 0.15 && n >= 6)
		items.push("Nhịp thao tác đều bất thường, giống máy tự động hơn người thật");

	if (level === "BLOCK" || level === "WARN") {
		return {
			title: "Lý do gắn cờ",
			items: items.length > 0
				? items.slice(0, 3)
				: ["Chuỗi hành động trong phiên khác mẫu khách hàng bình thường mà mô hình đã học, dù không có một dấu hiệu đơn lẻ nổi trội"],
		};
	}
	const ok: string[] = [];
	if ((f.context_drift_score ?? 0) < 1) ok.push("không đổi mạng hay thiết bị giữa phiên");
	if ((f.sensitive_endpoint_ratio ?? 1) < 0.3) ok.push("hành động nhạy cảm chiếm tỉ lệ thấp");
	if ((f.session_duration ?? 0) > 60) ok.push("phiên đủ dài, có duyệt xem trước khi mua");
	return {
		title: "Vì sao được qua",
		items: ok.length > 0 ? [`Hành vi giống khách bình thường: ${ok.join(", ")}`] : [],
	};
};

const ActionCell: React.FC<{ method?: string; endpoint?: string }> = ({ method, endpoint }) => (
	<Box>
		<Typography variant="body2" sx={{ fontWeight: tokens.typography.fontWeight.semiBold, color: tokens.colors.text.primary }}>
			{endpointLabel(method, endpoint)}
		</Typography>
		<Typography variant="caption" sx={{ color: tokens.colors.text.tertiary, fontFamily: tokens.typography.fontFamilyMono, wordBreak: "break-all" }}>
			{method ? `${method} ` : ""}{endpoint || "—"}
		</Typography>
	</Box>
);

const ResultCell: React.FC<{ level: string; reason?: string | null }> = ({ level, reason }) => (
	<Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, alignItems: "flex-start" }}>
		<Chip label={`${levelVi(level)} (${level})`} color={levelChipColor(level)} size="small" />
		{level === "SKIPPED" && reasonVi(reason) && (
			<Typography variant="caption" sx={{ color: tokens.colors.text.secondary }}>
				{reasonVi(reason)}
			</Typography>
		)}
	</Box>
);

const CompareCell: React.FC<{
	s1?: number | null;
	s2?: number | null;
	level: string;
	t2Low: number;
	t2High: number;
	features?: SessionFeatures | string | null;
}> = ({ s1, s2, level, t2Low, t2High, features }) => {
	if (!SCORED_LEVELS.includes(level as (typeof SCORED_LEVELS)[number])) {
		return (
			<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
				Không chấm nên không có so sánh hai tầng.
			</Typography>
		);
	}
	const v = tierVerdict(s1, s2, level, t2Low, t2High);
	const latched = level === "BLOCK" && s1 == null && s2 == null;
	const row = (name: string, verdict: string, detail: string) => (
		<Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
			<Typography variant="body2" sx={{ color: tokens.colors.text.secondary, minWidth: 168 }}>
				{name}
			</Typography>
			<Chip label={levelVi(verdict)} color={levelChipColor(verdict)} size="small" variant="outlined" />
			<Typography variant="caption" sx={{ color: tokens.colors.text.tertiary }}>
				{detail}
			</Typography>
		</Box>
	);
	return (
		<Box sx={{ display: "flex", flexDirection: "column", gap: 0.75, minWidth: 340 }}>
			{row("Tầng 1 · Isolation Forest", v.tier1, s1 == null ? "không có điểm mới" : `điểm s1 ${fmtVi(s1, 4)}`)}
			{row("Tầng 2 · LSTM", v.tier2, s2 == null ? "không có điểm mới" : `điểm bất thường s2 ${fmtVi(s2)}`)}
			{row("Cascade kết hợp", level, "kết luận cuối")}
			<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
				{v.explain}
			</Typography>
			<Typography variant="caption" sx={{ color: tokens.colors.text.tertiary }}>
				Cách đọc điểm: tầng 1 cho điểm s1 từ 0 đến 1, càng gần 1 càng bất thường; dưới 1,0000 thì chưa tự gắn cờ, chuyển tầng 2 xét tiếp, đạt 1,0000 mới gắn cờ trực tiếp. Tầng 2 cho điểm s2: dưới {fmtVi(t2Low, 3)} Được qua, {fmtVi(t2Low, 3)} đến dưới {fmtVi(t2High, 3)} Cần chú ý, từ {fmtVi(t2High, 3)} Bị gắn cờ chặn; ba cửa sổ Cần chú ý liên tiếp cũng cộng dồn thành chặn.
			</Typography>
			{(() => {
				const r = flagReasons(features, level, latched);
				if (r.items.length === 0) return null;
				const flagged = level === "BLOCK" || level === "WARN";
				return (
					<Box
						sx={{
							borderLeft: `3px solid ${flagged ? tokens.colors.error.main : tokens.colors.success.main}`,
							pl: 1.25,
							py: 0.25,
						}}
					>
						<Typography variant="body2" sx={{ fontWeight: tokens.typography.fontWeight.semiBold, color: tokens.colors.text.primary }}>
							{r.title}
						</Typography>
						{r.items.map((item) => (
							<Typography key={item} variant="body2" sx={{ color: tokens.colors.text.secondary }}>
								• {item}
							</Typography>
						))}
					</Box>
				);
			})()}
		</Box>
	);
};

const AdminSecurityPage: React.FC = () => {
	const [flagged, setFlagged] = useState<FlaggedSession[]>([]);
	const [thresholds, setThresholds] = useState<CascadeThresholds | null>(null);
	const [latestDecision, setLatestDecision] = useState<DecisionRow | null>(null);
	const [recentDecisions, setRecentDecisions] = useState<DecisionRow[]>([]);
	const [flaggedPage, setFlaggedPage] = useState(0);
	const [flaggedRowsPerPage, setFlaggedRowsPerPage] = useState(10);
	const [decisionFilter, setDecisionFilter] = useState<string>("SCORED");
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

	const t2Low = thresholds?.t2_low ?? DEFAULT_T2_LOW;
	const t2High = thresholds?.t2_high ?? DEFAULT_T2_HIGH;
	const thresholdsText = `Cách đọc điểm bất thường của tầng 2: dưới ${fmtVi(t2Low)} là được qua, từ ${fmtVi(t2Low)} đến dưới ${fmtVi(t2High)} là cần chú ý, từ ${fmtVi(t2High)} là bị gắn cờ chặn. Cần chú ý ${thresholds?.streak_m ?? 3} lần liên tiếp cũng thành gắn cờ chặn.`;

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
		decisionFilter === "SCORED"
			? recentDecisions.filter((d) =>
					(SCORED_LEVELS as readonly string[]).includes(decisionLabel(d)),
				)
			: decisionFilter === "ALL"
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
								Mỗi hành động nhạy cảm của khách sau đăng nhập được hai tầng chấm riêng rồi kết hợp thành kết luận cuối: được qua, cần chú ý hoặc bị gắn cờ chặn cho admin xử lý thủ công.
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
							Hệ thống đang chỉ ghi log, chưa chấm điểm thật. Hãy khởi động bộ chấm điểm cascade để trang này nhận kết quả được qua, cần chú ý hoặc bị gắn cờ chặn.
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
							Hệ thống đang chấm điểm và ghi nhận bình thường. Bảng dưới liệt kê các phiên bị gắn cờ cho admin xử lý thủ công, hệ thống không tự khóa phiên.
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
											<Chip label={latestLevel ? `${levelVi(latestLevel)} (${latestLevel})` : "—"} color={levelChipColor(latestLevel)} size="small" />
											{latestDecision.mode && (
												<Typography variant="caption" sx={{ color: tokens.colors.text.secondary }}>
													mode: {latestDecision.mode}
												</Typography>
											)}
										</Box>
										<ActionCell method={latestDecision.method} endpoint={latestDecision.endpoint} />
										{(SCORED_LEVELS as readonly string[]).includes(latestLevel) ? (
											<CompareCell s1={latestDecision.s1} s2={latestDecision.s2} level={latestLevel} t2Low={t2Low} t2High={t2High} />
										) : (
											<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
												{reasonVi(latestDecision.reason) || "Hành động này chỉ ghi log, không chấm điểm."}
											</Typography>
										)}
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
											<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>bị gắn cờ chặn</Typography>
										</Box>
										<Divider orientation="vertical" flexItem />
										<Box>
											<Typography variant="h4" sx={{ fontWeight: tokens.typography.fontWeight.bold, color: tokens.colors.warning.main }}>
												{flagged.filter((s) => s.level === "WARN").length}
											</Typography>
											<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>cần chú ý</Typography>
										</Box>
									</Box>
								)}
								<Typography variant="caption" sx={{ color: tokens.colors.text.tertiary, display: "block", mt: 1.5 }}>
									Cờ gắn theo người dùng trong 24 giờ để admin xem xét. Chỉ admin gỡ cờ hoặc admin ban thủ công mới xóa cờ, hệ thống không tự khóa phiên hay tự ban.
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
											Chưa có hành động nào được chấm trong mẫu gần nhất. Khi khách đăng nhập và thêm giỏ, tạo đơn hoặc thanh toán, kết quả sẽ hiện ở đây.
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
														<Chip label={levelVi(l)} color={levelChipColor(l)} size="small" />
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
												<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>hành động gần nhất đã ghi log</Typography>
											</Box>
											<Box>
												<Typography variant="h5" sx={{ fontWeight: tokens.typography.fontWeight.bold, color: tokens.colors.primary.main }}>
													{scoredTotal}
												</Typography>
												<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>hành động đã được chấm</Typography>
											</Box>
											<Box>
												<Typography variant="h5" sx={{ fontWeight: tokens.typography.fontWeight.bold, color: tokens.colors.text.tertiary }}>
													{skippedTotal}
												</Typography>
												<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>không chấm, chỉ ghi log</Typography>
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
													Đã chấm · {scoredPct.toFixed(1).replace('.', ',')}%
												</Typography>
											</Box>
											<Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
												<Box sx={{ width: 12, height: 12, backgroundColor: tokens.colors.text.tertiary }} aria-hidden />
												<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
													Không chấm · {skippedPct.toFixed(1).replace('.', ',')}%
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
											Không chấm nghĩa là hành động ngoài tập được chấm, phiên admin hoặc khách chưa đăng nhập. Hệ thống ghi log tất cả nhưng chỉ chấm hành động nhạy cảm của khách sau đăng nhập, nên số không chấm thường rất lớn.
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
							Phiên bị gắn cờ cho admin xử lý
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
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Hành động bị gắn cờ</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Kết quả</TableCell>
											<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>So sánh hai tầng và cascade</TableCell>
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
												<TableCell>
													<ActionCell method={s.method} endpoint={s.endpoint} />
												</TableCell>
												<TableCell>
													<ResultCell level={s.level} />
												</TableCell>
												<TableCell>
													<CompareCell s1={s.s1} s2={s.s2} level={s.level} t2Low={t2Low} t2High={t2High} features={s.features} />
												</TableCell>
												<TableCell sx={{ whiteSpace: "nowrap" }}>{formatTime(s.ts)}</TableCell>
												<TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
													<Tooltip title="Gỡ cờ khỏi phiên này">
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
									<Chip label={levelVi(l.level)} color={levelChipColor(l.level)} size="small" />
									<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
										{l.text}
									</Typography>
								</Box>
							))}
						</Box>
						<Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, mt: 1.5 }}>
							<Chip
								label="Lỗi hệ thống"
								size="small"
								sx={{ backgroundColor: tokens.colors.text.secondary, color: tokens.colors.common.white }}
							/>
							<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
								Lỗi hệ thống không phải phán quyết của mô hình: bộ chấm điểm không phản hồi tại thời điểm đó, hệ thống chỉ ghi log và cho hành động đi qua.
							</Typography>
						</Box>
					</CardContent>
				</Card>

				<Card>
					<CardContent>
						<Typography variant="subtitle1" sx={{ fontWeight: tokens.typography.fontWeight.semiBold, color: tokens.colors.text.primary, mb: 0.5 }}>
							Hành động gần đây và kết quả chấm
						</Typography>
						<Typography variant="body2" sx={{ color: tokens.colors.text.secondary, mb: 1.5 }}>
							Mặc định hiện các hành động đã được chấm trước để tránh nhiễu. Bấm Tất cả hoặc Không chấm để xem cả hành động chỉ ghi log.
						</Typography>
						<Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 1.5 }}>
							<Chip
								label={`Đã chấm (${scoredTotal})`}
								color={decisionFilter === "SCORED" ? "primary" : "default"}
								variant={decisionFilter === "SCORED" ? "filled" : "outlined"}
								onClick={() => {
									setDecisionFilter("SCORED");
									setDecisionPage(0);
								}}
								aria-label="Hiện các hành động đã được chấm"
							/>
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
									label={`${levelVi(l)} (${levelCounts[l] || 0})`}
									color={levelChipColor(l)}
									variant={decisionFilter === l ? "filled" : "outlined"}
									onClick={() => {
										setDecisionFilter(l);
										setDecisionPage(0);
									}}
									aria-label={`Lọc hành động ${levelVi(l)}`}
								/>
							))}
							{errorTotal > 0 && (
								<Chip
									label={`Lỗi hệ thống (${errorTotal})`}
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
								description="Khi khách đăng nhập và thao tác trên shop, kết quả được qua, cần chú ý hoặc bị gắn cờ chặn sẽ hiện tại đây."
							/>
						) : filteredDecisions.length === 0 ? (
							<Typography variant="body2" sx={{ color: tokens.colors.text.secondary }}>
								Không có hành động nào thuộc nhóm đang lọc trong mẫu gần nhất.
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
												<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Hành động</TableCell>
												<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>Kết quả</TableCell>
												<TableCell sx={{ fontWeight: tokens.typography.fontWeight.semiBold }}>So sánh hai tầng và cascade</TableCell>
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
															<ActionCell method={d.method} endpoint={d.endpoint} />
														</TableCell>
														<TableCell>
															{isErrorDecision(d) ? (
																<Chip label="Lỗi hệ thống" color="error" variant="outlined" size="small" />
															) : (
																<ResultCell level={label} reason={d.reason} />
															)}
														</TableCell>
														<TableCell>
															<CompareCell s1={d.s1} s2={d.s2} level={label} t2Low={t2Low} t2High={t2High} features={d.features} />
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
