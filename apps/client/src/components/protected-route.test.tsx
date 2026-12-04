import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/lib/auth-context";
import App from "../App";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SELLER = {
	id: "u-seller",
	fullName: "Vendedor Prueba",
	email: "vendedor@ayv.test",
	role: { slug: "SELLER", name: "Vendedor" },
	permissions: ["customers:read", "products:read", "stock:read"],
};

let currentPath = "";
function LocationProbe() {
	currentPath = useLocation().pathname;
	return null;
}

let container: HTMLDivElement;
let root: Root;

async function renderAt(path: string) {
	await act(async () => {
		root.render(
			<MemoryRouter initialEntries={[path]}>
				<QueryClientProvider client={new QueryClient()}>
					<AuthProvider>
						<App />
						<LocationProbe />
					</AuthProvider>
				</QueryClientProvider>
			</MemoryRouter>,
		);
	});
}

beforeEach(() => {
	localStorage.setItem(
		"auth",
		JSON.stringify({
			user: SELLER,
			accessToken: "token",
			expiresAt: Date.now() + 60_000,
		}),
	);
	container = document.createElement("div");
	document.body.appendChild(container);
	root = createRoot(container);
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
	localStorage.clear();
	vi.restoreAllMocks();
});

describe("ProtectedRoute", () => {
	it("sends a user without permission back to / with a notice", async () => {
		const toastError = vi.spyOn(toast, "error");

		await renderAt("/usuarios");

		expect(currentPath).toBe("/");
		expect(toastError).toHaveBeenCalledWith(
			"No tienes permiso para acceder a esta sección",
			expect.anything(),
		);
		expect(container.textContent).toContain("Accesos rápidos");
	});

	it("lets a user into a section of its column without a notice", async () => {
		const toastError = vi.spyOn(toast, "error");

		await renderAt("/");

		expect(currentPath).toBe("/");
		expect(toastError).not.toHaveBeenCalled();
		const shortcuts = [...container.querySelectorAll("main a")].map((a) =>
			a.getAttribute("href"),
		);
		expect(shortcuts).toEqual(["/clientes", "/inventario/existencias"]);
	});
});
