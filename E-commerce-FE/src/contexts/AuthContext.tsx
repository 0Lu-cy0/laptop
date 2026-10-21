import React, { createContext, useContext, useState, useEffect } from "react";
import { User, LoginRequest, RegisterRequest, AuthResponse } from "../types";
import { authService } from "../services/authService";
import { userService } from "../services/userService";

interface AuthContextType {
	user: (User & { role?: string }) | null;
	login: (credentials: LoginRequest) => Promise<AuthResponse | undefined>;
	register: (userData: RegisterRequest) => Promise<any>;
	logout: () => Promise<void>;
	loading: boolean;
	refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
	const context = useContext(AuthContext);
	if (context === undefined) {
		throw new Error("useAuth must be used within an AuthProvider");
	}
	return context;
};

interface AuthProviderProps {
	children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
	const [user, setUser] = useState<(User & { role?: string }) | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		checkAuthStatus();
	}, []);

	const checkAuthStatus = async () => {
		try {
			const userData = await userService.getMyProfile();
			// Get saved role from localStorage
			const savedRole = localStorage.getItem("userRole");
			setUser({
				...userData,
				role: savedRole || undefined,
			});
		} catch (error) {
			// User not authenticated
			setUser(null);
			localStorage.removeItem("userRole");
		} finally {
			setLoading(false);
		}
	};

	const login = async (credentials: LoginRequest) => {
		try {
			const response = await authService.login(credentials);
			if (response.success) {
				// Save role to localStorage
				localStorage.setItem("userRole", response.data.role);

				// Get user profile
				const userData = await userService.getMyProfile();
				// Combine profile data with role from login response
				const user = {
					...userData,
					role: response.data.role,
				};
				setUser(user);
				return response; // Return response so LoginPage can access role
			}
		} catch (error) {
			throw error;
		}
	};

	const register = async (userData: RegisterRequest) => {
		try {
			const response = await authService.register(userData);
			// Don't set user here, let user login manually after registration
			return response;
		} catch (error) {
			throw error;
		}
	};

	const logout = async () => {
		try {
			await authService.logout();
		} catch (error) {
			console.error("Logout error:", error);
		} finally {
			setUser(null);
			localStorage.removeItem("userRole");
		}
	};

	const refreshUser = async () => {
		try {
			const userData = await userService.getMyProfile();
			setUser(userData);
		} catch (error) {
			setUser(null);
		}
	};

	const value = {
		user,
		login,
		register,
		logout,
		loading,
		refreshUser,
	};

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
