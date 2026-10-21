import React from "react";
import styled from "@emotion/styled";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import CheckCircle from "@mui/icons-material/CheckCircle";
import Error from "@mui/icons-material/Error";
import Warning from "@mui/icons-material/Warning";
import Info from "@mui/icons-material/Info";
import Close from "@mui/icons-material/Close";
import { tokens } from "../../theme/tokens";

type ToastType = "success" | "error" | "warning" | "info";

interface ToastProps {
	message: string;
	type?: ToastType;
	onClose: () => void;
}

const ToastWrapper = styled(motion.div)<{ type: ToastType }>`
	display: flex;
	align-items: center;
	gap: 0.75rem;
	padding: 1rem 1.5rem;
	background: var(--surface);
	border-radius: var(--radius-lg);
	box-shadow: var(--shadow-xl);
	min-width: 300px;
	max-width: 500px;
	border-left: 4px solid
		${(props) => {
			switch (props.type) {
				case "success":
					return "var(--success)";
				case "error":
					return "var(--error)";
				case "warning":
					return "var(--warning)";
				case "info":
					return "var(--info)";
				default:
					return "var(--primary-main)";
			}
		}};
`;

const IconWrapper = styled.div<{ type: ToastType }>`
	width: 32px;
	height: 32px;
	border-radius: 50%;
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
	background: ${(props) => {
		switch (props.type) {
			case "success":
				return tokens.colors.success.bg;
			case "error":
				return tokens.colors.error.bg;
			case "warning":
				return tokens.colors.warning.bg;
			case "info":
				return tokens.colors.info.bg;
			default:
				return tokens.colors.primary.bg;
		}
	}};
	color: ${(props) => {
		switch (props.type) {
			case "success":
				return "var(--success)";
			case "error":
				return "var(--error)";
			case "warning":
				return "var(--warning)";
			case "info":
				return "var(--info)";
			default:
				return "var(--primary-main)";
		}
	}};
`;

const Message = styled.p`
	flex: 1;
	margin: 0;
	color: var(--text-primary);
	font-weight: 500;
	font-size: 0.875rem;
`;

const CloseButton = styled.button`
	background: transparent;
	border: none;
	color: var(--text-secondary);
	cursor: pointer;
	padding: 0.25rem;
	display: flex;
	align-items: center;
	justify-content: center;
	border-radius: var(--radius-sm);
	transition:
		background-color var(--transition-fast),
		color var(--transition-fast);
	outline: none;

	&:hover {
		background: ${tokens.colors.surface.variant};
		color: var(--text-primary);
	}

	&:focus-visible {
		outline: 2px solid ${tokens.colors.primary.main};
		outline-offset: 1px;
	}

	@media (prefers-reduced-motion: reduce) {
		transition: none;
	}
`;

const iconSx = { fontSize: 18 };

const getIcon = (type: ToastType) => {
	switch (type) {
		case "success":
			return <CheckCircle sx={iconSx} />;
		case "error":
			return <Error sx={iconSx} />;
		case "warning":
			return <Warning sx={iconSx} />;
		case "info":
			return <Info sx={iconSx} />;
		default:
			return <Info sx={iconSx} />;
	}
};

export const Toast: React.FC<ToastProps> = ({ message, type = "info", onClose }) => {
	const shouldReduceMotion = useReducedMotion();
	return (
		<ToastWrapper
			type={type}
			role="status"
			initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -50, scale: 0.9 }}
			animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
			exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
			transition={{ duration: tokens.transitions.duration.fast / 1000 }}
		>
			<IconWrapper type={type}>{getIcon(type)}</IconWrapper>
			<Message>{message}</Message>
			<CloseButton onClick={onClose} aria-label="Đóng thông báo">
				<Close sx={iconSx} />
			</CloseButton>
		</ToastWrapper>
	);
};
