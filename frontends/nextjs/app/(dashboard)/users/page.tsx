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
  useApiQuery,
  useApiPost,
  useApiPut,
  useApiDelete,
  useApiQueryClient,
  usePagination,
  toast,
  ApiError,
  type PagedResponse,
  type User,
  type CreateUserRequest,
  type UpdateUserRequest,
} from "@eaf/react-ui-kit";

const createUserSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters").max(50),
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  firstName: z.string().min(1, "First name is required").max(50),
  lastName: z.string().min(1, "Last name is required").max(50),
});

const updateUserSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(50),
  lastName: z.string().min(1, "Last name is required").max(50),
  email: z.string().email("Please enter a valid email address"),
  isActive: z.boolean(),
});

type CreateUserForm = z.infer<typeof createUserSchema>;
type UpdateUserForm = z.infer<typeof updateUserSchema>;

export default function UsersPage() {
  const queryClient = useApiQueryClient();
  const pagination = usePagination({ initialPageSize: 10 });

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const queryPath = `/api/v1/users?page=${pagination.page}&pageSize=${pagination.pageSize}${pagination.search ? `&search=${encodeURIComponent(pagination.search)}` : ""}`;

  const { data, isLoading, error } = useApiQuery<PagedResponse<User>>(
    ["users", pagination.page, pagination.pageSize, pagination.search],
    queryPath
  );

  useEffect(() => {
    if (data) {
      pagination.setTotalItems(data.totalCount);
    }
  }, [data, pagination]);

  const createMutation = useApiPost<User, CreateUserRequest>("/api/v1/users", {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setCreateOpen(false);
      toast({ title: "User created", description: "The user has been created successfully.", variant: "success" });
    },
    onError: (err: ApiError) => {
      toast({ title: "Failed to create user", description: err.body?.detail || "An error occurred.", variant: "destructive" });
    },
  });

  const updateMutation = useApiPut<User, UpdateUserRequest>(
    `/api/v1/users/${selectedUser?.id}`,
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["users"] });
        setEditOpen(false);
        setSelectedUser(null);
        toast({ title: "User updated", description: "The user has been updated successfully.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to update user", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const deleteMutation = useApiDelete(`/api/v1/users/${selectedUser?.id}`, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setSelectedUser(null);
      toast({ title: "User deleted", description: "The user has been deleted.", variant: "success" });
    },
    onError: (err: ApiError) => {
      toast({ title: "Failed to delete user", description: err.body?.detail || "An error occurred.", variant: "destructive" });
    },
  });

  const createForm = useForm<CreateUserForm>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { username: "", email: "", password: "", firstName: "", lastName: "" },
  });

  const editForm = useForm<UpdateUserForm>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: { firstName: "", lastName: "", email: "", isActive: true },
  });

  const handleEdit = (user: User) => {
    setSelectedUser(user);
    editForm.reset({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      isActive: user.isActive,
    });
    setEditOpen(true);
  };

  const handleDeleteClick = (user: User) => {
    setSelectedUser(user);
    setDeleteOpen(true);
  };

  const onCreateSubmit = (formData: CreateUserForm) => {
    createMutation.mutate(formData);
  };

  const onEditSubmit = (formData: UpdateUserForm) => {
    updateMutation.mutate(formData);
  };

  const onDeleteConfirm = () => {
    deleteMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Users</h2>
          <p className="mt-1 text-sm text-gray-500">
            Manage users in your organization.
          </p>
        </div>
        <Button onClick={() => { createForm.reset(); setCreateOpen(true); }}>
          Add User
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>All Users</CardTitle>
            <SearchInput
              value={pagination.search}
              onChange={pagination.setSearch}
              placeholder="Search users..."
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
              Failed to load users. Please try again.
            </p>
          )}

          {data && (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Username</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>MFA</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-gray-500">
                        No users found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.items.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium">
                          {user.firstName} {user.lastName}
                        </TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>{user.username}</TableCell>
                        <TableCell>
                          <Badge variant={user.isActive ? "success" : "secondary"}>
                            {user.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={user.mfaEnabled ? "default" : "outline"}>
                            {user.mfaEnabled ? "Enabled" : "Disabled"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-gray-500">
                          {new Date(user.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(user)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteClick(user)}
                            >
                              Delete
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              <div className="mt-4 flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  Showing {data.items.length} of {data.totalCount} users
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
            <DialogTitle>Create User</DialogTitle>
            <DialogDescription>Add a new user to your organization.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="First Name"
                placeholder="John"
                error={createForm.formState.errors.firstName?.message}
                {...createForm.register("firstName")}
              />
              <Input
                label="Last Name"
                placeholder="Doe"
                error={createForm.formState.errors.lastName?.message}
                {...createForm.register("lastName")}
              />
            </div>
            <Input
              label="Username"
              placeholder="johndoe"
              error={createForm.formState.errors.username?.message}
              {...createForm.register("username")}
            />
            <Input
              label="Email"
              type="email"
              placeholder="user@example.com"
              error={createForm.formState.errors.email?.message}
              {...createForm.register("email")}
            />
            <Input
              label="Password"
              type="password"
              placeholder="Minimum 8 characters"
              error={createForm.formState.errors.password?.message}
              {...createForm.register("password")}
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
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>Update the user details.</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="First Name"
                error={editForm.formState.errors.firstName?.message}
                {...editForm.register("firstName")}
              />
              <Input
                label="Last Name"
                error={editForm.formState.errors.lastName?.message}
                {...editForm.register("lastName")}
              />
            </div>
            <Input
              label="Email"
              type="email"
              error={editForm.formState.errors.email?.message}
              {...editForm.register("email")}
            />
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="user-active"
                {...editForm.register("isActive")}
                className="h-4 w-4 rounded border-gray-300"
              />
              <label htmlFor="user-active" className="text-sm text-gray-700">
                Active
              </label>
            </div>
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

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete User"
        description={`Are you sure you want to delete "${selectedUser?.firstName} ${selectedUser?.lastName}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={onDeleteConfirm}
      />
    </div>
  );
}
