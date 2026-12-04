import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/lib/auth-context";
import { authFetch } from "@/lib/auth-fetch";
import App from "../../App";

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SELLER = {
	id: "u-seller",
	fullName: "Vendedor Prueba",
	username: "vendedor",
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
	// Screens are lazy chunks (App.tsx); let them resolve before asserting.
	await act(() => vi.dynamicImportSettled());
}

function typeInto(id: string, value: string) {
	const input = container.querySelector<HTMLInputElement>(`#${id}`);
	if (!input) throw new Error(`No input #${id}`);
	// React ignores a plain `.value =`; go through the native setter.
	Object.getOwnPropertyDescriptor(
		HTMLInputElement.prototype,
		"value",
	)?.set?.call(input, value);
	input.dispatchEvent(new Event("input", { bubbles: true }));
}

async function submitLogin(username: string, password: string) {
	typeInto("username", username);
	typeInto("password", password);
	await act(async () => {
		container.querySelector<HTMLButtonElement>("button[type=submit]")?.click();
		await new Promise((resolve) => setTimeout(resolve, 20));
	});
}

function mockFetch(status: number, body: unknown) {
	return vi
		.spyOn(globalThis, "fetch")
		.mockImplementation(async () =>
			Response.json(body, { status, headers: {} }),
		);
}

beforeEach(() => {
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

describe("Login", () => {
	it("signs in with username and lands on / with the role's menu", async () => {
		const fetchMock = mockFetch(200, {
			accessToken: "token",
			expiresIn: 86400,
			user: SELLER,
		});
		await renderAt("/login");

		await submitLogin("vendedor ", "Ayv12345");

		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe("/api/auth/login");
		expect(JSON.parse(String(init?.body))).toEqual({
			username: "vendedor",
			password: "Ayv12345",
		});
		expect(currentPath).toBe("/");
		const shortcuts = [...container.querySelectorAll("main a")].map((a) =>
			a.getAttribute("href"),
		);
		expect(shortcuts).toEqual(["/clientes", "/inventario/existencias"]);
	});

	it("shows the API error and stays on /login", async () => {
		mockFetch(401, { message: "Usuario o contraseña incorrectos" });
		await renderAt("/login");

		await submitLogin("vendedor", "wrong");

		expect(currentPath).toBe("/login");
		expect(container.querySelector("[role=alert]")?.textContent).toBe(
			"Usuario o contraseña incorrectos",
		);
		expect(localStorage.getItem("auth")).toBeNull();
	});

	it("asks for the username before calling the API", async () => {
		const fetchMock = mockFetch(200, {});
		await renderAt("/login");

		await submitLogin("", "Ayv12345");

		expect(fetchMock).not.toHaveBeenCalled();
		expect(container.textContent).toContain("Ingresa tu usuario");
	});

	it("tells a user who forgot the password to ask the administrator", async () => {
		await renderAt("/login");

		expect(container.textContent).toContain(
			"¿Olvidaste tu contraseña? Pide al administrador que la restablezca.",
		);
	});
});

describe("Logout", () => {
	it("clears the session from the header and later requests carry no token", async () => {
		localStorage.setItem(
			"auth",
			JSON.stringify({
				user: SELLER,
				accessToken: "token",
				expiresAt: Date.now() + 60_000,
			}),
		);
		await renderAt("/");

		await act(async () => {
			container
				.querySelector<HTMLButtonElement>(
					'header button[aria-label="Cerrar sesión"]',
				)
				?.click();
		});

		expect(currentPath).toBe("/login");
		expect(localStorage.getItem("auth")).toBeNull();

		const fetchMock = mockFetch(401, {});
		await authFetch("/api/auth/me");
		const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
		expect(headers.has("Authorization")).toBe(false);
	});
});
