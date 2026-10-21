import React, { useState, useEffect, useCallback } from "react";
import { Table, Card, Input, Select, Button, Space, Tag, Avatar, Typography, message, Modal, Tooltip } from "antd";
import {
	Person as PersonIcon,
	Search as SearchIcon,
	Refresh as RefreshIcon,
	Visibility as VisibilityIcon,
	Edit as EditIcon,
	PauseCircleOutline as PauseCircleOutlineIcon,
	Block as BlockIcon,
	CheckCircle as CheckCircleIcon,
	People as PeopleIcon,
	AdminPanelSettings as AdminPanelSettingsIcon,
} from "@mui/icons-material";
import AdminLayout from "../../components/admin/AdminLayout";
import { userService } from "../../services/userService";
import { colors, gradients, radius, shadows, typography } from "../../theme/tokens";

const { Title } = Typography;
const { Option } = Select;

interface AdminUser {
	id: string;
	userName: string;
	email: string;
	phoneNumber: string | null;
	fullName: string;
	avatar: string | null;
	accountStatus: string;
	role: string;
	createdAt: string;
	updatedAt: string;
}

const AdminUsersPage: React.FC = () => {
	const [users, setUsers] = useState<AdminUser[]>([]);
	const [loading, setLoading] = useState(false);
	const [pagination, setPagination] = useState({
		current: 1,
		pageSize: 10,
		total: 0,
	});
	const [filters, setFilters] = useState({
		search: "",
		role: "",
		status: "",
	});

	const fetchUsers = useCallback(
		async (page = 1, limit = 10) => {
			setLoading(true);
			try {
				const params = {
					page,
					limit,
					...(filters.role && { role: filters.role }),
					...(filters.status && { accountStatus: filters.status }),
					...(filters.search && { search: filters.search }),
				};

				const response = await userService.getAllUsers(params);
				console.log("API Response:", response);

				// Gọi trực tiếp từ response data thực tế
				const responseData = (response as any).data || response;
				setUsers((responseData.users || []) as unknown as AdminUser[]);
				setPagination({
					current: page,
					pageSize: limit,
					total: responseData.total || 0,
				});
			} catch (error: any) {
				message.error(error.message || "Lỗi khi tải danh sách người dùng");
			} finally {
				setLoading(false);
			}
		},
		[filters],
	);

	useEffect(() => {
		const timeoutId = setTimeout(() => {
			fetchUsers();
		}, 300);

		return () => clearTimeout(timeoutId);
	}, [fetchUsers]);

	const handleStatusChange = async (userId: string, newStatus: string) => {
		try {
			console.log(`Updating user ${userId} to status: ${newStatus}`);
			await userService.updateUserStatus(userId, newStatus);
			message.success(`Cập nhật trạng thái thành công: ${newStatus}`);
			fetchUsers(pagination.current, pagination.pageSize);
		} catch (error: any) {
			console.error("Error updating user status:", error);
			message.error(error.message || "Lỗi khi cập nhật trạng thái");
		}
	};

	// Badge trang thai tai khoan: chi 3 token trang thai success/warning/error
	// (+ trung tinh cho trang thai la). Chu luon la bac `dark` tren nen tint `bg`
	// kem icon + nhan chu — khong bao gio chi dung mau (quy tac du an).
	const getStatusStyle = (status: string): React.CSSProperties => {
		switch (status) {
			case "active":
				return {
					backgroundColor: colors.success.bg,
					color: colors.success.dark,
					borderColor: colors.success.main,
				};
			case "inactive":
				return {
					backgroundColor: colors.warning.bg,
					color: colors.warning.dark,
					borderColor: colors.warning.main,
				};
			case "blocked":
				return {
					backgroundColor: colors.error.bg,
					color: colors.error.dark,
					borderColor: colors.error.main,
				};
			default:
				return {
					backgroundColor: colors.surface.variant,
					color: colors.text.secondary,
					borderColor: colors.divider,
				};
		}
	};

	const getStatusIcon = (status: string) => {
		const iconStyle = { fontSize: 14 } as const;
		switch (status) {
			case "active":
				return <CheckCircleIcon style={iconStyle} />;
			case "inactive":
				return <PauseCircleOutlineIcon style={iconStyle} />;
			case "blocked":
				return <BlockIcon style={iconStyle} />;
			default:
				return <PersonIcon style={iconStyle} />;
		}
	};

	const getStatusText = (status: string) => {
		switch (status) {
			case "active":
				return "Hoạt động";
			case "inactive":
				return "Không hoạt động";
			case "blocked":
				return "Bị chặn";
			default:
				return status;
		}
	};

	// Vai tro: admin = secondary, nguoi dung = primary (token, khong dung
	// mau preset purple/blue cua antd). Kem icon + nhan chu nhu trang thai.
	const getRoleStyle = (role: string): React.CSSProperties =>
		role === "admin"
			? {
					backgroundColor: colors.secondary.bg,
					color: colors.secondary.dark,
					borderColor: colors.secondary.main,
				}
			: {
					backgroundColor: colors.primary.bg,
					color: colors.primary.dark,
					borderColor: colors.primary.main,
				};

	const getRoleIcon = (role: string) =>
		role === "admin" ? (
			<AdminPanelSettingsIcon style={{ fontSize: 14 }} />
		) : (
			<PersonIcon style={{ fontSize: 14 }} />
		);

	const getRoleText = (role: string) => {
		return role === "admin" ? "Quản trị viên" : "Người dùng";
	};

	const columns = [
		{
			title: "Người dùng",
			key: "user",
			render: (record: AdminUser) => (
				<div style={{ display: "flex", alignItems: "center" }}>
					<Avatar
						size={40}
						src={record.avatar}
						icon={!record.avatar && <PersonIcon />}
						style={{
							background: record.avatar
								? "transparent"
								: gradients.primary,
							marginRight: "12px",
						}}
					/>
					<div>
						<div style={{ fontWeight: typography.fontWeight.medium, fontSize: "14px" }}>
							{record.fullName || record.userName}
						</div>
						<div style={{ fontSize: "12px", color: colors.text.secondary }}>{record.email}</div>
					</div>
				</div>
			),
		},
		{
			title: "Vai trò",
			dataIndex: "role",
			key: "role",
			render: (role: string) => (
				<Tag
					icon={getRoleIcon(role)}
					style={{ ...getRoleStyle(role), fontWeight: typography.fontWeight.medium }}
				>
					{getRoleText(role)}
				</Tag>
			),
		},
		{
			title: "Trạng thái",
			dataIndex: "accountStatus",
			key: "accountStatus",
			render: (status: string) => (
				<Tag
					icon={getStatusIcon(status)}
					style={{ ...getStatusStyle(status), fontWeight: typography.fontWeight.medium }}
				>
					{getStatusText(status)}
				</Tag>
			),
		},
		{
			title: "Ngày tạo",
			dataIndex: "createdAt",
			key: "createdAt",
			render: (date: string) => new Date(date).toLocaleDateString("vi-VN"),
		},
		{
			title: "Thao tác",
			key: "actions",
			render: (record: AdminUser) => (
				<Space size="small">
					<Tooltip title="Xem chi tiết">
						<Button type="text" icon={<VisibilityIcon fontSize="small" />} size="small" />
					</Tooltip>
					<Tooltip title="Chỉnh sửa">
						<Button type="text" icon={<EditIcon fontSize="small" />} size="small" />
					</Tooltip>
					{record.accountStatus === "active" ? (
						<>
							<Tooltip title="Tạm ngưng người dùng">
								<Button
									type="text"
									icon={<PauseCircleOutlineIcon fontSize="small" />}
									size="small"
									onClick={() => {
										Modal.confirm({
											title: "Tạm ngưng người dùng",
											content: "Bạn có chắc chắn muốn tạm ngưng người dùng này?",
											onOk: () => handleStatusChange(record.id, "inactive"),
										});
									}}
									style={{ color: colors.warning.main }}
								/>
							</Tooltip>
							<Tooltip title="Chặn người dùng">
								<Button
									type="text"
									icon={<BlockIcon fontSize="small" />}
									size="small"
									onClick={() => {
										Modal.confirm({
											title: "Chặn người dùng",
											content: "Bạn có chắc chắn muốn chặn người dùng này?",
											onOk: () => handleStatusChange(record.id, "blocked"),
										});
									}}
									style={{ color: colors.error.main }}
								/>
							</Tooltip>
						</>
					) : (
						<Tooltip title="Kích hoạt người dùng">
							<Button
								type="text"
								icon={<CheckCircleIcon fontSize="small" />}
								size="small"
								onClick={() => handleStatusChange(record.id, "active")}
								style={{ color: colors.success.main }}
							/>
						</Tooltip>
					)}
				</Space>
			),
		},
	];

	return (
		<AdminLayout>
			<div style={{ padding: "24px" }}>
				<Card
					style={{
						borderRadius: radius.xl,
						boxShadow: shadows.lg,
						marginBottom: "24px",
					}}
				>
					<div
						style={{
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							marginBottom: "24px",
						}}
					>
						<div>
							<Title level={3} style={{ margin: 0, color: colors.text.primary }}>
								<PeopleIcon style={{ color: colors.primary.main, verticalAlign: "middle", marginRight: "8px" }} /> Quản lý người dùng
							</Title>
							<div style={{ color: colors.text.secondary, marginTop: "4px" }}>
								Tổng cộng {pagination.total} người dùng
							</div>
						</div>
						<Button
							type="primary"
							icon={<RefreshIcon fontSize="small" />}
							onClick={() => fetchUsers(pagination.current, pagination.pageSize)}
							style={{ borderRadius: radius.md }}
						>
							Làm mới
						</Button>
					</div>

					{/* Filters */}
					<div
						style={{
							display: "flex",
							gap: "16px",
							marginBottom: "24px",
							flexWrap: "wrap",
						}}
					>
						<Input
							placeholder="Tìm kiếm theo email..."
							prefix={<SearchIcon fontSize="small" />}
							value={filters.search}
							onChange={(e) => setFilters({ ...filters, search: e.target.value })}
							style={{ minWidth: "200px", borderRadius: radius.md }}
						/>
						<Select
							placeholder="Vai trò"
							value={filters.role}
							onChange={(value) => setFilters({ ...filters, role: value })}
							style={{ minWidth: "150px" }}
							allowClear
						>
							<Option value="admin">Quản trị viên</Option>
							<Option value="user">Người dùng</Option>
						</Select>
						<Select
							placeholder="Trạng thái"
							value={filters.status}
							onChange={(value) => setFilters({ ...filters, status: value })}
							style={{ minWidth: "150px" }}
							allowClear
						>
							<Option value="active">Hoạt động</Option>
							<Option value="inactive">Không hoạt động</Option>
							<Option value="blocked">Bị chặn</Option>
						</Select>
					</div>

					{/* Table */}
					<Table
						columns={columns}
						dataSource={users}
						rowKey="id"
						loading={loading}
						pagination={{
							current: pagination.current,
							pageSize: pagination.pageSize,
							total: pagination.total,
							showSizeChanger: true,
							showQuickJumper: true,
							showTotal: (total, range) => `${range[0]}-${range[1]} trên ${total} người dùng`,
							onChange: (page, size) => {
								fetchUsers(page, size);
							},
						}}
						style={{
							borderRadius: radius.lg,
							overflow: "hidden",
						}}
					/>
				</Card>
			</div>
		</AdminLayout>
	);
};

export default AdminUsersPage;
