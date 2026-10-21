import React from "react";
import { Layout as AntLayout } from "antd";
import Header from "./Header";
import Footer from "./Footer";
import { colors, transitions } from "../../theme/tokens";
import { motion, useReducedMotion } from "framer-motion";
import { useLocation } from "react-router-dom";

const { Content } = AntLayout;

interface LayoutProps {
	children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
	const location = useLocation();
	const shouldReduceMotion = useReducedMotion();

	return (
		<AntLayout style={{ minHeight: "100vh", background: colors.background.default }}>
			<Header />
			<Content
				style={{
					marginTop: "64px",
					minHeight: "calc(100vh - 64px)",
					background: colors.background.default,
				}}
			>
				{shouldReduceMotion ? (
					children
				) : (
					<motion.div
						key={location.pathname}
						initial={{ opacity: 0, y: 8 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: transitions.duration.normal / 1000, ease: "easeOut" }}
					>
						{children}
					</motion.div>
				)}
			</Content>
			<Footer />
		</AntLayout>
	);
};

export default Layout;
