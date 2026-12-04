import {
	IconEdit,
	IconKey,
	IconRefresh,
	IconUserOff,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { User } from "../types/api.js";

/** An action whose callback is missing (no permission) is not rendered. */
interface UserActionsProps {
	onEdit?: (user: User) => void;
	onDeactivate?: (user: User) => void;
	onReactivate?: (user: User) => void;
	onResetPassword?: (user: User) => void;
}

interface UsersTableProps extends UserActionsProps {
	users: User[];
	/** The signed-in user cannot deactivate themselves, so that button is hidden. */
	currentUserId?: string;
	isLoading?: boolean;
}

const COL_COUNT = 6;
const EMPTY_MESSAGE = "No se encontraron usuarios.";

function StatusBadge({ user }: { user: User }) {
	const isActive = user.status === "ACTIVE";
	return (
		<Badge variant={isActive ? "default" : "destructive"}>
			{isActive ? "Activo" : "Inactivo"}
		</Badge>
	);
}

function UserActions({
	user,
	currentUserId,
	onEdit,
	onDeactivate,
	onReactivate,
	onResetPassword,
}: UserActionsProps & { user: User; currentUserId?: string }) {
	const isActive = user.status === "ACTIVE";
	return (
		<div className="flex flex-wrap gap-2">
			{onEdit ? (
				<Button
					variant="default"
					size="sm"
					className="cursor-pointer bg-blue-700 text-white hover:bg-blue-800"
					onClick={() => onEdit(user)}
				>
					<IconEdit className="h-4 w-4" />
					Editar
				</Button>
			) : null}
			{onResetPassword ? (
				<Button
					variant="outline"
					size="sm"
					className="cursor-pointer"
					onClick={() => onResetPassword(user)}
				>
					<IconKey className="h-4 w-4" />
					Restablecer contraseña
				</Button>
			) : null}
			{isActive && onDeactivate && user.id !== currentUserId ? (
				<Button
					variant="default"
					size="sm"
					className="cursor-pointer bg-red-700 text-white hover:bg-red-800"
					onClick={() => onDeactivate(user)}
				>
					<IconUserOff className="h-4 w-4" />
					Desactivar
				</Button>
			) : null}
			{!isActive && onReactivate ? (
				<Button
					variant="default"
					size="sm"
					className="cursor-pointer bg-green-700 text-white hover:bg-green-800"
					onClick={() => onReactivate(user)}
				>
					<IconRefresh className="h-4 w-4" />
					Reactivar
				</Button>
			) : null}
		</div>
	);
}

export function UsersTable({
	users,
	isLoading,
	currentUserId,
	...actions
}: UsersTableProps) {
	const isEmpty = !isLoading && users.length === 0;

	return (
		<>
			<div className="hidden overflow-x-auto rounded-md border md:block">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Nombre</TableHead>
							<TableHead>Usuario</TableHead>
							<TableHead>Correo</TableHead>
							<TableHead>Rol</TableHead>
							<TableHead>Estado</TableHead>
							<TableHead className="w-[320px]">Acciones</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{isLoading
							? Array.from({ length: 5 }).map((_, index) => (
									// biome-ignore lint/suspicious/noArrayIndexKey: skeleton rows
									<TableRow key={index}>
										{Array.from({ length: COL_COUNT }).map((__, cellIndex) => (
											// biome-ignore lint/suspicious/noArrayIndexKey: skeleton cells
											<TableCell key={cellIndex}>
												<Skeleton className="h-4 w-full" />
											</TableCell>
										))}
									</TableRow>
								))
							: null}
						{isEmpty ? (
							<TableRow>
								<TableCell
									colSpan={COL_COUNT}
									className="py-8 text-center text-muted-foreground"
								>
									{EMPTY_MESSAGE}
								</TableCell>
							</TableRow>
						) : null}
						{isLoading
							? null
							: users.map((user) => (
									<TableRow key={user.id}>
										<TableCell className="font-medium">
											{user.fullName}
										</TableCell>
										<TableCell className="font-mono text-sm">
											{user.username}
										</TableCell>
										<TableCell>{user.email ?? "—"}</TableCell>
										<TableCell>{user.role.name}</TableCell>
										<TableCell>
											<StatusBadge user={user} />
										</TableCell>
										<TableCell>
											<UserActions
												user={user}
												currentUserId={currentUserId}
												{...actions}
											/>
										</TableCell>
									</TableRow>
								))}
					</TableBody>
				</Table>
			</div>

			<div className="space-y-3 md:hidden">
				{isLoading
					? Array.from({ length: 3 }).map((_, index) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: skeleton cards
							<Skeleton key={index} className="h-32 w-full rounded-md" />
						))
					: null}
				{isEmpty ? (
					<p className="rounded-md border py-8 text-center text-muted-foreground">
						{EMPTY_MESSAGE}
					</p>
				) : null}
				{isLoading
					? null
					: users.map((user) => (
							<div key={user.id} className="space-y-3 rounded-md border p-4">
								<div className="flex items-start justify-between gap-2">
									<div className="min-w-0">
										<p className="font-medium break-words">{user.fullName}</p>
										<p className="text-sm text-muted-foreground">
											{user.role.name}
										</p>
									</div>
									<StatusBadge user={user} />
								</div>
								<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
									<dt className="text-muted-foreground">Usuario</dt>
									<dd className="font-mono break-all">{user.username}</dd>
									{user.email ? (
										<>
											<dt className="text-muted-foreground">Correo</dt>
											<dd className="break-all">{user.email}</dd>
										</>
									) : null}
								</dl>
								<UserActions
									user={user}
									currentUserId={currentUserId}
									{...actions}
								/>
							</div>
						))}
			</div>
		</>
	);
}
