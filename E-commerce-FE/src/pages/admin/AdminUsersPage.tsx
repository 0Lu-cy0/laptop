import React, { useState, useEffect, useCallback } from "react";
import { Table, Card, Input, Select, Button, Space, Tag, Avatar, Typography, message, Modal, Tooltip, Descriptions, Spin } from "antd";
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
import { getApiErrorMessage } from "../../utils/apiError";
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
				// A14: dùng tham số chuẩn của BE — status + search
				// (trước đây gửi accountStatus nên bộ lọc chết lặng).
				const params = {
					page,
					limit,
					...(filters.role && { role: filters.role }),
					...(filters.status && { status: filters.status }),
					...(filters.search && { search: filters.search }),
				};

				const response = await userService.getAllUsers(params);

				
				const responseData = (response as any).data || response;
				setUsers((responseData.users || []) as unknown as AdminUser[]);
				setPagination({
					current: page,
					pageSize: limit,
					total: responseData.total || 0,
				});
			} catch (error: any) {
				message.error(getApiErrorMessage(error, "Lỗi khi tải danh sách người dùng"));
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
			await userService.updateUserStatus(userId, newStatus);
			message.success(`Cập nhật trạng thái thành công: ${newStatus}`);
			fetchUsers(pagination.current, pagination.pageSize);
		} catch (error: any) {
			console.error("Error updating user status:", error);
			message.error(getApiErrorMessage(error, "Lỗi khi cập nhật trạng thái"));
		}
	};

	// ---- E6: xem chi tiết + sửa người dùng ----
	const [detailUser, setDetailUser] = useState<AdminUser | null>(null);
	const [detailExtra, setDetailExtra] = useState<any>(null);
	const [detailLoading, setDetailLoading] = useState(false);
	const [editUser, setEditUser] = useState<AdminUser | null>(null);
	const [editStatus, setEditStatus] = useState<string>("active");
	const [editRole, setEditRole] = useState<string>("user");
	const [editSaving, setEditSaving] = useState(false);

	const openDetail = async (record: AdminUser) => {
		setDetailUser(record);
		setDetailExtra(null);
		setDetailLoading(true);
		try {
			const extra = await userService.getUserById(record.id);
			setDetailExtra(extra);
		} catch (error: any) {
			message.error(getApiErrorMessage(error, "Không tải được chi tiết người dùng"));
		} finally {
			setDetailLoading(false);
		}
	};

	const openEdit = (record: AdminUser) => {
		setEditUser(record);
		setEditStatus(record.accountStatus);
		setEditRole(record.role);
	};

	const handleEditSave = async () => {
		if (!editUser) return;
		setEditSaving(true);
		try {
			await userService.updateUserStatus(editUser.id, editStatus);
			if (editRole !== editUser.role) {
				await userService.updateUserRole(editUser.id, editRole);
			}
			message.success("Cập nhật người dùng thành công");
			setEditUser(null);
			fetchUsers(pagination.current, pagination.pageSize);
		} catch (error: any) {
			message.error(getApiErrorMessage(error, "Lỗi khi cập nhật người dùng"));
		} finally {
			setEditSaving(false);
		}
	};

	
	
	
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
		if (role === "admin") return "Quản trị viên";
		if (role === "shop_owner") return "Chủ cửa hàng";
		return "Người dùng";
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
						<Button
							type="text"
							icon={<VisibilityIcon fontSize="small" />}
							size="small"
							aria-label={`Xem chi tiết ${record.fullName || record.userName}`}
							onClick={() => openDetail(record)}
						/>
					</Tooltip>
					<Tooltip title="Chỉnh sửa">
						<Button
							type="text"
							icon={<EditIcon fontSize="small" />}
							size="small"
							aria-label={`Chỉnh sửa ${record.fullName || record.userName}`}
							onClick={() => openEdit(record)}
						/>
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

					<Modal
						title="Chi tiết người dùng"
						open={!!detailUser}
						onCancel={() => setDetailUser(null)}
						footer={
							<Button onClick={() => setDetailUser(null)} style={{ borderRadius: radius.md }}>
								Đóng
							</Button>
						}
						width={560}
					>
						{detailLoading ? (
							<div style={{ textAlign: "center", padding: "32px 0" }}>
								<Spin />
							</div>
						) : detailUser ? (
							<Descriptions column={1} bordered size="small">
								<Descriptions.Item label="Họ và tên">
									{detailExtra?.fullName || detailUser.fullName || detailUser.userName}
								</Descriptions.Item>
								<Descriptions.Item label="Tên đăng nhập">
									{detailExtra?.userName || detailUser.userName}
								</Descriptions.Item>
								<Descriptions.Item label="Email">
									{detailExtra?.email || detailUser.email}
								</Descriptions.Item>
								<Descriptions.Item label="Số điện thoại">
									{detailExtra?.phoneNumber || detailUser.phoneNumber || "Chưa cập nhật"}
								</Descriptions.Item>
								<Descriptions.Item label="Giới tính">
									{detailExtra?.gender === "MALE"
										? "Nam"
										: detailExtra?.gender === "FEMALE"
											? "Nữ"
											: "Chưa cập nhật"}
								</Descriptions.Item>
								<Descriptions.Item label="Vai trò">{getRoleText(detailUser.role)}</Descriptions.Item>
								<Descriptions.Item label="Trạng thái">
									{getStatusText(detailUser.accountStatus)}
								</Descriptions.Item>
								<Descriptions.Item label="Ngày tạo">
									{new Date(detailUser.createdAt).toLocaleString("vi-VN")}
								</Descriptions.Item>
							</Descriptions>
						) : null}
					</Modal>

					<Modal
						title="Chỉnh sửa người dùng"
						open={!!editUser}
						onCancel={() => !editSaving && setEditUser(null)}
						footer={
							<Space>
								<Button onClick={() => setEditUser(null)} disabled={editSaving} style={{ borderRadius: radius.md }}>
									Hủy
								</Button>
								<Button
									type="primary"
									loading={editSaving}
									onClick={handleEditSave}
									style={{ borderRadius: radius.md }}
								>
									Lưu thay đổi
								</Button>
							</Space>
						}
						width={480}
					>
						{editUser && (
							<div>
								<div style={{ marginBottom: "16px", display: "flex", alignItems: "center", gap: "12px" }}>
									<Avatar size={44} src={editUser.avatar} icon={!editUser.avatar && <PersonIcon />} />
									<div>
										<div style={{ fontWeight: typography.fontWeight.medium }}>
											{editUser.fullName || editUser.userName}
										</div>
										<div style={{ fontSize: "12px", color: colors.text.secondary }}>{editUser.email}</div>
									</div>
								</div>
								<div style={{ marginBottom: "16px" }}>
									<div style={{ marginBottom: "6px", fontWeight: typography.fontWeight.medium }}>
										Vai trò
									</div>
									<Select
										value={editRole}
										onChange={(value) => setEditRole(value)}
										style={{ width: "100%" }}
										aria-label="Vai trò"
									>
										<Option value="admin">Quản trị viên</Option>
										<Option value="user">Người dùng</Option>
										<Option value="shop_owner">Chủ cửa hàng</Option>
									</Select>
									<div style={{ marginTop: "6px", fontSize: "12px", color: colors.text.secondary }}>
										Quyền mới có hiệu lực sau khi người dùng đăng nhập lại.
									</div>
								</div>
								<div>
									<div style={{ marginBottom: "6px", fontWeight: typography.fontWeight.medium }}>
										Trạng thái tài khoản
									</div>
									<Select
										value={editStatus}
										onChange={(value) => setEditStatus(value)}
										style={{ width: "100%" }}
										aria-label="Trạng thái tài khoản"
									>
										<Option value="active">Hoạt động</Option>
										<Option value="inactive">Không hoạt động</Option>
										<Option value="blocked">Bị chặn</Option>
										<Option value="pending">Chờ duyệt</Option>
									</Select>
								</div>
							</div>
						)}
					</Modal>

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
