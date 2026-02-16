"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Badge,
  Button,
  Input,
  Spinner,
  SearchInput,
  Pagination,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  Textarea,
  Checkbox,
  useApiQuery,
  useApiPost,
  useApiPut,
  useApiDelete,
  useApiQueryClient,
  usePagination,
  toast,
  ApiError,
  type PagedResponse,
  type Role,
  type Permission,
  type CreateRoleRequest,
  type UpdateRoleRequest,
} from "@eaf/react-ui-kit";

const createRoleSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
});

const updateRoleSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
});

type CreateRoleForm = z.infer<typeof createRoleSchema>;
type UpdateRoleForm = z.infer<typeof updateRoleSchema>;

export default function RolesPage() {
  const queryClient = useApiQueryClient();
  const pagination = usePagination({ initialPageSize: 10 });

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [permissionsOpen, setPermissionsOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [selectedPermissionIds, setSelectedPermissionIds] = useState<string[]>([]);

  const queryPath = `/api/v1/roles?page=${pagination.page}&pageSize=${pagination.pageSize}${pagination.search ? `&search=${encodeURIComponent(pagination.search)}` : ""}`;

  const { data, isLoading, error } = useApiQuery<PagedResponse<Role>>(
    ["roles", pagination.page, pagination.pageSize, pagination.search],
    queryPath
  );

  const { data: permissionsData } = useApiQuery<PagedResponse<Permission>>(
    ["permissions"],
    "/api/v1/permissions?page=1&pageSize=100"
  );

  const { data: rolePermissions } = useApiQuery<Permission[]>(
    ["role-permissions", selectedRole?.id],
    `/api/v1/roles/${selectedRole?.id}/permissions`,
    { enabled: !!selectedRole && permissionsOpen }
  );

  useEffect(() => {
    if (data) {
      pagination.setTotalItems(data.totalCount);
    }
  }, [data, pagination]);

  useEffect(() => {
    if (rolePermissions) {
      setSelectedPermissionIds(rolePermissions.map((p) => p.id));
    }
  }, [rolePermissions]);

  const createMutation = useApiPost<Role, CreateRoleRequest>("/api/v1/roles", {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      setCreateOpen(false);
      toast({ title: "Role created", description: "The role has been created successfully.", variant: "success" });
    },
    onError: (err: ApiError) => {
      toast({ title: "Failed to create role", description: err.body?.detail || "An error occurred.", variant: "destructive" });
    },
  });

  const updateMutation = useApiPut<Role, UpdateRoleRequest>(
    `/api/v1/roles/${selectedRole?.id}`,
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["roles"] });
        setEditOpen(false);
        setSelectedRole(null);
        toast({ title: "Role updated", description: "The role has been updated successfully.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to update role", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const deleteMutation = useApiDelete(`/api/v1/roles/${selectedRole?.id}`, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      setSelectedRole(null);
      toast({ title: "Role deleted", description: "The role has been deleted.", variant: "success" });
    },
    onError: (err: ApiError) => {
      toast({ title: "Failed to delete role", description: err.body?.detail || "An error occurred.", variant: "destructive" });
    },
  });

  const assignPermissionsMutation = useApiPut<void, { permissionIds: string[] }>(
    `/api/v1/roles/${selectedRole?.id}/permissions`,
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["role-permissions", selectedRole?.id] });
        setPermissionsOpen(false);
        toast({ title: "Permissions updated", description: "Role permissions have been updated.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to update permissions", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const createForm = useForm<CreateRoleForm>({
    resolver: zodResolver(createRoleSchema),
    defaultValues: { name: "", description: "" },
  });

  const editForm = useForm<UpdateRoleForm>({
    resolver: zodResolver(updateRoleSchema),
    defaultValues: { name: "", description: "" },
  });

  const handleEdit = (role: Role) => {
    setSelectedRole(role);
    editForm.reset({ name: role.name, description: role.description });
    setEditOpen(true);
  };

  const handleDeleteClick = (role: Role) => {
    setSelectedRole(role);
    setDeleteOpen(true);
  };

  const handlePermissions = (role: Role) => {
    setSelectedRole(role);
    setPermissionsOpen(true);
  };

  const togglePermission = (permissionId: string) => {
    setSelectedPermissionIds((prev) =>
      prev.includes(permissionId)
        ? prev.filter((id) => id !== permissionId)
        : [...prev, permissionId]
    );
  };

  const onCreateSubmit = (formData: CreateRoleForm) => {
    createMutation.mutate(formData);
  };

  const onEditSubmit = (formData: UpdateRoleForm) => {
    updateMutation.mutate(formData);
  };

  const onDeleteConfirm = () => {
    deleteMutation.mutate();
  };

  const onSavePermissions = () => {
    assignPermissionsMutation.mutate({ permissionIds: selectedPermissionIds });
  };

  // Group permissions by category
  const permissionsByCategory = (permissionsData?.items || []).reduce<
    Record<string, Permission[]>
  >((acc, perm) => {
    const cat = perm.category || "General";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(perm);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Roles</h2>
          <p className="mt-1 text-sm text-gray-500">
            Manage roles and permission assignments.
          </p>
        </div>
        <Button onClick={() => { createForm.reset(); setCreateOpen(true); }}>
          Add Role
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>All Roles</CardTitle>
            <SearchInput
              value={pagination.search}
              onChange={pagination.setSearch}
              placeholder="Search roles..."
              className="w-64"
            />
          </div>
        </CardHeader>
        <CardContent>
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <Spinner size="lg" />
            </div>
          )}

          {error && (
            <p className="py-8 text-center text-sm text-red-600">
              Failed to load roles. Please try again.
            </p>
          )}

          {data && (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-gray-500">
                        No roles found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.items.map((role) => (
                      <TableRow key={role.id}>
                        <TableCell className="font-medium">{role.name}</TableCell>
                        <TableCell className="max-w-xs truncate text-gray-500">
                          {role.description || "--"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={role.isSystem ? "default" : "outline"}>
                            {role.isSystem ? "System" : "Custom"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-gray-500">
                          {new Date(role.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handlePermissions(role)}
                            >
                              Permissions
                            </Button>
                            {!role.isSystem && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleEdit(role)}
                                >
                                  Edit
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDeleteClick(role)}
                                >
                                  Delete
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              <div className="mt-4 flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  Showing {data.items.length} of {data.totalCount} roles
                </p>
                <Pagination
                  currentPage={pagination.page}
                  totalPages={pagination.totalPages}
                  onPageChange={pagination.setPage}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Role</DialogTitle>
            <DialogDescription>Add a new role to your organization.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
            <Input
              label="Name"
              placeholder="Role name"
              error={createForm.formState.errors.name?.message}
              {...createForm.register("name")}
            />
            <Textarea
              placeholder="Description (optional)"
              {...createForm.register("description")}
            />
            <DialogFooter>
              <Button variant="outline" type="button" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={createMutation.isPending}>
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Role</DialogTitle>
            <DialogDescription>Update the role details.</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
            <Input
              label="Name"
              placeholder="Role name"
              error={editForm.formState.errors.name?.message}
              {...editForm.register("name")}
            />
            <Textarea
              placeholder="Description (optional)"
              {...editForm.register("description")}
            />
            <DialogFooter>
              <Button variant="outline" type="button" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={updateMutation.isPending}>
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Permissions Dialog */}
      <Dialog open={permissionsOpen} onOpenChange={setPermissionsOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Manage Permissions</DialogTitle>
            <DialogDescription>
              Assign permissions to the &quot;{selectedRole?.name}&quot; role.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-80 space-y-4 overflow-y-auto">
            {Object.entries(permissionsByCategory).map(([category, perms]) => (
              <div key={category}>
                <h4 className="mb-2 text-sm font-semibold text-gray-700">{category}</h4>
                <div className="space-y-2">
                  {perms.map((perm) => (
                    <label
                      key={perm.id}
                      className="flex items-center gap-3 rounded-md p-2 hover:bg-gray-50"
                    >
                      <Checkbox
                        checked={selectedPermissionIds.includes(perm.id)}
                        onCheckedChange={() => togglePermission(perm.id)}
                      />
                      <div>
                        <p className="text-sm font-medium text-gray-900">{perm.name}</p>
                        <p className="text-xs text-gray-500">{perm.description}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            ))}
            {Object.keys(permissionsByCategory).length === 0 && (
              <p className="py-4 text-center text-sm text-gray-500">
                No permissions available.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPermissionsOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={onSavePermissions}
              loading={assignPermissionsMutation.isPending}
            >
              Save Permissions
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Role"
        description={`Are you sure you want to delete "${selectedRole?.name}"? Users assigned to this role will lose these permissions.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={onDeleteConfirm}
      />
    </div>
  );
}
