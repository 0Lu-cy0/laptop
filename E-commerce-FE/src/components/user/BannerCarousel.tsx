import React from "react";
import { Carousel, Spin, Typography } from "antd";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowForward, LaptopMac } from "@mui/icons-material";
import { useActiveBanners } from "../../hooks/useBanners";
import styled from "@emotion/styled";
import { tokens } from "../../theme/tokens";

const { Title, Text } = Typography;

/** Suy biến thể trong suốt từ một token màu hex — giữ tokens.ts là nguồn màu duy nhất. */
const withAlpha = (hex: string, alpha: number): string => {
	const h = hex.replace("#", "");
	const r = parseInt(h.substring(0, 2), 16);
	const g = parseInt(h.substring(2, 4), 16);
	const b = parseInt(h.substring(4, 6), 16);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const BannerOverlay = styled.div`
	position: absolute;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background: linear-gradient(
		135deg,
		${withAlpha(tokens.colors.primary.main, 0.8)} 0%,
		${withAlpha(tokens.colors.primary.dark, 0.74)} 50%,
		${withAlpha(tokens.colors.secondary.main, 0.62)} 100%
	);
	display: flex;
	align-items: center;
	justify-content: center;
	backdrop-filter: blur(1px);
`;

const BannerCarousel: React.FC = () => {
	const { banners, loading, error } = useActiveBanners();
	const shouldReduceMotion = useReducedMotion();
	const duration = (seconds: number) => (shouldReduceMotion ? 0 : seconds);

	// Debug logging
	console.log("BannerCarousel - banners:", banners);
	console.log("BannerCarousel - loading:", loading);
	console.log("BannerCarousel - error:", error);

	if (loading) {
		return (
			<div
				style={{
					height: "500px",
					background: tokens.gradients.primary,
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					position: "relative",
					overflow: "hidden",
				}}
			>
				<motion.div
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					transition={{ duration: duration(0.3) }}
					style={{ textAlign: "center", zIndex: 1 }}
				>
					<Spin size="large" />
					<div
						style={{
							marginTop: "24px",
							color: tokens.colors.common.white,
							fontSize: "16px",
							fontWeight: tokens.typography.fontWeight.medium,
						}}
					>
						Đang tải banner...
					</div>
				</motion.div>
			</div>
		);
	}

	if (error || banners.length === 0) {
		return (
			<div
				style={{
					height: "480px",
					background: `linear-gradient(135deg, ${tokens.colors.primary.main} 0%, ${tokens.colors.primary.dark} 50%, ${tokens.colors.secondary.main} 100%)`,
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					color: tokens.colors.common.white,
					textAlign: "center",
					position: "relative",
					overflow: "hidden",
				}}
			>
				<motion.div
					initial={{ opacity: 0, y: 30 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ duration: duration(0.8) }}
					style={{ zIndex: 1, padding: "0 32px", maxWidth: "1200px" }}
				>
					<motion.div
						animate={shouldReduceMotion ? undefined : { scale: [1, 1.05, 1] }}
						transition={
							shouldReduceMotion
								? { duration: 0 }
								: { duration: 4, repeat: Infinity, ease: "easeInOut" }
						}
						style={{ marginBottom: "28px" }}
					>
						<LaptopMac sx={{ fontSize: 72, color: tokens.colors.common.white }} aria-hidden />
					</motion.div>
					<Title
						level={1}
						style={{
							color: tokens.colors.common.white,
							marginBottom: "20px",
							fontSize: "3.2rem",
							fontWeight: tokens.typography.fontWeight.bold,
							textShadow: `0 4px 24px ${withAlpha(tokens.colors.common.black, 0.25)}`,
							letterSpacing: "-0.02em",
						}}
					>
						TechStore Premium
					</Title>
					<Text
						style={{
							color: withAlpha(tokens.colors.common.white, 0.92),
							fontSize: "18px",
							fontWeight: tokens.typography.fontWeight.regular,
							display: "block",
							maxWidth: "560px",
							margin: "0 auto 32px",
							lineHeight: "1.7",
						}}
					>
						Khám phá bộ sưu tập laptop cao cấp với công nghệ tiên tiến nhất
					</Text>
					<motion.a
						href="#products"
						whileHover={shouldReduceMotion ? undefined : { scale: 1.05, y: -2 }}
						whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
						style={{
							display: "inline-flex",
							alignItems: "center",
							gap: "10px",
							padding: "14px 36px",
							background: withAlpha(tokens.colors.common.white, 0.97),
							color: tokens.colors.primary.main,
							borderRadius: `${tokens.radius.lg}px`,
							fontSize: "16px",
							fontWeight: tokens.typography.fontWeight.semiBold,
							textDecoration: "none",
							boxShadow: tokens.shadows.lg,
							transition: `all ${tokens.transitions.css.normal}`,
						}}
					>
						Khám phá ngay
						<ArrowForward sx={{ fontSize: 18 }} aria-hidden />
					</motion.a>
				</motion.div>

				{/* Decorative Elements */}
				<motion.div
					animate={
						shouldReduceMotion ? undefined : { x: [0, 30, 0], y: [0, -20, 0] }
					}
					transition={
						shouldReduceMotion
							? { duration: 0 }
							: { duration: 8, repeat: Infinity, ease: "easeInOut" }
					}
					style={{
						position: "absolute",
						top: "-20%",
						right: "-5%",
						width: "500px",
						height: "500px",
						borderRadius: `${tokens.radius.full}px`,
						background: withAlpha(tokens.colors.common.white, 0.12),
						filter: "blur(60px)",
					}}
				/>
				<motion.div
					animate={
						shouldReduceMotion ? undefined : { x: [0, -30, 0], y: [0, 20, 0] }
					}
					transition={
						shouldReduceMotion
							? { duration: 0 }
							: { duration: 10, repeat: Infinity, ease: "easeInOut" }
					}
					style={{
						position: "absolute",
						bottom: "-20%",
						left: "-5%",
						width: "450px",
						height: "450px",
						borderRadius: `${tokens.radius.full}px`,
						background: withAlpha(tokens.colors.common.white, 0.1),
						filter: "blur(60px)",
					}}
				/>
			</div>
		);
	}

	// Sort banners by sortOrder
	const sortedBanners = [...banners].sort((a, b) => a.sortOrder - b.sortOrder);

	return (
		<div style={{ position: "relative", height: "480px", overflow: "hidden" }}>
			<Carousel
				autoplay={!shouldReduceMotion}
				autoplaySpeed={5000}
				dots={true}
				effect="fade"
				style={{ height: "100%" }}
				dotPosition="bottom"
			>
				{sortedBanners.map((banner) => (
					<div key={banner.id}>
						<div
							style={{
								height: "480px",
								position: "relative",
								overflow: "hidden",
							}}
						>
							{/* Background Image */}
							<div
								className="banner-bg-image"
								style={{
									position: "absolute",
									top: 0,
									left: 0,
									right: 0,
									bottom: 0,
									backgroundImage: `url(${banner.imageUrl})`,
									backgroundSize: "cover",
									backgroundPosition: "center",
								}}
							/>

							{/* Gradient Overlay */}
							<BannerOverlay>
								<motion.div
									initial={{ opacity: 0, y: 50 }}
									animate={{ opacity: 1, y: 0 }}
									transition={{ duration: duration(0.8), delay: duration(0.2) }}
									style={{
										maxWidth: "900px",
										padding: "0 32px",
										zIndex: 2,
										textAlign: "center",
									}}
								>
									<motion.div
										initial={{ scale: 0.8 }}
										animate={{ scale: 1 }}
										transition={{
											duration: duration(1),
											delay: duration(0.4),
											type: "spring",
											stiffness: 100,
										}}
									>
										<Title
											level={1}
											style={{
												color: tokens.colors.common.white,
												fontSize: "3.5rem",
												fontWeight: tokens.typography.fontWeight.bold,
												textShadow: `0 4px 24px ${withAlpha(tokens.colors.common.black, 0.3)}`,
												marginBottom: "28px",
												lineHeight: "1.15",
												letterSpacing: "-0.02em",
											}}
										>
											{banner.title}
										</Title>
									</motion.div>

									<motion.a
										href="#products"
										initial={{ opacity: 0, y: 10 }}
										animate={{ opacity: 1, y: 0 }}
										transition={{ duration: duration(0.6), delay: duration(0.6) }}
										whileHover={shouldReduceMotion ? undefined : { scale: 1.05, y: -2 }}
										whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
										style={{
											display: "inline-flex",
											alignItems: "center",
											gap: "10px",
											padding: "14px 36px",
											marginTop: "8px",
											background: withAlpha(tokens.colors.common.white, 0.97),
											color: tokens.colors.primary.main,
											borderRadius: `${tokens.radius.lg}px`,
											fontSize: "16px",
											fontWeight: tokens.typography.fontWeight.semiBold,
											textDecoration: "none",
											boxShadow: tokens.shadows.lg,
											transition: `all ${tokens.transitions.css.normal}`,
										}}
									>
										Khám phá ngay
										<ArrowForward sx={{ fontSize: 18 }} aria-hidden />
									</motion.a>
								</motion.div>
							</BannerOverlay>

							{/* Decorative gradient bottom */}
							<div
								style={{
									position: "absolute",
									bottom: 0,
									left: 0,
									right: 0,
									height: "150px",
									background: `linear-gradient(to top, ${withAlpha(tokens.colors.common.black, 0.4)} 0%, transparent 100%)`,
									pointerEvents: "none",
								}}
							/>
						</div>
					</div>
				))}
			</Carousel>

			<style>
				{`
					.banner-bg-image {
						animation: ${shouldReduceMotion ? "none" : "zoomEffect 10s ease-in-out infinite"};
					}

					@keyframes zoomEffect {
						0%, 100% {
							transform: scale(1.05);
						}
						50% {
							transform: scale(1.12);
						}
					}

					@media (prefers-reduced-motion: reduce) {
						.banner-bg-image {
							animation: none;
							transform: none;
						}
					}
					
					.ant-carousel .slick-dots {
						bottom: 30px;
					}
					
					.ant-carousel .slick-dots li button {
						background: ${withAlpha(tokens.colors.common.white, 0.5)};
						height: 4px;
						border-radius: 2px;
					}
					
					.ant-carousel .slick-dots li.slick-active button {
						background: ${tokens.colors.common.white};
						width: 32px;
					}
				`}
			</style>
		</div>
	);
};

export default BannerCarousel;
