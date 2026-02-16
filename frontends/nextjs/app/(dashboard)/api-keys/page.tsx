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
  Checkbox,
  useApiQuery,
  useApiPost,
  useApiDelete,
  useApiQueryClient,
  usePagination,
  toast,
  ApiError,
  type PagedResponse,
  type ApiKey,
  type CreateApiKeyRequest,
  type CreateApiKeyResponse,
} from "@eaf/react-ui-kit";

const createApiKeySchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  expiresAt: z.string().optional(),
});

type CreateApiKeyForm = z.infer<typeof createApiKeySchema>;

const availableScopes = [
  "read:users",
  "write:users",
  "read:organizations",
  "write:organizations",
  "read:teams",
  "write:teams",
  "read:devices",
  "write:devices",
  "read:roles",
  "write:roles",
];

export default function ApiKeysPage() {
  const queryClient = useApiQueryClient();
  const pagination = usePagination({ initialPageSize: 10 });

  const [createOpen, setCreateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [newKeyOpen, setNewKeyOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState<ApiKey | null>(null);
  const [newKeyValue, setNewKeyValue] = useState("");
  const [selectedScopes, setSelectedScopes] = useState<string[]>([]);

  const queryPath = `/api/v1/api-keys?page=${pagination.page}&pageSize=${pagination.pageSize}${pagination.search ? `&search=${encodeURIComponent(pagination.search)}` : ""}`;

  const { data, isLoading, error } = useApiQuery<PagedResponse<ApiKey>>(
    ["api-keys", pagination.page, pagination.pageSize, pagination.search],
    queryPath
  );

  useEffect(() => {
    if (data) {
      pagination.setTotalItems(data.totalCount);
    }
  }, [data, pagination]);

  const createMutation = useApiPost<CreateApiKeyResponse, CreateApiKeyRequest>(
    "/api/v1/api-keys",
    {
      onSuccess: (response) => {
        queryClient.invalidateQueries({ queryKey: ["api-keys"] });
        setCreateOpen(false);
        setNewKeyValue(response.key);
        setNewKeyOpen(true);
        toast({ title: "API key created", description: "Make sure to copy your key now. It will not be shown again.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to create API key", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const deleteMutation = useApiDelete(`/api/v1/api-keys/${selectedKey?.id}`, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      setSelectedKey(null);
      toast({ title: "API key deleted", description: "The API key has been permanently deleted.", variant: "success" });
    },
    onError: (err: ApiError) => {
      toast({ title: "Failed to delete API key", description: err.body?.detail || "An error occurred.", variant: "destructive" });
    },
  });

  const revokeMutation = useApiPost<void, void>(
    `/api/v1/api-keys/${selectedKey?.id}/revoke`,
    {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["api-keys"] });
        setSelectedKey(null);
        toast({ title: "API key revoked", description: "The API key has been revoked.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to revoke API key", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const regenerateMutation = useApiPost<CreateApiKeyResponse, void>(
    `/api/v1/api-keys/${selectedKey?.id}/regenerate`,
    {
      onSuccess: (response) => {
        queryClient.invalidateQueries({ queryKey: ["api-keys"] });
        setNewKeyValue(response.key);
        setNewKeyOpen(true);
        toast({ title: "API key regenerated", description: "Make sure to copy your new key. The old key is now invalid.", variant: "success" });
      },
      onError: (err: ApiError) => {
        toast({ title: "Failed to regenerate API key", description: err.body?.detail || "An error occurred.", variant: "destructive" });
      },
    }
  );

  const createForm = useForm<CreateApiKeyForm>({
    resolver: zodResolver(createApiKeySchema),
    defaultValues: { name: "", expiresAt: "" },
  });

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope)
        ? prev.filter((s) => s !== scope)
        : [...prev, scope]
    );
  };

  const handleDeleteClick = (key: ApiKey) => {
    setSelectedKey(key);
    setDeleteOpen(true);
  };

  const handleRevokeClick = (key: ApiKey) => {
    setSelectedKey(key);
    setRevokeOpen(true);
  };

  const handleRegenerate = (key: ApiKey) => {
    setSelectedKey(key);
    regenerateMutation.mutate();
  };

  const onCreateSubmit = (formData: CreateApiKeyForm) => {
    if (selectedScopes.length === 0) {
      toast({ title: "Scopes required", description: "Please select at least one scope.", variant: "warning" });
      return;
    }
    createMutation.mutate({
      name: formData.name,
      scopes: selectedScopes,
      expiresAt: formData.expiresAt || undefined,
    });
  };

  const onDeleteConfirm = () => {
    deleteMutation.mutate();
  };

  const onRevokeConfirm = () => {
    revokeMutation.mutate();
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Copied", description: "API key copied to clipboard.", variant: "success" });
    } catch {
      toast({ title: "Copy failed", description: "Could not copy to clipboard.", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">API Keys</h2>
          <p className="mt-1 text-sm text-gray-500">
            Manage API keys for programmatic access.
          </p>
        </div>
        <Button
          onClick={() => {
            createForm.reset();
            setSelectedScopes([]);
            setCreateOpen(true);
          }}
        >
          Create API Key
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>All API Keys</CardTitle>
            <SearchInput
              value={pagination.search}
              onChange={pagination.setSearch}
              placeholder="Search API keys..."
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
              Failed to load API keys. Please try again.
            </p>
          )}

          {data && (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Prefix</TableHead>
                    <TableHead>Scopes</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead>Last Used</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-gray-500">
                        No API keys found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.items.map((key) => (
                      <TableRow key={key.id}>
                        <TableCell className="font-medium">{key.name}</TableCell>
                        <TableCell className="font-mono text-xs text-gray-500">
                          {key.prefix}...
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {key.scopes.slice(0, 3).map((scope) => (
                              <Badge key={scope} variant="outline" className="text-xs">
                                {scope}
                              </Badge>
                            ))}
                            {key.scopes.length > 3 && (
                              <Badge variant="outline" className="text-xs">
                                +{key.scopes.length - 3}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={key.isActive ? "success" : "secondary"}>
                            {key.isActive ? "Active" : "Revoked"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-gray-500">
                          {key.expiresAt
                            ? new Date(key.expiresAt).toLocaleDateString()
                            : "Never"}
                        </TableCell>
                        <TableCell className="text-gray-500">
                          {key.lastUsedAt
                            ? new Date(key.lastUsedAt).toLocaleDateString()
                            : "Never"}
                        </TableCell>
                        <TableCell className="text-gray-500">
                          {new Date(key.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {key.isActive && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRegenerate(key)}
                                >
                                  Regenerate
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRevokeClick(key)}
                                >
                                  Revoke
                                </Button>
                              </>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteClick(key)}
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
                  Showing {data.items.length} of {data.totalCount} API keys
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
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create API Key</DialogTitle>
            <DialogDescription>
              Create a new API key for programmatic access. The key will only be shown once.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
            <Input
              label="Name"
              placeholder="API key name"
              error={createForm.formState.errors.name?.message}
              {...createForm.register("name")}
            />
            <Input
              label="Expires At (optional)"
              type="date"
              {...createForm.register("expiresAt")}
            />
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Scopes</label>
              <div className="grid grid-cols-2 gap-2">
                {availableScopes.map((scope) => (
                  <label
                    key={scope}
                    className="flex items-center gap-2 rounded-md p-1.5 hover:bg-gray-50"
                  >
                    <Checkbox
                      checked={selectedScopes.includes(scope)}
                      onCheckedChange={() => toggleScope(scope)}
                    />
                    <span className="text-sm text-gray-700">{scope}</span>
                  </label>
                ))}
              </div>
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

      {/* New Key Display Dialog */}
      <Dialog open={newKeyOpen} onOpenChange={setNewKeyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>API Key Created</DialogTitle>
            <DialogDescription>
              Copy your API key now. It will not be shown again.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-md border border-gray-300 bg-gray-50 p-3">
            <code className="flex-1 break-all text-sm">{newKeyValue}</code>
            <Button
              variant="outline"
              size="sm"
              onClick={() => copyToClipboard(newKeyValue)}
            >
              Copy
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setNewKeyOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Confirmation */}
      <ConfirmDialog
        open={revokeOpen}
        onOpenChange={setRevokeOpen}
        title="Revoke API Key"
        description={`Are you sure you want to revoke "${selectedKey?.name}"? Any applications using this key will lose access.`}
        confirmLabel="Revoke"
        variant="danger"
        onConfirm={onRevokeConfirm}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete API Key"
        description={`Are you sure you want to permanently delete "${selectedKey?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={onDeleteConfirm}
      />
    </div>
  );
}
