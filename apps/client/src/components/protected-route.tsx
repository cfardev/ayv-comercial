import { type ReactNode, useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { findNavItem } from "@/layouts/nav-items";
import { useAuth } from "@/lib/auth-context";

const FORBIDDEN_ROUTE_MESSAGE = "No tienes permiso para acceder a esta sección";

interface ProtectedRouteProps {
	children?: ReactNode;
}

function ForbiddenRedirect() {
	useEffect(() => {
		// The id keeps StrictMode's double effect from stacking two toasts.
		toast.error(FORBIDDEN_ROUTE_MESSAGE, { id: "forbidden-route" });
	}, []);
	return <Navigate to="/" replace />;
}

/** Requires a session, plus the permission of the menu section that owns the path (`nav-items.ts`). */
export function ProtectedRoute({ children }: ProtectedRouteProps) {
	const { accessToken, can } = useAuth();
	const { pathname } = useLocation();

	if (!accessToken) {
		return <Navigate to="/login" replace />;
	}

	const permission = findNavItem(pathname)?.permission;
	if (permission && !can(permission)) {
		return <ForbiddenRedirect />;
	}

	if (children) {
		return <>{children}</>;
	}

	return <Outlet />;
}
