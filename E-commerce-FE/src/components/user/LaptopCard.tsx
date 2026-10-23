import React, { useState } from "react";
import { Card, Tag, Rate, Button, Space, Typography } from "antd";
import { motion, useReducedMotion } from "framer-motion";
import { Favorite, FavoriteBorder, Visibility, ShoppingCart } from "@mui/icons-material";
import { Product } from "../../types";
import { useCart } from "../../contexts/CartContext";
import { useAuth } from "../../contexts/AuthContext";
import { useWishlist } from "../../contexts/WishlistContext";
import { useNavigate } from "react-router-dom";
import styled from "@emotion/styled";
import { tokens } from "../../theme/tokens";

const { Text } = Typography;
const { Meta } = Card;


const withAlpha = (hex: string, alpha: number): string => {
	const h = hex.replace("#", "");
	const r = parseInt(h.substring(0, 2), 16);
	const g = parseInt(h.substring(2, 4), 16);
	const b = parseInt(h.substring(4, 6), 16);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const StyledCard = styled(motion.div)`
	height: 100%;
	border-radius: ${tokens.radius.xl}px;
	overflow: hidden;
	background: ${tokens.colors.background.paper};
	box-shadow: ${tokens.shadows.md};
	border: 1px solid ${tokens.colors.divider};
	transition: box-shadow ${tokens.transitions.css.normal}, border-color ${tokens.transitions.css.normal};
	cursor: pointer;

	&:hover {
		box-shadow: ${tokens.shadows.xl};
		border-color: ${withAlpha(tokens.colors.primary.main, 0.35)};
	}

	@media (prefers-reduced-motion: reduce) {
		transition: none;
	}
`;

const ImageWrapper = styled.div`
	position: relative;
	height: 240px;
	background: ${tokens.colors.surface.variant};
	overflow: hidden;

	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform ${tokens.transitions.css.slow};
	}

	&:hover img {
		transform: scale(1.08);
	}

	@media (prefers-reduced-motion: reduce) {
		img {
			transition: none;
		}

		&:hover img {
			transform: none;
		}
	}
`;

const ActionButton = styled(motion.button)`
	background: ${withAlpha(tokens.colors.common.white, 0.95)};
	backdrop-filter: blur(10px);
	border: none;
	border-radius: ${tokens.radius.lg}px;
	width: 44px;
	height: 44px;
	display: flex;
	align-items: center;
	justify-content: center;
	cursor: pointer;
	transition: all ${tokens.transitions.css.normal};
	box-shadow: ${tokens.shadows.md};

	&:hover {
		transform: translateY(-2px);
		box-shadow: ${tokens.shadows.lg};
	}

	&:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	@media (prefers-reduced-motion: reduce) {
		transition: none;

		&:hover {
			transform: none;
		}
	}
`;

const PrimaryButton = styled(motion.button)`
	background: ${tokens.colors.primary.main};
	color: ${tokens.colors.primary.contrastText};
	border: none;
	border-radius: ${tokens.radius.lg}px;
	padding: 14px 28px;
	font-size: 15px;
	font-weight: ${tokens.typography.fontWeight.semiBold};
	cursor: pointer;
	transition: all ${tokens.transitions.css.normal};
	box-shadow: ${tokens.shadows.md};
	display: flex;
	align-items: center;
	gap: 8px;
	width: 100%;
	justify-content: center;

	&:hover {
		background: ${tokens.colors.primary.hover};
		transform: translateY(-2px);
		box-shadow: ${tokens.shadows.lg};
	}

	&:disabled {
		background: ${tokens.colors.surface.variant};
		color: ${tokens.colors.text.disabled};
		cursor: not-allowed;
		box-shadow: none;
		transform: none;
	}

	@media (prefers-reduced-motion: reduce) {
		transition: none;

		&:hover {
			transform: none;
		}
	}
`;

interface LaptopCardProps {
	laptop: Product;
	onViewDetail?: (laptop: Product) => void;
}

const LaptopCard: React.FC<LaptopCardProps> = ({ laptop, onViewDetail }) => {
	const { addToCart } = useCart();
	const { user } = useAuth();
	const { isWished, toggle } = useWishlist();
	const navigate = useNavigate();
	const shouldReduceMotion = useReducedMotion();
	const [wishOptimistic, setWishOptimistic] = useState<boolean | null>(null);
	const [wishBusy, setWishBusy] = useState(false);
	const wished = wishOptimistic ?? isWished(laptop.id);

	const formatPrice = (price: string | number) => {
		const numPrice = typeof price === "string" ? parseFloat(price) : price;
		return new Intl.NumberFormat("vi-VN", {
			style: "currency",
			currency: "VND",
		}).format(numPrice);
	};

	const handleAddToCart = async (e: React.MouseEvent) => {
		e.stopPropagation();
		await addToCart(laptop.id, 1);
	};

	const handleToggleWish = async (e: React.MouseEvent) => {
		e.stopPropagation();
		if (!user) {
			navigate("/login");
			return;
		}
		if (wishBusy) return;
		setWishBusy(true);
		setWishOptimistic(!wished);
		try {
			await toggle(laptop.id);
		} finally {
			setWishBusy(false);
			setWishOptimistic(null);
		}
	};

	const handleViewDetail = () => {
		if (onViewDetail) {
			onViewDetail(laptop);
		} else {
			navigate(`/products/${laptop.id}`);
		}
	};

	const originalPrice = laptop.price ? parseFloat(laptop.price) : 0;
	const discountPrice = laptop.discountPrice ? parseFloat(laptop.discountPrice) : 0;
	const discountPercentage =
		laptop.discountPrice && originalPrice > discountPrice
			? Math.round(((originalPrice - discountPrice) / originalPrice) * 100)
			: 0;

	return (
		<StyledCard
			whileHover={shouldReduceMotion ? undefined : { y: -6 }}
			transition={{ duration: shouldReduceMotion ? 0 : 0.3 }}
			onClick={handleViewDetail}
		>
			<ImageWrapper>
				<img alt={laptop.name} src={laptop.thumbnailImage || "/images/laptop-placeholder.jpg"} />

				{discountPercentage > 0 && (
					<motion.div
						initial={{ scale: 0 }}
						animate={{ scale: 1 }}
						transition={{ duration: shouldReduceMotion ? 0 : 0.3 }}
						style={{
							position: "absolute",
							top: "16px",
							left: "16px",
						}}
					>
						<Tag
							style={{
								fontSize: "13px",
								fontWeight: tokens.typography.fontWeight.bold,
								borderRadius: `${tokens.radius.lg}px`,
								border: "none",
								background: tokens.colors.error.main,
								color: tokens.colors.error.contrastText,
								padding: "6px 14px",
								boxShadow: tokens.shadows.md,
							}}
						>
							-{discountPercentage}%
						</Tag>
					</motion.div>
				)}

				{laptop.stock > 0 && laptop.stock <= 5 && (
					<Tag
						style={{
							position: "absolute",
							top: "16px",
							right: "16px",
							fontSize: "12px",
							fontWeight: tokens.typography.fontWeight.semiBold,
							borderRadius: `${tokens.radius.lg}px`,
							border: "none",
							background: tokens.colors.warning.main,
							color: tokens.colors.warning.contrastText,
							padding: "6px 12px",
							boxShadow: tokens.shadows.md,
						}}
					>
						Còn {laptop.stock}
					</Tag>
				)}

				<div
					style={{
						position: "absolute",
						top: "16px",
						right: "16px",
						display: "flex",
						gap: "8px",
						opacity: wished ? 1 : 0,
						transition: `opacity ${tokens.transitions.css.normal}`,
					}}
					className="quick-actions"
				>
					<ActionButton
						whileHover={shouldReduceMotion ? undefined : { scale: 1.1 }}
						whileTap={shouldReduceMotion ? undefined : { scale: 0.95 }}
						onClick={handleToggleWish}
						disabled={wishBusy}
						style={{ color: tokens.colors.error.main }}
						aria-label={wished ? "Bỏ khỏi yêu thích" : "Thêm vào yêu thích"}
					>
						{wished ? (
							<Favorite sx={{ fontSize: 20 }} aria-hidden />
						) : (
							<FavoriteBorder sx={{ fontSize: 20 }} aria-hidden />
						)}
					</ActionButton>
					<ActionButton
						whileHover={shouldReduceMotion ? undefined : { scale: 1.1 }}
						whileTap={shouldReduceMotion ? undefined : { scale: 0.95 }}
						onClick={(e) => {
							e.stopPropagation();
							handleViewDetail();
						}}
						style={{ color: tokens.colors.primary.main }}
						aria-label="Xem chi tiết"
					>
						<Visibility sx={{ fontSize: 20 }} aria-hidden />
					</ActionButton>
				</div>
			</ImageWrapper>

			<div style={{ padding: "20px" }}>
				<Text
					strong
					style={{
						fontSize: "17px",
						color: tokens.colors.text.primary,
						display: "block",
						marginBottom: "10px",
						overflow: "hidden",
						textOverflow: "ellipsis",
						whiteSpace: "nowrap",
						fontWeight: tokens.typography.fontWeight.semiBold,
					}}
				>
					{laptop.name}
				</Text>

				<div style={{ marginBottom: "14px", display: "flex", gap: "6px", flexWrap: "wrap" }}>
					<Tag
						style={{
							margin: 0,
							fontSize: "11px",
							fontWeight: tokens.typography.fontWeight.semiBold,
							borderRadius: `${tokens.radius.md}px`,
							background: tokens.colors.primary.main,
							color: tokens.colors.primary.contrastText,
							border: "none",
							padding: "4px 10px",
						}}
					>
						{laptop.brand.name}
					</Tag>
					<Tag
						style={{
							margin: 0,
							fontSize: "11px",
							fontWeight: tokens.typography.fontWeight.semiBold,
							borderRadius: `${tokens.radius.md}px`,
							background: tokens.colors.secondary.main,
							color: tokens.colors.secondary.contrastText,
							border: "none",
							padding: "4px 10px",
						}}
					>
						{laptop.category.name}
					</Tag>
				</div>

				<div
					style={{
						display: "flex",
						alignItems: "center",
						marginBottom: "14px",
					}}
				>
					<Rate disabled value={Number(laptop.rating) || 0} style={{ fontSize: "15px" }} />
					<Text
						style={{
							marginLeft: "10px",
							fontSize: "13px",
							color: tokens.colors.text.secondary,
							fontWeight: tokens.typography.fontWeight.medium,
						}}
					>
						({Number(laptop.reviewCount) || 0})
					</Text>
				</div>

				<div style={{ marginBottom: "18px" }}>
					{laptop.discountPrice ? (
						<Space direction="vertical" size={4}>
							<Text
								style={{
									fontSize: "22px",
									fontWeight: tokens.typography.fontWeight.bold,
									color: tokens.colors.accent.main,
								}}
							>
								{formatPrice(laptop.discountPrice)}
							</Text>
							<Text delete style={{ fontSize: "14px", color: tokens.colors.text.secondary }}>
								{formatPrice(laptop.price)}
							</Text>
						</Space>
					) : (
						<Text
							style={{
								fontSize: "22px",
								fontWeight: tokens.typography.fontWeight.bold,
								color: tokens.colors.text.primary,
							}}
						>
							{formatPrice(laptop.price)}
						</Text>
					)}
				</div>

				<PrimaryButton
					whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
					whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
					onClick={handleAddToCart}
					disabled={laptop.stock === 0}
				>
					<ShoppingCart sx={{ fontSize: 18 }} aria-hidden />
					{laptop.stock === 0 ? "Hết hàng" : "Thêm vào giỏ"}
				</PrimaryButton>
			</div>

			<style>
				{`
					.quick-actions {
						opacity: 0;
					}
					
					${StyledCard}:hover .quick-actions {
						opacity: 1;
					}

					@media (prefers-reduced-motion: reduce) {
						.quick-actions {
							transition: none;
						}
					}
				`}
			</style>
		</StyledCard>
	);
};

export default LaptopCard;
