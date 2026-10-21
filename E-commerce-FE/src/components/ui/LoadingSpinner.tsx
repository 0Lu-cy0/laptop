import React from "react";
import styled from "@emotion/styled";
import { motion, useReducedMotion } from "framer-motion";

const LoaderWrapper = styled.div`
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	min-height: 400px;
	gap: 1.5rem;
`;

const SpinnerContainer = styled.div`
	position: relative;
	width: 80px;
	height: 80px;
`;

const Spinner = styled(motion.div)`
	position: absolute;
	width: 100%;
	height: 100%;
	border: 4px solid var(--border);
	border-top-color: var(--primary-main);
	border-right-color: var(--secondary-main);
	border-radius: 50%;
`;

const InnerSpinner = styled(motion.div)`
	position: absolute;
	top: 10px;
	left: 10px;
	right: 10px;
	bottom: 10px;
	border: 4px solid var(--border);
	border-bottom-color: var(--primary-light);
	border-left-color: var(--secondary-light);
	border-radius: 50%;
`;

const LoadingText = styled(motion.p)`
	font-size: 1.125rem;
	color: var(--text-secondary);
	font-weight: 500;
	margin: 0;
`;

interface LoadingSpinnerProps {
	text?: string;
	size?: "sm" | "md" | "lg";
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ text = "Đang tải...", size = "md" }) => {
	const shouldReduceMotion = useReducedMotion();
	return (
		<LoaderWrapper role="status">
			<SpinnerContainer>
				<Spinner
					aria-hidden="true"
					animate={shouldReduceMotion ? {} : { rotate: 360 }}
					transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
				/>
				<InnerSpinner
					aria-hidden="true"
					animate={shouldReduceMotion ? {} : { rotate: -360 }}
					transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
				/>
			</SpinnerContainer>
			<LoadingText
				initial={shouldReduceMotion ? false : { opacity: 0 }}
				animate={{ opacity: 1 }}
				transition={{ delay: shouldReduceMotion ? 0 : 0.3 }}
			>
				{text}
			</LoadingText>
		</LoaderWrapper>
	);
};
