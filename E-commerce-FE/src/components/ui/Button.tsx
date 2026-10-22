import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import styled from "@emotion/styled";
import { tokens } from "../../theme/tokens";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
	variant?: "primary" | "secondary" | "outline" | "ghost";
	size?: "sm" | "md" | "lg";
	fullWidth?: boolean;
	loading?: boolean;
	children: React.ReactNode;
}

const NON_DOM_PROPS: string[] = ["variant", "size", "fullWidth", "loading"];

const StyledButton = styled(motion.button, {
	shouldForwardProp: (prop) => !NON_DOM_PROPS.includes(prop),
})<ButtonProps>`
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 0.5rem;
	font-weight: 600;
	border-radius: var(--radius-lg);
	transition:
		background-color var(--transition-normal),
		color var(--transition-normal),
		border-color var(--transition-normal),
		box-shadow var(--transition-normal),
		transform var(--transition-fast);
	cursor: pointer;
	border: none;
	outline: none;
	position: relative;
	overflow: hidden;

	/* Size variants */
	${(props) => {
		switch (props.size) {
			case "sm":
				return `
          padding: 0.5rem 1rem;
          font-size: 0.875rem;
        `;
			case "lg":
				return `
          padding: 1rem 2rem;
          font-size: 1.125rem;
        `;
			default:
				return `
          padding: 0.75rem 1.5rem;
          font-size: 1rem;
        `;
		}
	}}

	/* Color variants */
  ${(props) => {
		switch (props.variant) {
			case "secondary":
				return `
          background: var(--secondary-main);
          color: ${tokens.colors.secondary.contrastText};
          &:hover:not(:disabled) {
            background: var(--secondary-dark);
            transform: translateY(-2px);
            box-shadow: var(--shadow-lg);
          }
          &:active:not(:disabled) {
            background: var(--secondary-dark);
          }
        `;
			case "outline":
				return `
          background: transparent;
          color: var(--primary-main);
          border: 2px solid var(--primary-main);
          &:hover:not(:disabled) {
            background: var(--primary-main);
            color: ${tokens.colors.primary.contrastText};
            transform: translateY(-2px);
            box-shadow: var(--shadow-md);
          }
          &:active:not(:disabled) {
            background: ${tokens.colors.primary.dark};
            border-color: ${tokens.colors.primary.dark};
          }
        `;
			case "ghost":
				return `
          background: transparent;
          color: var(--text-primary);
          &:hover:not(:disabled) {
            background: ${tokens.colors.surface.variant};
          }
          &:active:not(:disabled) {
            background: var(--border);
          }
        `;
			default:
				return `
          background: var(--primary-main);
          color: ${tokens.colors.primary.contrastText};
          &:hover:not(:disabled) {
            background: ${tokens.colors.primary.hover};
            transform: translateY(-2px);
            box-shadow: var(--shadow-lg);
          }
          &:active:not(:disabled) {
            background: ${tokens.colors.primary.dark};
          }
        `;
		}
	}}
  
  ${(props) => props.fullWidth && `width: 100%;`}
  
  &:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	&:active:not(:disabled) {
		transform: translateY(0);
	}

	&:focus-visible {
		outline: 2px solid ${tokens.colors.primary.main};
		outline-offset: 2px;
	}

	@media (prefers-reduced-motion: reduce) {
		transition: none;

		&:hover:not(:disabled),
		&:active:not(:disabled) {
			transform: none;
		}
	}
`;

const Spinner = styled.div`
	border: 2px solid rgba(255, 255, 255, 0.3);
	border-top-color: ${tokens.colors.common.white};
	border-radius: 50%;
	width: 16px;
	height: 16px;
	animation: spin 0.6s linear infinite;

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		animation: none;
	}
`;

export const Button: React.FC<ButtonProps> = ({
	variant = "primary",
	size = "md",
	fullWidth = false,
	loading = false,
	disabled = false,
	children,
	...props
}) => {
	const shouldReduceMotion = useReducedMotion();
	const isInactive = disabled || loading || shouldReduceMotion;
	return (
		<StyledButton
			variant={variant}
			size={size}
			fullWidth={fullWidth}
			disabled={disabled || loading}
			whileHover={{ scale: isInactive ? 1 : 1.02 }}
			whileTap={{ scale: isInactive ? 1 : 0.98 }}
			{...props}
		>
			{loading && <Spinner aria-hidden="true" />}
			{children}
		</StyledButton>
	);
};
