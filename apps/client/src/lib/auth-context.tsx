import { useQueryClient } from "@tanstack/react-query";
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useState,
} from "react";
import { useNavigate } from "react-router-dom";
import {
	hasPermissionOrSystemAdmin,
	type PermissionKey,
} from "@/lib/permission-keys";
import { useLoginMutation } from "@/modules/auth/hooks/use-login";

export interface AuthUser {
	id: string;
	fullName: string;
	username: string;
	role: { name: string; slug: string };
	permissions: string[];
}

type User = AuthUser;

interface AuthState {
	user: User | null;
	accessToken: string | null;
}

interface AuthContextType extends AuthState {
	login: (username: string, password: string) => Promise<User>;
	logout: () => void;
	isLoggingIn: boolean;
	/** Whether the signed-in user has the permission (ADMIN always does). */
	can: (permission: PermissionKey) => boolean;
}

const AUTH_STORAGE_KEY = "auth";
const JWT_EXPIRATION = Number(import.meta.env.VITE_JWT_EXPIRATION) || 86400;

function getStoredAuth(): AuthState | null {
	try {
		const raw = localStorage.getItem(AUTH_STORAGE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as AuthState & { expiresAt: number };
		if (Date.now() > parsed.expiresAt) {
			localStorage.removeItem(AUTH_STORAGE_KEY);
			return null;
		}
		const user = parsed.user as AuthUser;
		return {
			user: {
				...user,
				permissions: user.permissions ?? [],
				role: {
					...user.role,
					slug: user.role?.slug ?? user.role?.name ?? "",
				},
			},
			accessToken: parsed.accessToken,
		};
	} catch {
		return null;
	}
}

function storeAuth(data: AuthState): void {
	const expiresAt = Date.now() + JWT_EXPIRATION * 1000;
	localStorage.setItem(
		AUTH_STORAGE_KEY,
		JSON.stringify({ ...data, expiresAt }),
	);
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
	const [state, setState] = useState<AuthState>(
		() => getStoredAuth() ?? { user: null, accessToken: null },
	);
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const loginMutation = useLoginMutation();

	const logout = useCallback(() => {
		localStorage.removeItem(AUTH_STORAGE_KEY);
		// Drop cached server data so the next user never sees the previous one's.
		queryClient.clear();
		setState({ user: null, accessToken: null });
		navigate("/login", { replace: true });
	}, [navigate, queryClient]);

	const login = useCallback(
		async (username: string, password: string): Promise<User> => {
			const data = await loginMutation.mutateAsync({ username, password });
			const newState = { user: data.user, accessToken: data.accessToken };
			storeAuth(newState);
			setState(newState);
			return data.user;
		},
		[loginMutation],
	);

	const can = useCallback(
		(permission: PermissionKey) =>
			hasPermissionOrSystemAdmin(
				state.user?.permissions,
				permission,
				state.user?.role.slug,
			),
		[state.user],
	);

	useEffect(() => {
		if (!state.accessToken) {
			navigate("/login", { replace: true });
		}
	}, [state.accessToken, navigate]);

	return (
		<AuthContext.Provider
			value={{
				...state,
				login,
				logout,
				isLoggingIn: loginMutation.isPending,
				can,
			}}
		>
			{children}
		</AuthContext.Provider>
	);
}

export function useAuth(): AuthContextType {
	const ctx = useContext(AuthContext);
	if (!ctx) throw new Error("useAuth must be used within AuthProvider");
	return ctx;
}
