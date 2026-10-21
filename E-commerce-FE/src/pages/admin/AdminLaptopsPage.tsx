import React, { useState } from "react";
import { Typography, Button, Alert, Modal, Spin, Card } from "antd";
import { Add } from "@mui/icons-material";
import AdminLayout from "../../components/admin/AdminLayout";
import LaptopTable from "../../components/admin/LaptopTable";
import ProductForm from "../../components/admin/ProductForm";
import { useLaptops } from "../../hooks/useLaptops";
import { Laptop } from "../../types";

const { Title } = Typography;

const AdminLaptopsPage: React.FC = () => {
	const [formDialogOpen, setFormDialogOpen] = useState(false);
	const [editingLaptop, setEditingLaptop] = useState<Laptop | null>(null);
	const { laptops, loading, error } = useLaptops({ limit: 50 });

	const handleCreateNew = () => {
		setEditingLaptop(null);
		setFormDialogOpen(true);
	};

	const handleEdit = (laptop: Laptop) => {
		setEditingLaptop(laptop);
		setFormDialogOpen(true);
	};

	const handleDelete = (id: string) => {
		// Laptop deletion is handled in LaptopTable component
		console.log("Deleted laptop:", id);
	};

	const handleCloseForm = () => {
		setFormDialogOpen(false);
		setEditingLaptop(null);
	};

	const handleRefresh = () => {
		// This will be handled by the useLaptops hook
		window.location.reload();
	};

	if (error) {
		return (
			<AdminLayout>
				<Alert message={error} type="error" showIcon />
			</AdminLayout>
		);
	}

	return (
		<AdminLayout>
			<div style={{ padding: "24px", background: "var(--surface)" }}>
				<div
					style={{
						display: "flex",
						justifyContent: "space-between",
						alignItems: "center",
						marginBottom: 24,
					}}
				>
					<Title level={2} style={{ margin: 0, color: "var(--primary-main)" }}>
						Quản lý Sản phẩm
					</Title>
					<Button
						type="primary"
						icon={<Add />}
						onClick={handleCreateNew}
						size="large"
						style={{ borderRadius: 8 }}
					>
						Thêm sản phẩm mới
					</Button>
				</div>

				{loading ? (
					<div
						style={{
							display: "flex",
							justifyContent: "center",
							alignItems: "center",
							padding: "60px 0",
						}}
					>
						<Spin size="large" />
					</div>
				) : (
					<Card
						style={{
							borderRadius: 12,
							boxShadow: "var(--shadow-md)",
							border: "none",
						}}
					>
						<LaptopTable
							laptops={laptops}
							onEdit={handleEdit}
							onDelete={handleDelete}
							onRefresh={handleRefresh}
						/>
					</Card>
				)}

				{/* Laptop Form Modal */}
				<Modal
					title={editingLaptop ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm mới"}
					open={formDialogOpen}
					onCancel={handleCloseForm}
					width={800}
					footer={null}
					destroyOnClose
				>
					<ProductForm laptop={editingLaptop} onSubmit={handleCloseForm} onCancel={handleCloseForm} />
				</Modal>
			</div>
		</AdminLayout>
	);
};

export default AdminLaptopsPage;
