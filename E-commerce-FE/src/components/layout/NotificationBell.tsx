import React, { useCallback, useEffect, useState } from "react";
import { Badge, Button, Dropdown, Spin } from "antd";
import NotificationsIcon from "@mui/icons-material/Notifications";
import NotificationsNoneIcon from "@mui/icons-material/NotificationsNone";
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import CancelIcon from "@mui/icons-material/Cancel";
import PaymentIcon from "@mui/icons-material/Payment";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import InfoIcon from "@mui/icons-material/Info";
import WavingHandIcon from "@mui/icons-material/WavingHand";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { notificationService, NotificationItem } from "../../services/notificationService";
import { getApiErrorMessage } from "../../utils/apiError";
import { colors, shadows } from "../../theme/tokens";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import toast from "react-hot-toast";

const timeAgo = (iso: string): string => {
	const diff = Date.now() - new Date(iso).getTime();
	const minutes = Math.floor(diff / 60000);
	if (minutes < 1) return "Vừa xong";
	if (minutes < 60) return `${minutes} phút trước`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours} giờ trước`;
	const days = Math.floor(hours / 24);
	if (days < 30) return `${days} ngày trước`;
	return new Date(iso).toLocaleDateString("vi-VN");
};

const iconForType = (type: string): { Icon: React.ElementType; color: string; bg: string } => {
	switch (type) {
		case "ORDER_CREATED":
			return { Icon: ShoppingBagIcon, color: colors.primary.main, bg: colors.primary.bg };
		case "ORDER_CONFIRMED":
			return { Icon: CheckCircleIcon, color: colors.success.main, bg: colors.success.bg };
		case "ORDER_SHIPPED":
			return { Icon: LocalShippingIcon, color: colors.info.main, bg: colors.info.bg };
		case "ORDER_DELIVERED":
			return { Icon: DoneAllIcon, color: colors.success.main, bg: colors.success.bg };
		case "ORDER_CANCELLED":
			return { Icon: CancelIcon, color: colors.error.main, bg: colors.error.bg };
		case "PAYMENT_SUCCESS":
			return { Icon: PaymentIcon, color: colors.success.main, bg: colors.success.bg };
		case "PAYMENT_FAILED":
			return { Icon: ErrorOutlineIcon, color: colors.error.main, bg: colors.error.bg };
		case "PROMOTION":
			return { Icon: LocalOfferIcon, color: colors.warning.main, bg: colors.warning.bg };
		case "WELCOME":
			return { Icon: WavingHandIcon, color: colors.primary.main, bg: colors.primary.bg };
		case "SYSTEM":
		default:
			return { Icon: InfoIcon, color: colors.text.secondary, bg: colors.background.default };
	}
};

const NotificationBell: React.FC = () => {
	const { user } = useAuth();
	const navigate = useNavigate();
	const [open, setOpen] = useState(false);
	const [loading, setLoading] = useState(false);
	const [markingAll, setMarkingAll] = useState(false);
	const [items, setItems] = useState<NotificationItem[]>([]);
	const [unreadCount, setUnreadCount] = useState(0);

	const loadStats = useCallback(async () => {
		try {
			const stats = await notificationService.getStats();
			setUnreadCount(stats.unreadCount);
		} catch {
			setUnreadCount(0);
		}
	}, []);

	const loadList = useCallback(async () => {
		setLoading(true);
		try {
			const result = await notificationService.getNotifications(1, 10);
			setItems(result.notifications);
			setUnreadCount(result.unreadCount);
		} catch {
			setItems([]);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		if (user) {
			loadStats();
		} else {
			setItems([]);
			setUnreadCount(0);
			setOpen(false);
		}
	}, [user, loadStats]);

	const handleOpenChange = (nextOpen: boolean) => {
		setOpen(nextOpen);
		if (nextOpen && user) {
			loadList();
			loadStats();
		}
	};

	const handleItemClick = (item: NotificationItem) => {
		setOpen(false);
		if (!item.isRead) {
			setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
			setUnreadCount((prev) => Math.max(0, prev - 1));
			notificationService.markAsRead(item.id).catch(() => {});
		}
		const actionUrl = item.actionUrl?.trim();
		if (actionUrl && actionUrl.startsWith("/")) {
			navigate(actionUrl);
		} else {
			navigate("/orders");
		}
	};

	const handleDelete = async (event: React.MouseEvent, item: NotificationItem) => {
		event.stopPropagation();
		try {
			await notificationService.deleteNotification(item.id);
			setItems((prev) => prev.filter((n) => n.id !== item.id));
			if (!item.isRead) {
				setUnreadCount((prev) => Math.max(0, prev - 1));
			}
		} catch (error: any) {
			toast.error(getApiErrorMessage(error, "Không xoá được thông báo. Vui lòng thử lại."));
		}
	};

	const handleMarkAll = async () => {
		if (unreadCount === 0 || markingAll) return;
		setMarkingAll(true);
		try {
			await notificationService.markAllAsRead();
			setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
			setUnreadCount(0);
		} catch {
		} finally {
			setMarkingAll(false);
		}
	};

	const renderBody = () => {
		if (!user) {
			return (
				<div style={{ padding: "32px 24px", textAlign: "center" }}>
					<NotificationsNoneIcon sx={{ fontSize: 40, color: colors.text.disabled }} />
					<div style={{ marginTop: "12px", fontSize: "14px", fontWeight: 600, color: colors.text.primary }}>
						Đăng nhập để xem thông báo
					</div>
					<div style={{ marginTop: "4px", fontSize: "13px", color: colors.text.secondary }}>
						Thông báo về đơn hàng và ưu đãi sẽ xuất hiện tại đây.
					</div>
					<Button
						type="primary"
						style={{ marginTop: "16px", borderRadius: "8px", background: colors.primary.main }}
						onClick={() => {
							setOpen(false);
							navigate("/login");
						}}
					>
						Đăng nhập
					</Button>
				</div>
			);
		}
		if (loading) {
			return (
				<div style={{ padding: "36px 0", display: "flex", justifyContent: "center" }}>
					<Spin size="small" />
				</div>
			);
		}
		if (items.length === 0) {
			return (
				<div style={{ padding: "32px 24px", textAlign: "center" }}>
					<NotificationsNoneIcon sx={{ fontSize: 40, color: colors.text.disabled }} />
					<div style={{ marginTop: "12px", fontSize: "14px", fontWeight: 600, color: colors.text.primary }}>
						Bạn chưa có thông báo nào
					</div>
					<div style={{ marginTop: "4px", fontSize: "13px", color: colors.text.secondary }}>
						Khi có cập nhật về đơn hàng, chúng sẽ hiển thị ở đây.
					</div>
					<Button
						type="primary"
						style={{ marginTop: "16px", borderRadius: "8px", background: colors.primary.main }}
						onClick={() => {
							setOpen(false);
							navigate("/", { state: { scrollToProducts: Date.now() } });
						}}
					>
						Khám phá sản phẩm
					</Button>
				</div>
			);
		}
		return (
			<div style={{ maxHeight: "380px", overflowY: "auto" }}>
				{items.map((item) => {
					const { Icon, color, bg } = iconForType(item.type);
					return (
						<div
							key={item.id}
							onClick={() => handleItemClick(item)}
							style={{
								display: "flex",
								gap: "12px",
								padding: "12px 16px",
								cursor: "pointer",
								background: item.isRead ? "transparent" : colors.primary.bg,
								borderBottom: `1px solid ${colors.divider}`,
							}}
						>
							<div
								style={{
									width: "38px",
									height: "38px",
									borderRadius: "10px",
									background: bg,
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									flexShrink: 0,
								}}
							>
								<Icon sx={{ fontSize: 19, color }} />
							</div>
							<div style={{ flex: 1, minWidth: 0 }}>
								<div
									style={{
										fontSize: "13.5px",
										fontWeight: item.isRead ? 500 : 600,
										color: colors.text.primary,
										lineHeight: 1.35,
									}}
								>
									{item.title}
								</div>
								<div
									style={{
										fontSize: "12.5px",
										color: colors.text.secondary,
										marginTop: "2px",
										lineHeight: 1.45,
										display: "-webkit-box",
										WebkitLineClamp: 2,
										WebkitBoxOrient: "vertical",
										overflow: "hidden",
									}}
								>
									{item.message}
								</div>
								<div style={{ fontSize: "11px", color: colors.text.tertiary, marginTop: "4px" }}>
									{timeAgo(item.createdAt)}
								</div>
							</div>
							<div
								style={{
									display: "flex",
									flexDirection: "column",
									alignItems: "center",
									gap: "2px",
									flexShrink: 0,
								}}
							>
								<button
									type="button"
									aria-label={`Xoá thông báo: ${item.title}`}
									title="Xoá thông báo"
									onClick={(e) => handleDelete(e, item)}
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										width: "28px",
										height: "28px",
										borderRadius: "8px",
										border: "none",
										background: "transparent",
										cursor: "pointer",
										color: colors.text.tertiary,
										padding: 0,
									}}
								>
									<DeleteOutlineIcon sx={{ fontSize: 17 }} />
								</button>
								{!item.isRead && (
									<div
										style={{
											width: "8px",
											height: "8px",
											borderRadius: "50%",
											background: colors.primary.main,
										}}
									/>
								)}
							</div>
						</div>
					);
				})}
			</div>
		);
	};

	const panel = (
		<div
			style={{
				width: "360px",
				maxWidth: "92vw",
				background: colors.background.paper,
				borderRadius: "16px",
				boxShadow: shadows.xl,
				overflow: "hidden",
			}}
		>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					padding: "14px 16px",
					borderBottom: `1px solid ${colors.divider}`,
				}}
			>
				<span style={{ fontSize: "15px", fontWeight: 600, color: colors.text.primary }}>Thông báo</span>
				{user && unreadCount > 0 && (
					<Button type="link" size="small" loading={markingAll} onClick={handleMarkAll} style={{ padding: 0, fontSize: "12.5px" }}>
						Đánh dấu tất cả đã đọc
					</Button>
				)}
			</div>
			{renderBody()}
		</div>
	);

	return (
		<Dropdown
			menu={{ items: [] }}
			placement="bottomRight"
			trigger={["click"]}
			open={open}
			onOpenChange={handleOpenChange}
			popupRender={() => panel}
		>
			<Badge count={unreadCount} size="small" offset={[-4, 4]} className="hide-on-mobile">
				<Button
					type="text"
					aria-label="Thông báo"
					icon={<NotificationsIcon sx={{ fontSize: 18 }} />}
					className="hdr-icon-btn"
					style={{
						height: "40px",
						width: "40px",
						borderRadius: "10px",
						background: colors.background.default,
						border: `1px solid ${colors.divider}`,
						color: colors.text.secondary,
					}}
				/>
			</Badge>
		</Dropdown>
	);
};

export default NotificationBell;
