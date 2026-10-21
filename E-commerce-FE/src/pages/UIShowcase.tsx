import React from "react";
import styled from "@emotion/styled";
import { Button, Card, Badge, LoadingSpinner, EmptyState } from "../components/ui";
import { Star, Favorite, ShoppingCart } from "@mui/icons-material";
import { tokens } from "../theme/tokens";

const DemoWrapper = styled.div`
	padding: 3rem 2rem;
	max-width: 1200px;
	margin: 0 auto;
`;

const Section = styled.section`
	margin-bottom: 4rem;

	h2 {
		font-size: 2rem;
		margin-bottom: 1rem;
		color: var(--text-primary);
	}

	p {
		color: var(--text-secondary);
		margin-bottom: 2rem;
	}
`;

const Grid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
	gap: 1.5rem;
	margin-bottom: 2rem;
`;

const FlexGroup = styled.div`
	display: flex;
	flex-wrap: wrap;
	gap: 1rem;
	margin-bottom: 2rem;
`;

const UIShowcase: React.FC = () => {
	return (
		<DemoWrapper>
			<h1
				style={{
					fontSize: "3rem",
					textAlign: "center",
					background: "var(--primary-gradient)",
					WebkitBackgroundClip: "text",
					WebkitTextFillColor: "transparent",
					backgroundClip: "text",
					marginBottom: "3rem",
				}}
			>
				🎨 UI Components Showcase
			</h1>

			{/* Buttons Section */}
			<Section>
				<h2>Buttons</h2>
				<p>Modern button components với nhiều variants và animations</p>

				<FlexGroup>
					<Button variant="primary">Primary Button</Button>
					<Button variant="secondary">Secondary Button</Button>
					<Button variant="outline">Outline Button</Button>
					<Button variant="ghost">Ghost Button</Button>
				</FlexGroup>

				<FlexGroup>
					<Button size="sm">Small Button</Button>
					<Button size="md">Medium Button</Button>
					<Button size="lg">Large Button</Button>
				</FlexGroup>

				<FlexGroup>
					<Button loading>Loading...</Button>
					<Button disabled>Disabled</Button>
				</FlexGroup>

				<Button fullWidth variant="primary" size="lg">
					Full Width Button
				</Button>
			</Section>

			{/* Cards Section */}
			<Section>
				<h2>Cards</h2>
				<p>Beautiful card components với hover effects</p>

				<Grid>
					<Card hover>
						<h3>Card với Hover</h3>
						<p>Card này sẽ nâng lên khi hover</p>
						<Button size="sm">Learn More</Button>
					</Card>

					<Card>
						<div style={{ fontSize: "3rem", marginBottom: "1rem" }}>🚀</div>
						<h3>Icon Card</h3>
						<p>Card với icon đẹp</p>
					</Card>

					<Card hover padding="2rem">
						<h3>Custom Padding</h3>
						<p>Card này có padding tùy chỉnh</p>
						<Badge variant="success">New</Badge>
					</Card>
				</Grid>
			</Section>

			{/* Badges Section */}
			<Section>
				<h2>Badges</h2>
				<p>Colorful badges cho nhiều trường hợp sử dụng</p>

				<FlexGroup>
					<Badge variant="default">Default</Badge>
					<Badge variant="success">Success</Badge>
					<Badge variant="warning">Warning</Badge>
					<Badge variant="error">Error</Badge>
					<Badge variant="info">Info</Badge>
				</FlexGroup>

				<FlexGroup>
					<Badge size="sm" variant="success">
						Small
					</Badge>
					<Badge size="md" variant="warning">
						Medium
					</Badge>
					<Badge size="lg" variant="error">
						Large
					</Badge>
				</FlexGroup>
			</Section>

			{/* Product Card Example */}
			<Section>
				<h2>Product Card Example</h2>
				<p>Ví dụ card sản phẩm sử dụng các components</p>

				<Grid>
					{[1, 2, 3].map((item) => (
						<Card hover key={item}>
							<div
								style={{
									width: "100%",
									height: "200px",
									background: "var(--surface)",
									borderRadius: "var(--radius-md)",
									marginBottom: "1rem",
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									fontSize: "3rem",
								}}
							>
								💻
							</div>

							<div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}>
								<Badge variant="success">New Arrival</Badge>
								<Badge variant="warning">-20%</Badge>
							</div>

							<h3 style={{ margin: "0 0 0.5rem 0" }}>MacBook Pro M3</h3>
							<p style={{ margin: "0 0 1rem 0", color: "var(--text-secondary)" }}>
								Powerful laptop for professionals
							</p>

							<div
								style={{
									display: "flex",
									alignItems: "center",
									gap: "0.5rem",
									marginBottom: "1rem",
								}}
							>
								<Star sx={{ color: tokens.colors.warning.main }} />
								<span style={{ fontWeight: 600 }}>4.8</span>
								<span style={{ color: "var(--text-secondary)" }}>(124 reviews)</span>
							</div>

							<div
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
								}}
							>
								<div>
									<div
										style={{
											fontSize: "1.5rem",
											fontWeight: 700,
											color: "var(--primary-main)",
										}}
									>
										$2,499
									</div>
									<div
										style={{
											fontSize: "0.875rem",
											textDecoration: "line-through",
											color: "var(--text-secondary)",
										}}
									>
										$2,999
									</div>
								</div>
								<div style={{ display: "flex", gap: "0.5rem" }}>
									<Button variant="ghost" size="sm">
										<Favorite />
									</Button>
									<Button size="sm">
										<ShoppingCart /> Add
									</Button>
								</div>
							</div>
						</Card>
					))}
				</Grid>
			</Section>

			{/* Loading State */}
			<Section>
				<h2>Loading State</h2>
				<p>Beautiful loading spinner</p>
				<Card>
					<LoadingSpinner text="Đang tải dữ liệu..." />
				</Card>
			</Section>

			{/* Empty State */}
			<Section>
				<h2>Empty States</h2>
				<p>Friendly empty state messages</p>

				<Grid>
					<EmptyState
						icon="🛒"
						title="Giỏ hàng trống"
						description="Bạn chưa có sản phẩm nào trong giỏ hàng"
						actionLabel="Tiếp tục mua sắm"
						onAction={() => alert("Navigate to shop")}
					/>

					<EmptyState icon="📦" title="Không có đơn hàng" description="Bạn chưa có đơn hàng nào" />

					<EmptyState
						icon="🔍"
						title="Không tìm thấy"
						description="Không tìm thấy kết quả phù hợp"
						actionLabel="Xóa bộ lọc"
						onAction={() => alert("Clear filters")}
					/>
				</Grid>
			</Section>

			{/* Colors */}
			<Section>
				<h2>Color Palette</h2>
				<p>Hệ thống màu sắc của ứng dụng</p>

				<div
					style={{
						display: "grid",
						gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
						gap: "1rem",
					}}
				>
					{[
						{ name: "Primary", color: "var(--primary-main)" },
						{ name: "Primary Light", color: "var(--primary-light)" },
						{ name: "Primary Dark", color: "var(--primary-dark)" },
						{ name: "Secondary", color: "var(--secondary-main)" },
						{ name: "Success", color: "var(--success)" },
						{ name: "Warning", color: "var(--warning)" },
						{ name: "Error", color: "var(--error)" },
						{ name: "Info", color: "var(--info)" },
					].map((item) => (
						<Card key={item.name} padding="1rem">
							<div
								style={{
									width: "100%",
									height: "60px",
									background: item.color,
									borderRadius: "var(--radius-md)",
									marginBottom: "0.5rem",
								}}
							/>
							<div style={{ fontSize: "0.875rem", fontWeight: 600 }}>{item.name}</div>
							<div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
								{item.color}
							</div>
						</Card>
					))}
				</div>
			</Section>
		</DemoWrapper>
	);
};

export default UIShowcase;
