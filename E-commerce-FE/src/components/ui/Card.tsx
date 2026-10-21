import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import styled from "@emotion/styled";
import { tokens } from "../../theme/tokens";

interface CardProps {
	children: React.ReactNode;
	hover?: boolean;
	padding?: string;
	className?: string;
	onClick?: () => void;
}

const StyledCard = styled(motion.div)<{ padding?: string }>`
	background: var(--surface);
	border-radius: var(--radius-xl);
	box-shadow: var(--shadow-md);
	padding: ${(props) => props.padding || "1.5rem"};
	transition:
		box-shadow var(--transition-normal),
		transform var(--transition-normal),
		border-color var(--transition-normal);
	border: 1px solid var(--border);

	@media (prefers-reduced-motion: reduce) {
		transition: none;
	}
`;

export const Card: React.FC<CardProps> = ({ children, hover = false, padding, className, onClick }) => {
	const shouldReduceMotion = useReducedMotion();
	return (
		<StyledCard
			padding={padding}
			className={className}
			onClick={onClick}
			whileHover={
				hover
					? shouldReduceMotion
						? {
								boxShadow: "var(--shadow-lg)",
								borderColor: tokens.colors.borderStrong,
						  }
						: {
								y: -4,
								boxShadow: "var(--shadow-lg)",
								borderColor: tokens.colors.borderStrong,
						  }
					: {}
			}
			transition={{ duration: tokens.transitions.duration.normal / 1000 }}
		>
			{children}
		</StyledCard>
	);
};
