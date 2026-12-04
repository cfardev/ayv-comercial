import { IconPlus, IconSearch } from "@tabler/icons-react";
import { useState } from "react";
import { toast } from "sonner";
import { DataTablePagination } from "@/components/data-table-pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useDebounce } from "@/hooks/use-debounce.js";
import { usePaginationState } from "@/hooks/use-pagination-state";
import { useAuth } from "@/lib/auth-context.js";
import { PERMISSION_KEYS } from "@/lib/permission-keys.js";
import { USER_ROLE_OPTIONS, type UserRole } from "@/lib/user-roles.js";
import { ConfirmDialog } from "@/modules/users/components/confirm-dialog.js";
import { ResetPasswordDialog } from "@/modules/users/components/reset-password-dialog.js";
import { UserFormDialog } from "@/modules/users/components/user-form-dialog.js";
import { UsersTable } from "@/modules/users/components/users-table.js";
import {
	useCreateUser,
	useDeactivateUser,
	useReactivateUser,
	useResetUserPassword,
	useUpdateUser,
	useUsers,
} from "@/modules/users/hooks/use-users.js";
import type { User } from "@/modules/users/types/api.js";
import {
	toUserPayload,
	type UserFormValues,
} from "@/modules/users/types/schema.js";

type StatusFilter = "true" | "false" | "ALL";
type RoleFilter = "ALL" | UserRole;

const statusOptions: { value: StatusFilter; label: string }[] = [
	{ value: "true", label: "Activos" },
	{ value: "false", label: "Inactivos" },
	{ value: "ALL", label: "Todos" },
];

const DEBOUNCE_DELAY = 300;

export function UsersPage() {
	const { can, user: currentUser } = useAuth();
	const [search, setSearch] = useState("");
	const debouncedSearch = useDebounce(search, DEBOUNCE_DELAY);
	const [status, setStatus] = useState<StatusFilter>("true");
	const [role, setRole] = useState<RoleFilter>("ALL");
	const { page, setPage, pageSize, setPageSize, resetPage } =
		usePaginationState();

	const [form, setForm] = useState<{ open: boolean; user: User | null }>({
		open: false,
		user: null,
	});
	const [formError, setFormError] = useState<string | null>(null);
	const [confirmDialog, setConfirmDialog] = useState<{
		user: User;
		action: "deactivate" | "reactivate";
	} | null>(null);
	const [resetUser, setResetUser] = useState<User | null>(null);
	const [resetError, setResetError] = useState<string | null>(null);

	const { data: usersData, isLoading } = useUsers({
		search: debouncedSearch || undefined,
		role: role !== "ALL" ? role : undefined,
		status,
		page,
		limit: pageSize,
	});

	const createUser = useCreateUser();
	const updateUser = useUpdateUser();
	const deactivateUser = useDeactivateUser();
	const reactivateUser = useReactivateUser();
	const resetPassword = useResetUserPassword();

	function openForm(user: User | null) {
		setFormError(null);
		setForm({ open: true, user });
	}

	function closeForm() {
		setForm({ open: false, user: null });
	}

	function handleFormSubmit(values: UserFormValues) {
		setFormError(null);
		const { password, ...data } = toUserPayload(values);
		const options = {
			onSuccess: closeForm,
			onError: (error: Error) => setFormError(error.message),
		};
		if (form.user) {
			updateUser.mutate({ id: form.user.id, data }, options);
		} else {
			createUser.mutate({ ...data, password }, options);
		}
	}

	function handleConfirm() {
		if (!confirmDialog) return;
		const mutation =
			confirmDialog.action === "deactivate" ? deactivateUser : reactivateUser;
		mutation.mutate(confirmDialog.user.id, {
			onSuccess: () => setConfirmDialog(null),
			onError: (error) => {
				setConfirmDialog(null);
				toast.error(error.message);
			},
		});
	}

	function openResetPassword(user: User) {
		setResetError(null);
		setResetUser(user);
	}

	function handleResetPassword(password: string) {
		if (!resetUser) return;
		setResetError(null);
		resetPassword.mutate(
			{ id: resetUser.id, password },
			{
				onSuccess: () => {
					toast.success(`Contraseña de ${resetUser.fullName} restablecida`);
					setResetUser(null);
				},
				onError: (error) => setResetError(error.message),
			},
		);
	}

	const confirmProps =
		confirmDialog?.action === "deactivate"
			? {
					title: "Desactivar usuario",
					description: `¿Desactivar a ${confirmDialog.user.fullName}? Perderá el acceso al sistema hasta que se reactive.`,
					confirmLabel: "Desactivar",
					variant: "destructive" as const,
				}
			: {
					title: "Reactivar usuario",
					description: `¿Reactivar a ${confirmDialog?.user.fullName}? Recuperará el acceso al sistema.`,
					confirmLabel: "Reactivar",
					variant: "default" as const,
				};

	return (
		<div className="space-y-4">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight">Usuarios</h1>
					<p className="text-sm text-muted-foreground">
						Gestiona quién accede al sistema y con qué rol.
					</p>
				</div>
				{can(PERMISSION_KEYS.USERS_CREATE) ? (
					<Button className="cursor-pointer" onClick={() => openForm(null)}>
						<IconPlus className="mr-2 h-4 w-4" />
						Nuevo usuario
					</Button>
				) : null}
			</div>

			<div className="flex flex-wrap gap-3">
				<div className="relative w-full sm:min-w-[200px] sm:flex-1">
					<IconSearch className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						placeholder="Nombre o usuario"
						aria-label="Buscar usuarios"
						value={search}
						onChange={(event) => {
							setSearch(event.target.value);
							resetPage();
						}}
						className="pl-9"
					/>
				</div>
				<Select
					value={role}
					onValueChange={(value) => {
						setRole(value as RoleFilter);
						resetPage();
					}}
				>
					<SelectTrigger
						className="w-[calc(50%-0.375rem)] cursor-pointer sm:w-[220px]"
						aria-label="Rol"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="ALL" className="cursor-pointer">
							Todos los roles
						</SelectItem>
						{USER_ROLE_OPTIONS.map((option) => (
							<SelectItem
								key={option.value}
								value={option.value}
								className="cursor-pointer"
							>
								{option.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Select
					value={status}
					onValueChange={(value) => {
						setStatus(value as StatusFilter);
						resetPage();
					}}
				>
					<SelectTrigger
						className="w-[calc(50%-0.375rem)] cursor-pointer sm:w-[140px]"
						aria-label="Estado"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{statusOptions.map((option) => (
							<SelectItem
								key={option.value}
								value={option.value}
								className="cursor-pointer"
							>
								{option.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>

			<UsersTable
				users={usersData?.data ?? []}
				isLoading={isLoading}
				currentUserId={currentUser?.id}
				onEdit={can(PERMISSION_KEYS.USERS_UPDATE) ? openForm : undefined}
				onResetPassword={
					can(PERMISSION_KEYS.USERS_RESET_PASSWORD)
						? openResetPassword
						: undefined
				}
				onDeactivate={
					can(PERMISSION_KEYS.USERS_DEACTIVATE)
						? (user) => setConfirmDialog({ user, action: "deactivate" })
						: undefined
				}
				onReactivate={
					can(PERMISSION_KEYS.USERS_REACTIVATE)
						? (user) => setConfirmDialog({ user, action: "reactivate" })
						: undefined
				}
			/>

			<DataTablePagination
				page={page}
				totalPages={usersData?.totalPages ?? 1}
				total={usersData?.total ?? 0}
				pageSize={pageSize}
				onPageChange={setPage}
				onPageSizeChange={setPageSize}
				itemLabel="usuario"
			/>

			<UserFormDialog
				open={form.open}
				onOpenChange={(open) => {
					if (!open) closeForm();
				}}
				user={form.user}
				onSubmit={handleFormSubmit}
				errorMessage={formError}
				isLoading={createUser.isPending || updateUser.isPending}
			/>

			<ResetPasswordDialog
				user={resetUser}
				onOpenChange={(open) => {
					if (!open) setResetUser(null);
				}}
				onSubmit={handleResetPassword}
				errorMessage={resetError}
				isLoading={resetPassword.isPending}
			/>

			<ConfirmDialog
				open={!!confirmDialog}
				onOpenChange={(open) => {
					if (!open) setConfirmDialog(null);
				}}
				title={confirmProps.title}
				description={confirmProps.description}
				confirmLabel={confirmProps.confirmLabel}
				onConfirm={handleConfirm}
				isLoading={deactivateUser.isPending || reactivateUser.isPending}
				variant={confirmProps.variant}
			/>
		</div>
	);
}
