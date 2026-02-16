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
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  useApiQuery,
  useApiPost,
  useApiPut,
  useApiDelete,
  useApiQueryClient,
  usePagination,
  toast,
  ApiError,
  type PagedResponse,
  type Organization,
  type CreateOrganizationRequest,
  type UpdateOrganizationRequest,
} from "@eaf/react-ui-kit";

const createOrgSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  displayName: z.string().min(1, "Display name is required").max(200),
  subscriptionTier: z.string().optional(),
  maxUsers: z.coerce.number().int().min(1).optional(),
  maxTeams: z.coerce.number().int().min(1).optional(),
});

const updateOrgSchema = z.object({
  displayName: z.string().min(1, "Display name is required").max(200),
  isActive: z.boolean(),
  subscriptionTier: z.string().optional(),
  maxUsers: z.coerce.number().int().min(1).optional(),
  maxTeams: z.coerce.number().int().min(1).optional(),
});

type CreateOrgForm = z.infer<typeof createOrgSchema>;
type UpdateOrgForm = z.infer<typeof updateOrgSchema>;

const subscriptionTiers = ["Free", "Starter", "Professional", "Enterprise"];

export default function OrganizationsPage() {
  const queryClient = useApiQueryClient();
  const pagination = usePagination({ initialPageSize: 10 });

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null);

  const queryPath = `/api/v1/organizations?page=${pagination.page}&pageSize=${pagination.pageSize}${pagination.search ? `&search=${encodeURIComponent(pagination.search)}` : ""}`;

  const { data, isLoading, error } = useApiQuery<PagedResponse<Organization>>(
    ["organizations", pagination.page, pagination.pageSize, pagination.search],
    queryPath
  );

  useEffect(() => {
    if (data) {
      pagination.setTotalItems(data.totalCount);
    }
  }, [data, pagination]);

  const createMutation = useApiPost<Organization, CreateOrganizationRequest>(
    "/api/v1/organizations",
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["organizations"] });
        setCreateOpen(false);
        toast({ title: "Organization created", description: "The organization has been created successfully.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to create organization", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const updateMutation = useApiPut<Organization, UpdateOrganizationRequest>(
    `/api/v1/organizations/${selectedOrg?.id}`,
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["organizations"] });
        setEditOpen(false);
        setSelectedOrg(null);
        toast({ title: "Organization updated", description: "The organization has been updated successfully.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to update organization", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const deleteMutation = useApiDelete(`/api/v1/organizations/${selectedOrg?.id}`, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      setSelectedOrg(null);
      toast({ title: "Organization deleted", description: "The organization has been deleted.", variant: "success" });
    },
    onError: (err: ApiError) => {
      toast({ title: "Failed to delete organization", description: err.body?.detail || "An error occurred.", variant: "destructive" });
    },
  });

  const createForm = useForm<CreateOrgForm>({
    resolver: zodResolver(createOrgSchema),
    defaultValues: { name: "", displayName: "", subscriptionTier: "Free", maxUsers: 10, maxTeams: 5 },
  });

  const editForm = useForm<UpdateOrgForm>({
    resolver: zodResolver(updateOrgSchema),
    defaultValues: { displayName: "", isActive: true, subscriptionTier: "Free", maxUsers: 10, maxTeams: 5 },
  });

  const handleEdit = (org: Organization) => {
    setSelectedOrg(org);
    editForm.reset({
      displayName: org.displayName,
      isActive: org.isActive,
      subscriptionTier: org.subscriptionTier,
      maxUsers: org.maxUsers,
      maxTeams: org.maxTeams,
    });
    setEditOpen(true);
  };

  const handleDeleteClick = (org: Organization) => {
    setSelectedOrg(org);
    setDeleteOpen(true);
  };

  const onCreateSubmit = (formData: CreateOrgForm) => {
    createMutation.mutate(formData);
  };

  const onEditSubmit = (formData: UpdateOrgForm) => {
    updateMutation.mutate(formData);
  };

  const onDeleteConfirm = () => {
    deleteMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Organizations</h2>
          <p className="mt-1 text-sm text-gray-500">
            Manage organizations and their subscription tiers.
          </p>
        </div>
        <Button onClick={() => { createForm.reset(); setCreateOpen(true); }}>
          Add Organization
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>All Organizations</CardTitle>
            <SearchInput
              value={pagination.search}
              onChange={pagination.setSearch}
              placeholder="Search organizations..."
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
              Failed to load organizations. Please try again.
            </p>
          )}

          {data && (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Slug</TableHead>
                    <TableHead>Tier</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Max Users</TableHead>
                    <TableHead>Max Teams</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-gray-500">
                        No organizations found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.items.map((org) => (
                      <TableRow key={org.id}>
                        <TableCell className="font-medium">
                          {org.displayName}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {org.slug}
                        </TableCell>
                        <TableCell>
                          <Badge>{org.subscriptionTier}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={org.isActive ? "success" : "secondary"}>
                            {org.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell>{org.maxUsers}</TableCell>
                        <TableCell>{org.maxTeams}</TableCell>
                        <TableCell className="text-gray-500">
                          {new Date(org.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(org)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteClick(org)}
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
                  Showing {data.items.length} of {data.totalCount} organizations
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
            <DialogTitle>Create Organization</DialogTitle>
            <DialogDescription>Add a new organization to the platform.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
            <Input
              label="Name"
              placeholder="Organization name"
              error={createForm.formState.errors.name?.message}
              {...createForm.register("name")}
            />
            <Input
              label="Display Name"
              placeholder="Display name"
              error={createForm.formState.errors.displayName?.message}
              {...createForm.register("displayName")}
            />
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">Subscription Tier</label>
              <Select
                value={createForm.watch("subscriptionTier") || "Free"}
                onValueChange={(value) => createForm.setValue("subscriptionTier", value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select tier" />
                </SelectTrigger>
                <SelectContent>
                  {subscriptionTiers.map((tier) => (
                    <SelectItem key={tier} value={tier}>
                      {tier}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Max Users"
                type="number"
                error={createForm.formState.errors.maxUsers?.message}
                {...createForm.register("maxUsers")}
              />
              <Input
                label="Max Teams"
                type="number"
                error={createForm.formState.errors.maxTeams?.message}
                {...createForm.register("maxTeams")}
              />
            </div>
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
            <DialogTitle>Edit Organization</DialogTitle>
            <DialogDescription>Update the organization details.</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
            <Input
              label="Display Name"
              error={editForm.formState.errors.displayName?.message}
              {...editForm.register("displayName")}
            />
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">Subscription Tier</label>
              <Select
                value={editForm.watch("subscriptionTier") || "Free"}
                onValueChange={(value) => editForm.setValue("subscriptionTier", value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select tier" />
                </SelectTrigger>
                <SelectContent>
                  {subscriptionTiers.map((tier) => (
                    <SelectItem key={tier} value={tier}>
                      {tier}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Max Users"
                type="number"
                error={editForm.formState.errors.maxUsers?.message}
                {...editForm.register("maxUsers")}
              />
              <Input
                label="Max Teams"
                type="number"
                error={editForm.formState.errors.maxTeams?.message}
                {...editForm.register("maxTeams")}
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="org-active"
                {...editForm.register("isActive")}
                className="h-4 w-4 rounded border-gray-300"
              />
              <label htmlFor="org-active" className="text-sm text-gray-700">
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
        title="Delete Organization"
        description={`Are you sure you want to delete "${selectedOrg?.displayName}"? This will remove all associated data.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={onDeleteConfirm}
      />
    </div>
  );
}
