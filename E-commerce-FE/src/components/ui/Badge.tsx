import React from "react";
import styled from "@emotion/styled";
import { tokens } from "../../theme/tokens";

interface BadgeProps {
	children: React.ReactNode;
	variant?: "success" | "warning" | "error" | "info" | "default";
	size?: "sm" | "md" | "lg";
}

const StyledBadge = styled.span<BadgeProps>`
	display: inline-flex;
	align-items: center;
	justify-content: center;
	font-weight: 600;
	line-height: 1.25;
	border-radius: var(--radius-full);

	${(props) => {
		switch (props.size) {
			case "sm":
				return `
          padding: 0.25rem 0.5rem;
          font-size: 0.75rem;
        `;
			case "lg":
				return `
          padding: 0.5rem 1rem;
          font-size: 1rem;
        `;
			default:
				return `
          padding: 0.375rem 0.75rem;
          font-size: 0.875rem;
        `;
		}
	}}

	${(props) => {
		switch (props.variant) {
			case "success":
				return `
          background: ${tokens.colors.success.bg};
          color: var(--success);
        `;
			case "warning":
				return `
          background: ${tokens.colors.warning.bg};
          color: var(--warning);
        `;
			case "error":
				return `
          background: ${tokens.colors.error.bg};
          color: var(--error);
        `;
			case "info":
				return `
          background: ${tokens.colors.info.bg};
          color: var(--info);
        `;
			default:
				return `
          background: ${tokens.colors.surface.variant};
          color: var(--text-secondary);
        `;
		}
	}}
`;

export const Badge: React.FC<BadgeProps> = ({ children, variant = "default", size = "md" }) => {
	return (
		<StyledBadge variant={variant} size={size}>
			{children}
		</StyledBadge>
	);
};
