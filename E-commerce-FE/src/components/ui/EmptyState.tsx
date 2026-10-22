import React from "react";
import styled from "@emotion/styled";
import { motion, useReducedMotion } from "framer-motion";
import { tokens } from "../../theme/tokens";
import { Button } from "./Button";

const EmptyWrapper = styled(motion.div)`
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 4rem 2rem;
	text-align: center;
	background: var(--surface);
	border-radius: var(--radius-md);
	border: 2px dashed var(--border);
`;

const EmptyIcon = styled.div`
	font-size: 5rem;
	margin-bottom: 1.5rem;
	filter: grayscale(20%);
`;

const EmptyTitle = styled.h3`
	font-size: 1.5rem;
	color: var(--text-primary);
	margin: 0 0 0.75rem 0;
	font-weight: 600;
`;

const EmptyDescription = styled.p`
	font-size: 1rem;
	color: var(--text-secondary);
	margin: 0 0 2rem 0;
	max-width: 400px;
`;

interface EmptyStateProps {
	icon?: string;
	title: string;
	description?: string;
	actionLabel?: string;
	onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon = "📭", title, description, actionLabel, onAction }) => {
	const shouldReduceMotion = useReducedMotion();
	return (
		<EmptyWrapper
			initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.95 }}
			animate={{ opacity: 1, scale: 1 }}
			transition={{ duration: tokens.transitions.duration.normal / 1000 }}
		>
			<EmptyIcon>{icon}</EmptyIcon>
			<EmptyTitle>{title}</EmptyTitle>
			{description && <EmptyDescription>{description}</EmptyDescription>}
			{actionLabel && onAction && (
				<Button onClick={onAction} size="lg">
					{actionLabel}
				</Button>
			)}
		</EmptyWrapper>
	);
};
