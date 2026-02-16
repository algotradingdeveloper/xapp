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
  useApiQuery,
  useApiPost,
  useApiPut,
  useApiDelete,
  useApiQueryClient,
  usePagination,
  toast,
  ApiError,
  type PagedResponse,
  type Team,
  type CreateTeamRequest,
  type UpdateTeamRequest,
} from "@eaf/react-ui-kit";

const createTeamSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
});

const updateTeamSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
  isActive: z.boolean(),
});

type CreateTeamForm = z.infer<typeof createTeamSchema>;
type UpdateTeamForm = z.infer<typeof updateTeamSchema>;

export default function TeamsPage() {
  const queryClient = useApiQueryClient();
  const pagination = usePagination({ initialPageSize: 10 });

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);

  const queryPath = `/api/v1/teams?page=${pagination.page}&pageSize=${pagination.pageSize}${pagination.search ? `&search=${encodeURIComponent(pagination.search)}` : ""}`;

  const { data, isLoading, error } = useApiQuery<PagedResponse<Team>>(
    ["teams", pagination.page, pagination.pageSize, pagination.search],
    queryPath
  );

  useEffect(() => {
    if (data) {
      pagination.setTotalItems(data.totalCount);
    }
  }, [data, pagination]);

  const createMutation = useApiPost<Team, CreateTeamRequest>("/api/v1/teams", {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teams"] });
      setCreateOpen(false);
      toast({ title: "Team created", description: "The team has been created successfully.", variant: "success" });
    },
    onError: (err: ApiError) => {
      toast({ title: "Failed to create team", description: err.body?.detail || "An error occurred.", variant: "destructive" });
    },
  });

  const updateMutation = useApiPut<Team, UpdateTeamRequest>(
    `/api/v1/teams/${selectedTeam?.id}`,
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["teams"] });
        setEditOpen(false);
        setSelectedTeam(null);
        toast({ title: "Team updated", description: "The team has been updated successfully.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to update team", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const deleteMutation = useApiDelete(`/api/v1/teams/${selectedTeam?.id}`, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teams"] });
      setSelectedTeam(null);
      toast({ title: "Team deleted", description: "The team has been deleted.", variant: "success" });
    },
    onError: (err: ApiError) => {
      toast({ title: "Failed to delete team", description: err.body?.detail || "An error occurred.", variant: "destructive" });
    },
  });

  const createForm = useForm<CreateTeamForm>({
    resolver: zodResolver(createTeamSchema),
    defaultValues: { name: "", description: "" },
  });

  const editForm = useForm<UpdateTeamForm>({
    resolver: zodResolver(updateTeamSchema),
    defaultValues: { name: "", description: "", isActive: true },
  });

  const handleEdit = (team: Team) => {
    setSelectedTeam(team);
    editForm.reset({
      name: team.name,
      description: team.description,
      isActive: team.isActive,
    });
    setEditOpen(true);
  };

  const handleDeleteClick = (team: Team) => {
    setSelectedTeam(team);
    setDeleteOpen(true);
  };

  const onCreateSubmit = (data: CreateTeamForm) => {
    createMutation.mutate(data);
  };

  const onEditSubmit = (data: UpdateTeamForm) => {
    updateMutation.mutate(data);
  };

  const onDeleteConfirm = () => {
    deleteMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Teams</h2>
          <p className="mt-1 text-sm text-gray-500">
            Manage teams and their members.
          </p>
        </div>
        <Button onClick={() => { createForm.reset(); setCreateOpen(true); }}>
          Add Team
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>All Teams</CardTitle>
            <SearchInput
              value={pagination.search}
              onChange={pagination.setSearch}
              placeholder="Search teams..."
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
              Failed to load teams. Please try again.
            </p>
          )}

          {data && (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-gray-500">
                        No teams found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.items.map((team) => (
                      <TableRow key={team.id}>
                        <TableCell className="font-medium">{team.name}</TableCell>
                        <TableCell className="max-w-xs truncate text-gray-500">
                          {team.description || "--"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={team.isActive ? "success" : "secondary"}>
                            {team.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-gray-500">
                          {new Date(team.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(team)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteClick(team)}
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
                  Showing {data.items.length} of {data.totalCount} teams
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
            <DialogTitle>Create Team</DialogTitle>
            <DialogDescription>Add a new team to your organization.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
            <Input
              label="Name"
              placeholder="Team name"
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
            <DialogTitle>Edit Team</DialogTitle>
            <DialogDescription>Update the team details.</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
            <Input
              label="Name"
              placeholder="Team name"
              error={editForm.formState.errors.name?.message}
              {...editForm.register("name")}
            />
            <Textarea
              placeholder="Description (optional)"
              {...editForm.register("description")}
            />
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="team-active"
                {...editForm.register("isActive")}
                className="h-4 w-4 rounded border-gray-300"
              />
              <label htmlFor="team-active" className="text-sm text-gray-700">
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
        title="Delete Team"
        description={`Are you sure you want to delete "${selectedTeam?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={onDeleteConfirm}
      />
    </div>
  );
}
